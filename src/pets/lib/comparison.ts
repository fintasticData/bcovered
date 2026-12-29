import { AVAILABILITY_LABEL, BENEFITS, PAYMENT_LABEL, speciesInfo, TIER_INFO } from '../content'
import type { Benefit, Offer, PetProduct } from '../types'
import { excessLabel, humanise, rand, waitingLabel } from './format'

export type CompareColumn = { product: PetProduct; offer?: Offer }
export type CompareRow = { key: string; label: string; group: 'Cost' | 'Cover' | 'Eligibility' | 'Benefits' | 'Terms'; values: string[]; differs: boolean }

export function benefitText(b: Benefit | undefined) {
  if (!b) return 'Not stated'
  const base = AVAILABILITY_LABEL[b.availability]
  if (b.availability === 'excluded') return base
  if (b.availability === 'optional' && b.addon_monthly_premium) return `${base} (+${rand(b.addon_monthly_premium)}/m)`
  return b.annual_limit ? `${base} (up to ${rand(b.annual_limit)})` : base
}

export function ageRuleText(p: PetProduct) {
  const parts = [`From ${p.min_age_weeks} weeks`]
  for (const s of p.species) {
    const max = p.max_entry_age_years[s]
    if (max != null) parts.push(`${speciesInfo(s).label} under ${max}`)
  }
  const giant = p.max_entry_age_years.dog_giant
  if (giant != null && p.species.includes('dog') && giant !== p.max_entry_age_years.dog) parts.push(`Giant dogs under ${giant}`)
  return parts.join('; ')
}

export function waitingText(p: PetProduct) {
  const entries = Object.entries(p.waiting_periods)
  if (!entries.length) return 'Not stated'
  return entries.map(([k, d]) => `${humanise(k)}: ${waitingLabel(d)}`).join('; ')
}

/** Starting premium for the main species a product covers, so a cheap bird rate is not shown as the headline. */
export function fromSpecies(p: PetProduct) {
  return (['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other'] as const).find((s) => p.species.includes(s) && p.base_monthly_premium[s] != null) ?? null
}
export function fromPremium(p: PetProduct) {
  const s = fromSpecies(p)
  return s ? (p.base_monthly_premium[s] ?? null) : null
}

export function comparisonRows(cols: CompareColumn[]): CompareRow[] {
  const row = (group: CompareRow['group'], key: string, label: string, fn: (c: CompareColumn) => string): CompareRow => {
    const values = cols.map(fn)
    return { group, key, label, values, differs: new Set(values).size > 1 }
  }
  const quoted = cols.some((c) => c.offer)
  const rows: CompareRow[] = [
    row('Cost', 'tier', 'Cover level', ({ product }) => TIER_INFO[product.tier].label),
    row('Cost', 'monthly', quoted ? 'Monthly premium' : 'Starting monthly premium', ({ product, offer }) => {
      if (offer) return rand(offer.monthly)
      const s = fromSpecies(product)
      return s ? `${rand(fromPremium(product))} (${speciesInfo(s).singular})` : '—'
    }),
    row('Cost', 'annual', quoted ? 'Annual premium' : 'Starting annual premium', ({ product, offer }) => {
      const m = offer ? offer.monthly : fromPremium(product)
      return m == null ? '—' : rand(m * 12)
    }),
    row('Cost', 'excess', 'Excess', ({ product }) => excessLabel(product.excess_rule)),
    row('Cost', 'copay', 'Your co-payment', ({ product }) => `${100 - product.reimbursement_pct}%`),
    row('Cost', 'multi', 'Multi-pet discount', ({ product }) => (product.multi_pet_discount_pct ? `${product.multi_pet_discount_pct}%` : 'None')),
    row('Cover', 'limit', 'Annual limit', ({ product }) => rand(product.annual_limit, 'Not stated')),
    row('Cover', 'incident', 'Per-incident limit', ({ product }) => rand(product.per_incident_limit, 'Not stated')),
    row('Cover', 'reimburse', 'Insurer reimburses', ({ product }) => `${product.reimbursement_pct}%`),
    row('Cover', 'waiting', 'Waiting periods', ({ product }) => waitingText(product)),
    row('Eligibility', 'species', 'Pets covered', ({ product }) => product.species.map((s) => speciesInfo(s).label).join(', ')),
    row('Eligibility', 'age', 'Age limits', ({ product }) => ageRuleText(product)),
    row('Eligibility', 'breeds', 'Excluded breeds', ({ product }) => (product.excluded_breeds.length ? product.excluded_breeds.join(', ') : 'None listed')),
    row('Eligibility', 'pre', 'Pre-existing conditions', ({ product }) => product.pre_existing_terms ?? 'Not stated'),
    ...BENEFITS.map((b) => row('Benefits', `b-${b.key}`, b.label, ({ product }) => benefitText(product.benefits.find((x) => x.key === b.key)))),
    row('Terms', 'pay', 'How claims are paid', ({ product }) => product.claims_payment_methods.map((m) => PAYMENT_LABEL[m] ?? humanise(m)).join(', ') || 'Not stated'),
    row('Terms', 'maxpets', 'Pets per policy', ({ product }) => (product.max_pets_per_policy ? `Up to ${product.max_pets_per_policy}` : 'Not stated')),
    row('Terms', 'underwriter', 'Underwriter', ({ product }) => product.underwriter_name ?? 'Not stated'),
    row('Terms', 'wording', 'Policy wording', ({ product }) => product.wording_summary ?? 'Ask a broker for the policy wording.'),
  ]
  return rows
}
