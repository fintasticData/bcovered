import type { CalculatorDefinition, CalculatorInputDef, InputValues } from './types'

export function clampToStep(value: number, def: CalculatorInputDef): number {
  const stepped = Math.round(value / def.step) * def.step
  const precision = String(def.step).includes('.') ? String(def.step).split('.')[1]!.length : 0
  return Number(stepped.toFixed(precision))
}

export function expandRange(def: CalculatorInputDef, value: number | null): { min: number; max: number } {
  if (value == null) return { min: def.min, max: def.max }
  return {
    min: Math.min(def.min, value),
    max: Math.max(def.max, value),
  }
}

export function validateInput(def: CalculatorInputDef, value: number | null): string | null {
  if (value == null) return def.required === false ? null : `${def.label} is required`
  if (!Number.isFinite(value)) return `${def.label} must be a number`
  if (def.kind === 'integer' && !Number.isInteger(value)) return `${def.label} must be a whole number`
  return null
}

export function missingRequired(definition: CalculatorDefinition, inputs: InputValues): string[] {
  return definition.inputs
    .filter((input) => input.required !== false && (inputs[input.id] == null || Number.isNaN(inputs[input.id]!)))
    .map((input) => input.id)
}

export function defaultsFor(definition: CalculatorDefinition, overrides?: InputValues): InputValues {
  const next: InputValues = {}
  for (const input of definition.inputs) {
    if (overrides && input.id in overrides) next[input.id] = overrides[input.id] ?? null
    else next[input.id] = input.defaultValue
  }
  return next
}
