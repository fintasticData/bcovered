import { describe, expect, it } from 'vitest'
import { resolveInsurerLogoUrl } from './insurerLogos'

describe('resolveInsurerLogoUrl', () => {
  it('prefers QE image when present', () => {
    expect(resolveInsurerLogoUrl('Budget', 'https://qe.example/budget.png')).toBe('https://qe.example/budget.png')
  })

  it('maps known panel names to migration partner assets', () => {
    expect(resolveInsurerLogoUrl('Budget')).toBe('/migration/partners/budget.png')
    expect(resolveInsurerLogoUrl('Dial Direct - Personal')).toBe('/migration/partners/dialdirect.png')
    expect(resolveInsurerLogoUrl('First for Women')).toBe('/migration/partners/1st-for-women.png')
    expect(resolveInsurerLogoUrl('1st for Women')).toBe('/migration/partners/1st-for-women.png')
    expect(resolveInsurerLogoUrl('Virseker')).toBe('/migration/partners/virseker.png')
    expect(resolveInsurerLogoUrl('Auto & General')).toBe('/migration/partners/auto-general.png')
  })

  it('returns empty for unknown insurers', () => {
    expect(resolveInsurerLogoUrl('Unknown Mutual')).toBe('')
  })
})
