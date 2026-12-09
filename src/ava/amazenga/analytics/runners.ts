import type { AzDataset } from '../data/datasetTypes'

function toNum(v: string | undefined): number | null {
  if (v == null || v === '') return null
  const n = Number(String(v).replace(/[\s,]/g, ''))
  return Number.isFinite(n) ? n : null
}

export type DescriptiveResult = {
  skill: 'descriptive'
  rowCount: number
  columnCount: number
  qualityScore: number
  nullRate: number
  keyCandidates: string[]
  dateRange: AzDataset['profile']['dateRange']
}

export function runDescriptive(dataset: AzDataset): DescriptiveResult {
  return {
    skill: 'descriptive',
    rowCount: dataset.profile.rowCount,
    columnCount: dataset.profile.columnCount,
    qualityScore: dataset.profile.qualityScore,
    nullRate: dataset.profile.nullRate,
    keyCandidates: dataset.profile.keyCandidates,
    dateRange: dataset.profile.dateRange,
  }
}

export type VarianceRow = {
  id: string
  label: string
  left: number
  right: number
  delta: number
  pct: number
}

export type VarianceResult = {
  skill: 'variance_compare'
  leftColumn: string
  rightColumn: string
  rows: VarianceRow[]
  totalLeft: number
  totalRight: number
  totalDelta: number
  overCount: number
  underCount: number
}

export function runVarianceCompare(
  dataset: AzDataset,
  leftColumn: string,
  rightColumn: string,
  labelColumn?: string,
): VarianceResult {
  const rows: VarianceRow[] = []
  let totalLeft = 0
  let totalRight = 0
  let overCount = 0
  let underCount = 0

  dataset.rows.forEach((r, i) => {
    const left = toNum(r[leftColumn])
    const right = toNum(r[rightColumn])
    if (left == null || right == null) return
    const delta = right - left
    const pct = left === 0 ? 0 : (delta / left) * 100
    if (delta > 0) overCount++
    if (delta < 0) underCount++
    totalLeft += left
    totalRight += right
    const label =
      (labelColumn && r[labelColumn]) ||
      r.item_ref ||
      r.registration ||
      r.name ||
      `row-${i + 1}`
    rows.push({
      id: String(r.item_ref || r.registration || i),
      label,
      left,
      right,
      delta,
      pct: Math.round(pct * 10) / 10,
    })
  })

  return {
    skill: 'variance_compare',
    leftColumn,
    rightColumn,
    rows,
    totalLeft,
    totalRight,
    totalDelta: totalRight - totalLeft,
    overCount,
    underCount,
  }
}

export type JoinValidateResult = {
  skill: 'join_validate'
  joinField: string
  matched: number
  unmatched: number
  matchRate: number
  unmatchedKeys: string[]
}

export function runJoinValidate(
  dataset: AzDataset,
  joinField: string,
  targetKeys: string[],
): JoinValidateResult {
  const target = new Set(targetKeys.map((k) => k.toLowerCase()))
  const unmatchedKeys: string[] = []
  let matched = 0
  dataset.rows.forEach((r) => {
    const key = (r[joinField] ?? '').trim()
    if (!key) {
      unmatchedKeys.push('(blank)')
      return
    }
    if (target.has(key.toLowerCase())) matched++
    else unmatchedKeys.push(key)
  })
  const total = dataset.rows.length || 1
  return {
    skill: 'join_validate',
    joinField,
    matched,
    unmatched: unmatchedKeys.length,
    matchRate: Math.round((matched / total) * 1000) / 10,
    unmatchedKeys: unmatchedKeys.slice(0, 20),
  }
}
