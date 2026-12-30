import { monthlyFromFrequency } from './formatters'
import type { CalculatorDefinition, InputValues, PrefillContext } from './types'

function itemValue(ctx: PrefillContext): number | null {
  return ctx.assetValue ?? ctx.insuredValue ?? null
}

export function prefillInputs(definition: CalculatorDefinition, ctx: PrefillContext | null | undefined, current?: InputValues): InputValues {
  const next: InputValues = { ...(current ?? {}) }
  if (!ctx) return next
  const monthly = monthlyFromFrequency(ctx.premium ?? null, ctx.premiumFrequency)
  const maps = definition.fieldMappings ?? {}
  for (const input of definition.inputs) {
    if (next[input.id] != null) continue
    const path = maps[input.id]
    let value: number | null = null
    if (path === 'policy.monthly_premium' || path === 'item.premium') value = monthly
    else if (path === 'policy.excess') value = ctx.excess ?? null
    else if (path === 'item.asset_value' || path === 'item.insured_value') value = itemValue(ctx)
    else if (ctx.extras && input.id in ctx.extras) value = ctx.extras[input.id] ?? null
    if (value != null) next[input.id] = value
    else if (path) next[input.id] = null
    else if (!(input.id in next)) next[input.id] = input.defaultValue
  }
  return next
}

export function sourceLabel(value: number | null | undefined, fromRecord: boolean): string {
  if (value == null) return 'Not supplied'
  return fromRecord ? 'From your record' : 'Entered by you'
}
