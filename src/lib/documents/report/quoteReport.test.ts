import { describe, expect, it } from 'vitest'
import { QE246927_REQUEST, QE246927_RESULT, QE246927_VEHICLE_LINE } from '@/data/qe/qe246927Reference'
import { buildQuotePresentation } from '../qeQuoteMapping'
import {
  DEFAULT_PRESENTATION_STYLE,
  PRESENTATION_STYLES,
  defaultPackConfig,
  enforceRequiredSections,
} from './types'

describe('Smart Quote report model (P1/P2)', () => {
  const view = buildQuotePresentation({
    request: QE246927_REQUEST,
    result: QE246927_RESULT,
    quoteDate: '2026-12-09T21:24:00',
    vehicleSummaryOverride: QE246927_VEHICLE_LINE,
  })

  it('exposes metrics, annualised premiums and premium bars from one snapshot', () => {
    expect(view.reference).toBe('QE246927')
    expect(view.headline).toMatch(/Your car/)
    expect(view.metrics.pricedCount).toBe(4)
    expect(view.metrics.unquotedCount).toBe(1)
    expect(view.metrics.lowestMonthlyPremium).toBe(531.42)
    expect(view.metrics.lowestQuotedExcess).toBe(6350)
    expect(view.metrics.availableOffersLabel).toBe('4 of 5')
    expect(view.priced[0].annualisedPremium).toBe(6377.04)
    expect(view.priced[0].premiumBarPct).toBeGreaterThan(0)
    expect(view.priced[0].premiumDeltaFromLowest).toBe(0)
    expect(view.priced[1].premiumDeltaFromLowest).toBe(23.03)
    expect(view.premiumBars).toHaveLength(4)
    expect(view.sections.disclosures).toBe(true)
  })

  it('defaults pack config to executive with required disclosures', () => {
    expect(DEFAULT_PRESENTATION_STYLE).toBe('executive')
    expect(PRESENTATION_STYLES.map((s) => s.id)).toEqual([
      'classic',
      'executive',
      'fintastic',
      'quick_quote',
    ])
    const cfg = defaultPackConfig(view)
    expect(cfg.style).toBe('executive')
    cfg.sections.disclosures = false
    expect(enforceRequiredSections(cfg.sections).disclosures).toBe(true)
  })

  it('resolves migration partner logos when QE insurerImage is empty', () => {
    expect(view.priced[0].insurerImage).toBe('/migration/partners/budget.png')
    expect(view.priced[1].insurerImage).toBe('/migration/partners/dialdirect.png')
    expect(view.priced.find((p) => /women/i.test(p.displayName))?.insurerImage).toBe(
      '/migration/partners/1st-for-women.png',
    )
    expect(view.priced.find((p) => /virseker/i.test(p.displayName))?.insurerImage).toBe(
      '/migration/partners/virseker.png',
    )
    expect(view.unquoted[0].insurerImage).toBe('/migration/partners/auto-general.png')
  })
})
