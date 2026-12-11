/**
 * Parse CRUD-ish utterances for Migration App Ava (browser demo).
 * Amazenga/Surface pattern: emit a thin form card, then save DEMO records.
 */

import type { DemoVehicleFields } from './demoRecordStore'
import { formatValueLabel } from './demoRecordStore'

const TYPO_FIX: Record<string, string> = {
  ercede: 'mercedes',
  merc: 'mercedes',
  mercedez: 'mercedes',
  benz: 'benz',
  volkwagen: 'volkswagen',
  vw: 'volkswagen',
  toyata: 'toyota',
  hylux: 'hilux',
  c180: 'C180',
  c200: 'C200',
  c220: 'C220',
  polo: 'Polo',
  hilux: 'Hilux',
  ranger: 'Ranger',
}

function titleCase(s: string): string {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const key = w.toLowerCase()
      if (TYPO_FIX[key] && /^[A-Z0-9]+$/i.test(TYPO_FIX[key]) && TYPO_FIX[key] === TYPO_FIX[key].toUpperCase()) {
        return TYPO_FIX[key]
      }
      if (TYPO_FIX[key]) {
        const fixed = TYPO_FIX[key]
        return fixed.charAt(0).toUpperCase() + fixed.slice(1)
      }
      if (/^[a-z]\d/i.test(w)) return w.toUpperCase()
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    })
    .join(' ')
}

function fixTypos(raw: string): string {
  return raw
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((w) => TYPO_FIX[w.toLowerCase()] ?? w)
    .join(' ')
}

/** Pull make/model/year hints from free text after “vehicle”. */
export function parseVehicleFields(text: string): Partial<DemoVehicleFields> & { makeModel?: string } {
  const cleaned = text
    .replace(/^(?:i want to |please |can you |help me )?/i, '')
    .replace(/\b(?:add|create|new|save|update|edit|change)\b/gi, ' ')
    .replace(/\b(?:a |an |my |the )?(?:new )?vehicles?\b/gi, ' ')
    .replace(/[,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const fixed = fixTypos(cleaned)
  const yearMatch = fixed.match(/\b(19|20)\d{2}\b/)
  const year = yearMatch ? Number(yearMatch[0]) : new Date().getFullYear()
  const withoutYear = fixed.replace(/\b(19|20)\d{2}\b/, '').trim()

  const valueMatch = withoutYear.match(/\br?\s?([\d]{2,3}[\s,]?\d{3})\b/i)
  let value = 450_000
  let rest = withoutYear
  if (valueMatch) {
    value = Number(valueMatch[1].replace(/[\s,]/g, ''))
    rest = withoutYear.replace(valueMatch[0], '').trim()
  }

  const tokens = rest.split(/\s+/).filter(Boolean)
  let make = 'Mercedes'
  let model = 'C180'
  if (tokens.length >= 2) {
    make = titleCase(tokens[0])
    model = titleCase(tokens.slice(1).join(' '))
  } else if (tokens.length === 1) {
    make = titleCase(tokens[0])
    model = 'Model'
  }

  // Mercedes Benz C180 → make Mercedes-Benz, model C180
  if (/^mercedes$/i.test(make) && /^benz\b/i.test(model)) {
    const parts = model.split(/\s+/)
    make = 'Mercedes-Benz'
    model = titleCase(parts.slice(1).join(' ') || 'C180')
  }

  const makeModel = `${make} ${model}`.trim()
  return {
    make,
    model,
    makeModel,
    year,
    value,
    valueLabel: formatValueLabel(value),
    plate: '',
    cover: 'Comprehensive',
  }
}

export function isAddVehicleIntent(lower: string): boolean {
  if (/\bnew vehic/.test(lower)) return true
  if (/\bi want to add\b/.test(lower) && /\bvehic/.test(lower)) return true
  return /\b(add|create|new|save)\b/.test(lower) && /\bvehic/.test(lower)
}

export function isListVehiclesIntent(lower: string): boolean {
  return (
    /\b(list|show|my|see|open)\b/.test(lower) && /\bvehicles?\b/.test(lower)
  ) || lower === 'my vehicles'
}

export function isQuoteStatusIntent(lower: string): boolean {
  return /\bquotes?\b/.test(lower) && /\b(status|count|how many)\b/.test(lower)
    || /\bquote counts?\b/.test(lower)
    || /\bhow many quotes\b/.test(lower)
}

export function isUpdateWorkingItemIntent(lower: string): boolean {
  return /\b(update|edit|change|set|fix)\b/.test(lower)
}

export function defaultVehicleForm(partial?: Partial<DemoVehicleFields>): DemoVehicleFields {
  const year = partial?.year ?? new Date().getFullYear()
  const value = partial?.value ?? 450_000
  const make = partial?.make ?? 'Mercedes-Benz'
  const model = partial?.model ?? 'C180'
  const makeModel = partial?.makeModel ?? `${make} ${model}`
  return {
    make,
    model,
    makeModel,
    year,
    value,
    valueLabel: partial?.valueLabel ?? formatValueLabel(value),
    plate: partial?.plate ?? '',
    cover: partial?.cover ?? 'Comprehensive',
  }
}
