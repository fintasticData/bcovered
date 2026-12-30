import { describe, expect, it } from 'vitest'
import { getCalculator } from '../definitions'
import { linkedDeltas } from './linked'
import { prefillInputs } from './prefill'

describe('linked vs snapshot prefill', () => {
  it('reports a delta when Fortuner premium changed and does not invent value', () => {
    const def = getCalculator('premium-escalation')!
    const deltas = linkedDeltas(def, { premium: 1800, annualIncrease: 8, years: 5 }, { premium: 1890, premiumFrequency: 'monthly' })
    expect(deltas).toEqual([{ inputId: 'premium', label: 'Current monthly premium', saved: 1800, latest: 1890 }])
    const dep = getCalculator('vehicle-depreciation')!
    const inputs = prefillInputs(dep, { itemLabel: 'Toyota Fortuner', premium: 1890, premiumFrequency: 'monthly', assetValue: null })
    expect(inputs.value).toBeNull()
  })
})
