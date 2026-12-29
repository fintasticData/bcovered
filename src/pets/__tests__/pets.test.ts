import { describe, expect, it } from 'vitest'
import { calculateClaim } from '../lib/calculator'
import { comparisonRows } from '../lib/comparison'
import { buildComparisonPdf } from '../lib/comparisonPdf'
import { excessLabel, rand } from '../lib/format'
import { buildOffers, ratePet, sortOffers } from '../lib/quoteEngine'
import type { Breed, PetProduct } from '../types'

const product = (over: Partial<PetProduct> = {}): PetProduct => ({
  id: 'p1', product_version_id: 'v1', insurer_id: 'i1', insurer_name: 'Alpha (Demo)', product_name: 'Care', tier: 'comprehensive',
  summary: null, underwriter_name: null, species: ['dog', 'cat'], min_age_weeks: 8, max_entry_age_years: { dog: 9, dog_giant: 7, cat: 10 },
  excluded_breeds: ['Pug'], base_monthly_premium: { dog: 300, cat: 200 },
  rating_factors: { age_bands: [{ under_years: 2, factor: 1 }, { under_years: 99, factor: 1.2 }], size: { large: 1.1 } },
  annual_limit: 75000, per_incident_limit: 20000, excess_rule: { kind: 'fixed', amount: 500 }, reimbursement_pct: 80,
  waiting_periods: { accident: 0, illness: 30 }, pre_existing_terms: 'Excluded', multi_pet_discount_pct: 10, max_pets_per_policy: 5,
  claims_payment_methods: ['reimbursement'], wording_url: null, wording_summary: 'Demo wording', partnership_status: 'none',
  verification_status: 'demo', data_category: 'sample',
  benefits: [{ key: 'routine', label: 'Routine care', availability: 'optional', annual_limit: 1000, per_incident_limit: null, waiting_days: 30, addon_monthly_premium: 50, notes: null }],
  ...over,
})
const breeds: Breed[] = [
  { species: 'dog', name: 'Labrador', size_class: 'large' },
  { species: 'dog', name: 'Great Dane', size_class: 'giant' },
]
const today = new Date(2026, 11, 28)
const dog = { id: 'd', name: 'Bella', species: 'dog' as const, breed: 'Beagle', date_of_birth: '2025-12-28' }

describe('pet claim calculator', () => {
  it('matches the worked example', () => {
    const r = calculateClaim({ bill: 15000, excess: { kind: 'fixed', amount: 500 }, reimbursementPct: 80 })
    expect(r.afterExcess).toBe(14500)
    expect(r.insurerPays).toBe(11600)
    expect(r.customerPays).toBe(3400)
  })
  it('applies exclusions, minimum excess and limits', () => {
    const r = calculateClaim({ bill: 10000, excluded: 1000, excess: { kind: 'percent', pct: 1, minimum: 300 }, reimbursementPct: 100, perIncidentLimit: 5000, remainingLimit: 4000 })
    expect(r.excess).toBe(300)
    expect(r.insurerPays).toBe(4000)
    expect(r.limitShortfall).toBe(4700)
    expect(r.customerPays).toBe(6000)
  })
  it('never pays out on empty or tiny bills', () => {
    expect(calculateClaim({ bill: 0, excess: { kind: 'fixed', amount: 500 }, reimbursementPct: 80 }).insurerPays).toBe(0)
    expect(calculateClaim({ bill: 200, excess: { kind: 'fixed', amount: 500 }, reimbursementPct: 80 }).customerPays).toBe(200)
  })
})

describe('pet quote engine', () => {
  it('rates age, size, add-ons and multi-pet discount', () => {
    expect(ratePet(product(), dog, breeds, 1, [], today).monthly).toBe(300)
    const lab = { ...dog, breed: 'labrador', date_of_birth: '2023-12-28' }
    expect(ratePet(product(), lab, breeds, 2, ['routine'], today).monthly).toBe(Math.round((300 * 1.2 * 1.1 + 50) * 0.9))
  })
  it('enforces eligibility rules', () => {
    expect(ratePet(product(), { ...dog, species: 'reptile' }, breeds, 1, [], today).eligible).toBe(false)
    expect(ratePet(product(), { ...dog, date_of_birth: '2026-12-01' }, breeds, 1, [], today).eligible).toBe(false)
    expect(ratePet(product(), { ...dog, breed: 'pug' }, breeds, 1, [], today).eligible).toBe(false)
    expect(ratePet(product(), { ...dog, breed: 'Great Dane', date_of_birth: '2019-06-01' }, breeds, 1, [], today).eligible).toBe(false)
    expect(ratePet(product(), { ...dog, date_of_birth: null }, breeds, 1, [], today).eligible).toBe(false)
  })
  it('builds and neutrally orders offers', () => {
    const { offers, excluded } = buildOffers(
      [product({ id: 'b', insurer_name: 'Beta' }), product(), product({ id: 'c', species: ['cat'] })],
      [dog, { ...dog, id: 'r', species: 'rabbit' }], breeds, null, [], today,
    )
    expect(excluded).toHaveLength(1)
    expect(offers[0].eligible_count).toBe(1)
    expect(sortOffers(offers).map((o) => o.product_rule_id)).toEqual(['p1', 'b'])
  })
})

describe('pet comparison', () => {
  it('flags only differing rows', () => {
    const rows = comparisonRows([{ product: product() }, { product: product({ id: 'x', reimbursement_pct: 90 }) }])
    expect(rows.find((r) => r.key === 'copay')?.differs).toBe(true)
    expect(rows.find((r) => r.key === 'limit')?.differs).toBe(false)
  })
  it('produces a PDF', async () => {
    const bytes = await buildComparisonPdf([{ product: product({ pre_existing_terms: 'Owner’s pet — excluded' }) }, { product: product({ id: 'y' }) }], { demo: true })
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('%PDF')
  })
  it('formats money', () => {
    expect(rand(15000)).toBe('R15,000')
    expect(rand(null)).toBe('—')
    expect(excessLabel({ kind: 'percent', pct: 10, minimum: 300 })).toBe('10% (min R300)')
  })
})
