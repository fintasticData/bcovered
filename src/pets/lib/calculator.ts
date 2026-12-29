import type { ExcessRule } from '../types'

export type CalcInput = {
  bill: number
  /** Portion of the bill the policy does not cover. */
  excluded?: number
  excess: ExcessRule
  reimbursementPct: number
  perIncidentLimit?: number | null
  remainingLimit?: number | null
}

export type CalcResult = {
  bill: number
  excluded: number
  eligible: number
  excess: number
  afterExcess: number
  beforeLimits: number
  insurerPays: number
  limitShortfall: number
  customerPays: number
  insurerShare: number
}

const money = (n: number) => Math.round(n * 100) / 100
const nonNeg = (n: number | null | undefined) => (Number.isFinite(n) ? Math.max(0, n as number) : 0)

export function excessAmount(rule: ExcessRule, eligible: number): number {
  if (eligible <= 0) return 0
  const raw = rule.kind === 'percent' ? Math.max((eligible * nonNeg(rule.pct)) / 100, nonNeg(rule.minimum)) : nonNeg(rule.amount)
  return money(Math.min(raw, eligible))
}

/** Illustrative claim split: exclusions → excess → reimbursement → per-incident and remaining limits. */
export function calculateClaim(input: CalcInput): CalcResult {
  const bill = money(nonNeg(input.bill))
  const excluded = money(Math.min(nonNeg(input.excluded), bill))
  const eligible = money(bill - excluded)
  const excess = excessAmount(input.excess, eligible)
  const afterExcess = money(eligible - excess)
  const pct = Math.min(100, nonNeg(input.reimbursementPct))
  const beforeLimits = money((afterExcess * pct) / 100)
  let insurerPays = beforeLimits
  if (input.perIncidentLimit != null) insurerPays = Math.min(insurerPays, nonNeg(input.perIncidentLimit))
  if (input.remainingLimit != null) insurerPays = Math.min(insurerPays, nonNeg(input.remainingLimit))
  insurerPays = money(insurerPays)
  return {
    bill,
    excluded,
    eligible,
    excess,
    afterExcess,
    beforeLimits,
    insurerPays,
    limitShortfall: money(beforeLimits - insurerPays),
    customerPays: money(bill - insurerPays),
    insurerShare: bill > 0 ? insurerPays / bill : 0,
  }
}
