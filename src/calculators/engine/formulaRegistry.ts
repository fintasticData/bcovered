export function safeDivide(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return Number.NaN
  return numerator / denominator
}

export function pct(value: number, ratePercent: number): number {
  return (value * ratePercent) / 100
}

export function pctChange(from: number, to: number): number {
  return safeDivide(to - from, from) * 100
}

export function annualPremium(monthly: number): number {
  return monthly * 12
}

export function savings(current: number, alternative: number): number {
  return current - alternative
}

export function depreciation(value: number, ratePercent: number, years: number): number {
  return value * (1 - ratePercent / 100) ** years
}

export function inflation(value: number, ratePercent: number, years: number): number {
  return value * (1 + ratePercent / 100) ** years
}

export function compoundGrowth(principal: number, ratePercent: number, years: number): number {
  return inflation(principal, ratePercent, years)
}

export function coverShortfall(assetValue: number, insuredValue: number): number {
  return Math.max(0, assetValue - insuredValue)
}

export function commission(premium: number, ratePercent: number): number {
  return pct(premium, ratePercent)
}

export function breakEvenPeriod(cost: number, saving: number): number {
  return safeDivide(cost, saving)
}

export function profitMargin(revenue: number, cost: number): number {
  return safeDivide(revenue - cost, revenue) * 100
}

export const MATH_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  safeDivide: (a, b) => safeDivide(a ?? Number.NaN, b ?? Number.NaN),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
  round: (n, digits = 0) => {
    const f = 10 ** digits
    return Math.round(n * f) / f
  },
  abs: (n) => Math.abs(n),
  pow: (n, p) => n ** p,
  sum: (...args) => args.reduce((s, n) => s + n, 0),
  avg: (...args) => (args.length ? args.reduce((s, n) => s + n, 0) / args.length : Number.NaN),
  if: (cond, whenTrue, whenFalse) => (cond ? whenTrue : whenFalse),
  pct,
  pctChange,
  annualPremium,
  savings,
  depreciation,
  inflation,
  compoundGrowth,
  coverShortfall,
  commission,
  breakEvenPeriod,
  profitMargin,
}

export const ALLOWED_FUNCTION_NAMES = new Set(Object.keys(MATH_FUNCTIONS))
