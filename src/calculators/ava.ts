import { runCalculator } from './engine/calculatorEngine'
import { formatOutput } from './engine/formatters'
import { calculatorsForRole, getCalculator, searchCalculators } from './definitions'
import type { CalculatorRole, InputValues } from './engine/types'

const SAMPLE_FORTUNER_PREMIUM = 1890

export interface CalculatorAvaResult {
  reply: string
  capability: string
  calculatorId?: string
  inputs?: InputValues
  outputs?: Record<string, number | null>
  needsConfirmation?: 'save' | 'share'
}

function roleFromActor(role: string): CalculatorRole {
  if (role === 'admin' || role === 'manager' || role === 'platform_admin') return 'staff'
  if (role === 'broker') return 'broker'
  if (role === 'customer' || role === 'member') return 'customer'
  if (role === 'business') return 'business'
  return 'guest'
}

function pickCalculator(text: string) {
  const lower = text.toLowerCase()
  if (/commission/.test(lower)) return getCalculator('broker-commission')
  if (/fleet/.test(lower)) return getCalculator('fleet-insurance')
  if (/excess/.test(lower)) return getCalculator('excess-comparison')
  if (/depreciat/.test(lower)) return getCalculator('vehicle-depreciation')
  if (/replacement|rebuild/.test(lower)) return getCalculator('replacement-value')
  if (/cover gap|shortfall|under.?insur/.test(lower)) return getCalculator('cover-gap')
  if (/afford/.test(lower)) return getCalculator('insurance-affordability')
  if (/compound|growth/.test(lower)) return getCalculator('compound-growth')
  if (/break.?even/.test(lower)) return getCalculator('break-even')
  if (/percent/.test(lower)) return getCalculator('percentage-change')
  if (/saving|alternative premium/.test(lower)) return getCalculator('premium-savings')
  if (/escalat|increas/.test(lower) && /premium/.test(lower)) return getCalculator('premium-escalation')
  if (/annually|annual premium|cost annually|premium cost/.test(lower)) return getCalculator('premium-escalation')
  return searchCalculators(text, 'customer')[0]
}

function parseNumber(text: string): number | null {
  const match = text.replace(/,/g, '').match(/r?\s*(\d+(?:\.\d+)?)/i)
  return match ? Number(match[1]) : null
}

export function runCalculatorUtterance(args: {
  text: string
  role: string
  category: 'sample' | 'live'
  confirm?: boolean
  recordedPremium?: number | null
}): CalculatorAvaResult | null {
  const lower = args.text.toLowerCase()
  const wantsCalc =
    /calculator|calculate|what if|saving|escalat|depreciat|excess comparison|cover gap|annually|annual premium|replacement value|affordability|fleet insurance|commission|compound|break.?even|percentage/.test(
      lower,
    ) || /fortuner.*(premium|cost)|premium.*(fortuner|annual)/.test(lower)
  if (!wantsCalc && !/list calculators|show calculators/.test(lower)) return null

  const role = roleFromActor(args.role)
  const available = calculatorsForRole(role)

  if (/list calculators|show calculators|which calculators/.test(lower)) {
    return {
      capability: 'calculators.list',
      reply: `Available calculators: ${available.map((c) => c.name).join(', ')}. Illustrative only — not a quotation.`,
    }
  }

  const definition = pickCalculator(args.text)
  if (!definition || !available.some((c) => c.id === definition.id)) {
    return { capability: 'calculators.list', reply: 'That calculator is not available for your role.' }
  }

  const inputs: InputValues = {}
  for (const input of definition.inputs) inputs[input.id] = input.defaultValue

  if (definition.id === 'premium-escalation' || definition.id === 'premium-savings') {
    const recorded =
      args.recordedPremium ??
      (/fortuner/.test(lower) && args.category === 'sample' ? SAMPLE_FORTUNER_PREMIUM : null)
    if (recorded != null) {
      if ('premium' in inputs) inputs.premium = recorded
      if ('currentPremium' in inputs) inputs.currentPremium = recorded
    } else if (/fortuner/.test(lower)) {
      if ('premium' in inputs) inputs.premium = null
      if ('currentPremium' in inputs) inputs.currentPremium = null
    }
    const typed = parseNumber(args.text)
    if (typed && typed >= 100) {
      if ('premium' in inputs) inputs.premium = typed
      if ('currentPremium' in inputs) inputs.currentPremium = typed
    }
  }

  if (definition.id === 'vehicle-depreciation' && /fortuner/.test(lower)) {
    inputs.value = null
  }

  const result = runCalculator(definition, inputs)
  const primary = definition.outputs.find((o) => o.primary)
  const primaryText = formatOutput(result.primary?.value, primary?.format ?? 'number')
  const missing = result.missing.length ? ` Missing values stay empty: ${result.missing.join(', ')}.` : ''

  if (/save/.test(lower)) {
    if (!args.confirm) {
      return {
        capability: 'calculators.save',
        calculatorId: definition.id,
        inputs,
        outputs: Object.fromEntries(Object.entries(result.outputs).map(([id, row]) => [id, row.value])),
        needsConfirmation: 'save',
        reply: `${definition.name} result is ${primaryText}.${missing} I will not save until you confirm. Reply “yes, save this calculation” to save.`,
      }
    }
    return {
      capability: 'calculators.save',
      calculatorId: definition.id,
      inputs,
      reply: `Confirmed. Open Calculators to save ${definition.name}. The engine already calculated ${primaryText}.`,
    }
  }

  if (/share/.test(lower)) {
    if (!args.confirm) {
      return {
        capability: 'calculators.share',
        calculatorId: definition.id,
        needsConfirmation: 'share',
        reply: `Sharing a calculation with your broker needs confirmation and does not change a policy. Reply “yes, share this calculation” to continue.`,
      }
    }
    return {
      capability: 'calculators.share',
      reply: 'Confirmed. Open the saved calculation and use Share. A share is not a policy change.',
    }
  }

  if (definition.id === 'premium-escalation' && /annually|annual/.test(lower)) {
    const monthly = inputs.premium
    if (monthly == null) {
      return {
        capability: 'calculators.run',
        calculatorId: definition.id,
        inputs,
        reply: 'The monthly premium is not supplied, so I will not invent an annual figure.',
      }
    }
    const annual = monthly * 12
    return {
      capability: 'calculators.run',
      calculatorId: definition.id,
      inputs,
      outputs: { annualPremium: annual, premium: monthly },
      reply: `Using the recorded monthly premium of ${formatOutput(monthly, 'currency')}, the annual premium at today’s rate is ${formatOutput(annual, 'currency')}. If you increase it each year, Premium Escalation projects ${primaryText} after ${inputs.years} years. This is illustrative and does not change cover.`,
    }
  }

  return {
    capability: 'calculators.run',
    calculatorId: definition.id,
    inputs,
    outputs: Object.fromEntries(Object.entries(result.outputs).map(([id, row]) => [id, row.value])),
    reply: `${definition.name}: ${primary?.label ?? 'Result'} ${primaryText}.${missing} ${definition.disclaimer}`,
  }
}
