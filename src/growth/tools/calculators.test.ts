import { describe, expect, it } from 'vitest'
import {
  compareExcess,
  homeContentsAssessment,
  insuranceHealthCheck,
  vehicleValueReview,
} from './calculators'

describe('Growth calculators', () => {
  it('compares excess within band', () => {
    const r = compareExcess(
      {
        base_premium: 950,
        excess_options: [2500, 5000, 7500, 10000],
        premium_delta_per_1000_excess: -18,
        min_premium: 620,
        max_premium: 1400,
      },
      5000,
    )
    expect(r.excess).toBe(5000)
    expect(r.indicative_monthly).toBeGreaterThanOrEqual(620)
    expect(r.indicative_monthly).toBeLessThanOrEqual(1400)
  })

  it('reviews vehicle value', () => {
    const r = vehicleValueReview({ purchase_price: 300000, year: 2022, current_year: 2026 })
    expect(r.age_years).toBe(4)
    expect(r.indicative_sum_insured).toBeLessThan(300000)
  })

  it('scores health check', () => {
    const r = insuranceHealthCheck({
      has_motor: true,
      has_home: true,
      has_contents: true,
      last_reviewed_months: 6,
    })
    expect(r.score).toBeGreaterThan(80)
  })

  it('assesses contents', () => {
    const r = homeContentsAssessment({ rooms: 3, quality: 'standard' })
    expect(r.indicative_contents).toBe(165000)
  })
})
