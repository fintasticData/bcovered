/** Validated illustrative calculators for public Growth tools. Not quotations. */

export type ExcessConfig = {
  base_premium: number
  excess_options: number[]
  premium_delta_per_1000_excess: number
  min_premium: number
  max_premium: number
}

export function compareExcess(config: ExcessConfig, excess: number) {
  const options = config.excess_options?.length ? config.excess_options : [2500, 5000, 7500, 10000]
  const clamped = options.includes(excess) ? excess : options[0]!
  const baseExcess = options[0]!
  const deltaUnits = (clamped - baseExcess) / 1000
  const raw = config.base_premium + deltaUnits * config.premium_delta_per_1000_excess
  const monthly = Math.round(Math.min(config.max_premium, Math.max(config.min_premium, raw)))
  return {
    excess: clamped,
    indicative_monthly: monthly,
    band_low: Math.round(monthly * 0.92),
    band_high: Math.round(monthly * 1.08),
    options,
  }
}

export function vehicleValueReview(inputs: {
  purchase_price: number
  year: number
  current_year?: number
}) {
  const cy = inputs.current_year ?? new Date().getFullYear()
  const age = Math.max(0, Math.min(20, cy - inputs.year))
  const price = Math.max(0, Math.min(5_000_000, inputs.purchase_price))
  const retained = Math.max(0.25, 1 - age * 0.06)
  const indicative = Math.round(price * retained)
  return {
    indicative_sum_insured: indicative,
    age_years: age,
    note: 'Illustrative market-value band only. Insurers use their own guides.',
  }
}

export function insuranceHealthCheck(inputs: {
  has_motor: boolean
  has_home: boolean
  has_contents: boolean
  last_reviewed_months: number
}) {
  const covers = [inputs.has_motor, inputs.has_home, inputs.has_contents].filter(Boolean).length
  const freshness = inputs.last_reviewed_months <= 12 ? 'recent' : inputs.last_reviewed_months <= 24 ? 'due' : 'overdue'
  const score = Math.min(100, covers * 28 + (freshness === 'recent' ? 20 : freshness === 'due' ? 10 : 0))
  return {
    score,
    freshness,
    covers_count: covers,
    suggestions: [
      covers < 3 ? 'Consider whether buildings or contents gaps exist.' : null,
      freshness !== 'recent' ? 'A broker review is recommended — sums insured and excesses drift over time.' : null,
    ].filter(Boolean) as string[],
  }
}

export function homeContentsAssessment(inputs: { rooms: number; quality: 'basic' | 'standard' | 'premium' }) {
  const rooms = Math.max(1, Math.min(20, inputs.rooms))
  const perRoom = inputs.quality === 'premium' ? 85000 : inputs.quality === 'standard' ? 55000 : 35000
  const total = rooms * perRoom
  return {
    indicative_contents: total,
    per_room: perRoom,
    note: 'Room-based illustration only. Itemise high-value portable items separately.',
  }
}

export function commercialRiskAssessment(inputs: {
  employees: number
  sites: number
  has_stock: boolean
  has_vehicles: boolean
}) {
  const employees = Math.max(0, Math.min(5000, inputs.employees))
  const sites = Math.max(1, Math.min(50, inputs.sites))
  const flags: string[] = []
  if (employees > 0) flags.push('Employers liability / COID considerations')
  if (sites > 1) flags.push('Multi-site property and BI consistency')
  if (inputs.has_stock) flags.push('Stock deterioration and theft exposure')
  if (inputs.has_vehicles) flags.push('Commercial motor and goods in transit')
  return {
    risk_themes: flags.length ? flags : ['General public liability and premises'],
    complexity: employees + sites * 5 + (inputs.has_stock ? 8 : 0) + (inputs.has_vehicles ? 6 : 0),
    note: 'Theme checklist only — not a Risk Twin or advice.',
  }
}

export function policyScheduleReview(text: string) {
  const lower = text.toLowerCase()
  const checks = [
    { id: 'insured', label: 'Named insured present', ok: /insured|policyholder|assured/.test(lower) },
    { id: 'period', label: 'Period of insurance mentioned', ok: /period|inception|expiry|renewal/.test(lower) },
    { id: 'excess', label: 'Excess / deductible mentioned', ok: /excess|deductible|first amount/.test(lower) },
    { id: 'sum', label: 'Sum insured / limit mentioned', ok: /sum insured|limit of indemnity|sum assured/.test(lower) },
    { id: 'exclusions', label: 'Exclusions section hinted', ok: /exclusion|not covered|does not cover/.test(lower) },
  ]
  return {
    checks,
    completeness: checks.filter((c) => c.ok).length,
    note: 'Structural checklist only. Does not interpret cover or give advice.',
  }
}
