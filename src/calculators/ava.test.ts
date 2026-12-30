import { describe, expect, it } from 'vitest'
import { runCalculatorUtterance } from './ava'

describe('calculator Ava utterances', () => {
  it('uses recorded Fortuner premium for annual cost', () => {
    const result = runCalculatorUtterance({
      text: 'What will my Fortuner premium cost annually?',
      role: 'customer',
      category: 'sample',
    })
    expect(result?.capability).toBe('calculators.run')
    expect(result?.outputs?.annualPremium).toBe(22680)
    expect(result?.reply).toMatch(/R/)
  })

  it('does not invent Fortuner vehicle value', () => {
    const result = runCalculatorUtterance({
      text: 'Calculate vehicle depreciation for my Fortuner',
      role: 'customer',
      category: 'sample',
    })
    expect(result?.reply.toLowerCase()).toMatch(/not supplied|empty|missing/)
  })

  it('does not invent a live Fortuner premium', () => {
    const result = runCalculatorUtterance({
      text: 'What will my Fortuner premium cost annually?',
      role: 'customer',
      category: 'live',
    })
    expect(result?.reply.toLowerCase()).toMatch(/not supplied|will not invent/)
  })

  it('asks for confirmation before save', () => {
    const result = runCalculatorUtterance({
      text: 'Save this premium savings calculator',
      role: 'customer',
      category: 'sample',
    })
    expect(result?.needsConfirmation).toBe('save')
  })
})
