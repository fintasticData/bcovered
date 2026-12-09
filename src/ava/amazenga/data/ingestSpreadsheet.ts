import type { AzDataset, AzDatasetField, AzDatasetProfile } from './datasetTypes'
import { datasetStore } from './datasetStore'

const ALLOWED = /\.(csv|xlsx|xls)$/i

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length)
  if (!lines.length) return { headers: [], rows: [] }
  const headers = splitCsvLine(lines[0]!)
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line)
    const row: Record<string, string> = {}
    headers.forEach((h, i) => {
      row[h] = cells[i] ?? ''
    })
    return row
  })
  return { headers, rows }
}

function splitCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"'
        i++
      } else inQ = !inQ
      continue
    }
    if (ch === ',' && !inQ) {
      out.push(cur.trim())
      cur = ''
      continue
    }
    cur += ch
  }
  out.push(cur.trim())
  return out
}

function inferType(values: string[]): AzDatasetField['inferredType'] {
  const nonEmpty = values.filter((v) => v !== '')
  if (!nonEmpty.length) return 'empty'
  const nums = nonEmpty.filter((v) => /^-?\d+(\.\d+)?$/.test(v.replace(/[\s,]/g, '')))
  if (nums.length / nonEmpty.length > 0.8) return 'number'
  const dates = nonEmpty.filter((v) => !Number.isNaN(Date.parse(v)))
  if (dates.length / nonEmpty.length > 0.7) return 'date'
  return 'string'
}

function profileRows(headers: string[], rows: Record<string, string>[]): {
  fields: AzDatasetField[]
  profile: AzDatasetProfile
} {
  const fields: AzDatasetField[] = headers.map((name) => {
    const values = rows.map((r) => r[name] ?? '')
    const nulls = values.filter((v) => v === '').length
    const uniq = new Set(values.filter(Boolean)).size
    return {
      name,
      inferredType: inferType(values),
      nullCount: nulls,
      distinctCount: uniq,
      sampleValues: [...new Set(values.filter(Boolean))].slice(0, 5),
    }
  })

  const keyCandidates = fields
    .filter((f) => f.distinctCount >= Math.max(1, rows.length * 0.9) && f.nullCount === 0)
    .map((f) => f.name)

  const dateFields = fields.filter((f) => f.inferredType === 'date')
  let dateRange: AzDatasetProfile['dateRange'] = null
  if (dateFields[0]) {
    const vals = rows
      .map((r) => Date.parse(r[dateFields[0]!.name] ?? ''))
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b)
    if (vals.length) {
      dateRange = {
        field: dateFields[0].name,
        min: new Date(vals[0]!).toISOString().slice(0, 10),
        max: new Date(vals[vals.length - 1]!).toISOString().slice(0, 10),
      }
    }
  }

  const nullRate = fields.length ? fields.reduce((s, f) => s + f.nullCount, 0) / (fields.length * Math.max(rows.length, 1)) : 0
  const dupeKey = keyCandidates[0]
  let dupeRows = 0
  if (dupeKey) {
    const seen = new Set<string>()
    rows.forEach((r) => {
      const k = r[dupeKey] ?? ''
      if (!k) return
      if (seen.has(k)) dupeRows++
      else seen.add(k)
    })
  }

  const qualityScore = Math.max(0, Math.round(100 - nullRate * 40 - (dupeRows / Math.max(rows.length, 1)) * 30))

  const joinHints = fields
    .filter((f) => /id|ref|reg|policy|item|customer/i.test(f.name))
    .map((f) => ({
      field: f.name,
      suggestedEntity: /policy/i.test(f.name)
        ? 'policies'
        : /customer|client/i.test(f.name)
          ? 'customers'
          : /item|reg|vin|asset/i.test(f.name)
            ? 'insured_items'
            : 'unknown',
      confidence: (/id$/i.test(f.name) ? 'high' : 'medium') as 'high' | 'medium' | 'low',
    }))

  return {
    fields,
    profile: {
      rowCount: rows.length,
      columnCount: headers.length,
      nullRate,
      duplicateRowEstimate: dupeRows,
      keyCandidates,
      dateRange,
      qualityScore,
      joinHints,
      suggestedQueries: [
        'Compare declared vs valuation amounts',
        'List rows missing join keys',
        'Save as Smart Query after confirm',
      ],
    },
  }
}

export async function ingestSpreadsheetFile(
  file: File,
  workspaceId: string,
): Promise<{ ok: true; dataset: AzDataset } | { ok: false; error: string }> {
  if (!ALLOWED.test(file.name)) {
    return { ok: false, error: 'Only CSV or Excel (.xlsx/.xls) files are accepted.' }
  }
  // Excel: accept as CSV text extraction fallback for PoC when binary; prefer .csv in demos
  if (/\.xlsx?$/i.test(file.name) && !file.name.toLowerCase().endsWith('.csv')) {
    // Lightweight: read as text if plain; otherwise create stub profile asking for CSV export
    try {
      const text = await file.text()
      if (!text.includes(',') && !text.includes('\n')) {
        return {
          ok: false,
          error: 'Excel binary parse is limited in-browser — export as CSV for Discovery PoC, or use the synthetic valuation fixture.',
        }
      }
      const parsed = parseCsv(text)
      return commit(file.name, workspaceId, parsed.headers, parsed.rows)
    } catch {
      return { ok: false, error: 'Could not read spreadsheet. Prefer CSV for isolated ingest.' }
    }
  }

  const text = await file.text()
  const parsed = parseCsv(text)
  if (!parsed.headers.length) return { ok: false, error: 'No columns detected.' }
  return commit(file.name, workspaceId, parsed.headers, parsed.rows)
}

function commit(
  name: string,
  workspaceId: string,
  headers: string[],
  rows: Record<string, string>[],
): { ok: true; dataset: AzDataset } {
  const { fields, profile } = profileRows(headers, rows)
  const dataset: AzDataset = {
    id: uid('ds'),
    workspaceId,
    name,
    source: 'upload',
    dataCategory: 'sample',
    createdAt: new Date().toISOString(),
    rowCount: rows.length,
    fields,
    profile,
    rows: rows.slice(0, 5000),
    linkedEntity: null,
    linkConfirmed: false,
  }
  datasetStore.upsert(dataset)
  return { ok: true, dataset }
}

/** Synthetic B-Covered valuation CSV for Discovery PoC */
export function syntheticValuationCsv(): string {
  return [
    'item_ref,registration,declared_value,valuation_amount,valuation_date,source',
    'i-a,CA-POLO-20,280000,255000,2026-10-18,Dealer guide',
    'i-b,CA-FORT-19,450000,365000,2026-10-18,Dealer guide',
    'i-c,N/A,185000,210000,2026-11-02,Independent valuer',
    'i-d,CA-BMW-18,320000,340000,2026-10-18,Dealer guide',
    'i-e,CA-I20-21,195000,188000,2026-10-18,Dealer guide',
  ].join('\n')
}

export function ingestSyntheticValuation(workspaceId: string): AzDataset {
  const parsed = parseCsv(syntheticValuationCsv())
  const result = commit('synthetic_valuation_book.csv', workspaceId, parsed.headers, parsed.rows)
  return result.dataset
}
