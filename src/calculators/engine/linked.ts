import type { CalculatorDefinition, InputValues, LinkedDelta, PrefillContext } from './types'
import { prefillInputs } from './prefill'

export function latestLinkedInputs(definition: CalculatorDefinition, context: PrefillContext | null | undefined): InputValues {
  return prefillInputs(definition, context)
}

export function linkedDeltas(
  definition: CalculatorDefinition,
  saved: InputValues,
  context: PrefillContext | null | undefined,
): LinkedDelta[] {
  if (!context) return []
  const latest = latestLinkedInputs(definition, context)
  const maps = definition.fieldMappings ?? {}
  return definition.inputs.flatMap((input) => {
    if (!maps[input.id]) return []
    const savedValue = saved[input.id] ?? null
    const latestValue = latest[input.id] ?? null
    if (savedValue === latestValue) return []
    if (savedValue == null && latestValue == null) return []
    return [{ inputId: input.id, label: input.label, saved: savedValue, latest: latestValue }]
  })
}

export function applyLinkedChoice(
  saved: InputValues,
  latest: InputValues,
  choice: 'latest' | 'original' | 'both',
): InputValues {
  if (choice === 'original') return { ...saved }
  if (choice === 'latest') return { ...saved, ...Object.fromEntries(Object.entries(latest).filter(([, v]) => v != null)) }
  return { ...saved }
}
