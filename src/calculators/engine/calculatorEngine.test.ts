import { describe, expect, it } from 'vitest'
import { runCalculator } from './calculatorEngine'
import { evaluateFormula } from './parser'
import { getCalculator } from '../definitions'
import { prefillInputs } from './prefill'
import { depreciation } from './formulaRegistry'

describe('calculator engine', () => {
  it('computes premium savings from the brief example', () => {
    const def = getCalculator('premium-savings')!
    const result = runCalculator(def, { currentPremium: 1500, alternativePremium: 1200, months: 12 })
    expect(result.outputs.monthlySaving?.value).toBe(300)
    expect(result.outputs.annualSaving?.value).toBe(3600)
    expect(result.outputs.savingPercentage?.value).toBe(20)
    expect(result.outputs.fiveYearSaving?.value).toBe(18000)
  })

  it('computes vehicle depreciation 650000 at 12% for 3 years', () => {
    const def = getCalculator('vehicle-depreciation')!
    const result = runCalculator(def, { value: 650000, depreciationRate: 12, years: 3 })
    expect(Math.round(result.outputs.futureValue?.value ?? 0)).toBe(442957)
    expect(Math.round(depreciation(650000, 12, 3))).toBe(442957)
  })

  it('handles zero denominators without throwing', () => {
    const def = getCalculator('premium-savings')!
    const result = runCalculator(def, { currentPremium: 0, alternativePremium: 0, months: 12 })
    expect(result.outputs.savingPercentage?.value).toBeNull()
    expect(result.outputs.savingPercentage?.error).toBe('Result is undefined')
  })

  it('waits when required prefill values are missing', () => {
    const def = getCalculator('vehicle-depreciation')!
    const inputs = prefillInputs(def, { itemLabel: 'Toyota Fortuner', premium: 1890, premiumFrequency: 'monthly' })
    const result = runCalculator(def, inputs)
    expect(inputs.value).toBeNull()
    expect(result.missing).toContain('value')
    expect(result.primary?.value).toBeNull()
  })

  it('prefills Fortuner premium and leaves missing value empty', () => {
    const def = getCalculator('premium-escalation')!
    const inputs = prefillInputs(def, { premium: 1890, premiumFrequency: 'monthly', assetValue: null })
    expect(inputs.premium).toBe(1890)
  })

  it('does not invent fleet defaults when business prefill is missing', () => {
    const def = getCalculator('fleet-insurance')!
    const inputs = prefillInputs(def, { itemLabel: '4 selected', extras: { vehicles: null, averagePremium: null } })
    expect(inputs.vehicles).toBeNull()
    expect(inputs.averagePremium).toBeNull()
  })

  it('does not invent a default premium when the record value is missing', () => {
    const def = getCalculator('premium-escalation')!
    const inputs = prefillInputs(def, { itemLabel: '2020 Toyota Corolla', premium: null, premiumFrequency: 'monthly' })
    expect(inputs.premium).toBeNull()
  })

  it('does not derive excess comparison premiums from excess', () => {
    const def = getCalculator('excess-comparison')!
    const result = runCalculator(def, {
      currentExcess: 2500,
      currentPremium: 1500,
      optionAExcess: 5000,
      optionAPremium: null,
      optionBExcess: 10000,
      optionBPremium: null,
      claims: 1,
      months: 12,
    })
    expect(result.missing).toEqual(expect.arrayContaining(['optionAPremium', 'optionBPremium']))
    expect(result.outputs.optionAClaimCost?.value).toBeNull()
  })

  it('compares excess options only when premiums are supplied', () => {
    const def = getCalculator('excess-comparison')!
    const result = runCalculator(def, {
      currentExcess: 2500,
      currentPremium: 1500,
      optionAExcess: 5000,
      optionAPremium: 1300,
      optionBExcess: 10000,
      optionBPremium: 1100,
      claims: 1,
      months: 12,
    })
    expect(result.outputs.currentClaimCost?.value).toBe(20500)
    expect(result.outputs.optionAClaimCost?.value).toBe(20600)
    expect(result.outputs.optionBClaimCost?.value).toBe(23200)
  })

  it('rejects disallowed formula syntax', () => {
    expect(() => evaluateFormula('eval(1)', {})).toThrow()
    expect(() => evaluateFormula('currentPremium; alert(1)', { currentPremium: 1 })).toThrow()
  })

  it('detects circular output dependencies', () => {
    const def = getCalculator('premium-savings')!
    const circular = {
      ...def,
      outputs: [
        { id: 'a', label: 'A', formula: 'b + 1', format: 'number' as const },
        { id: 'b', label: 'B', formula: 'a + 1', format: 'number' as const },
      ],
    }
    const result = runCalculator(circular, { currentPremium: 1500, alternativePremium: 1200, months: 12 })
    expect(result.errors[0]).toMatch(/Circular/)
  })

  it('allows negative savings', () => {
    const def = getCalculator('premium-savings')!
    const result = runCalculator(def, { currentPremium: 1200, alternativePremium: 1500, months: 12 })
    expect(result.outputs.monthlySaving?.value).toBe(-300)
  })
})
