import { evaluateFormula, FormulaError, identifiersIn } from './parser'
import { defaultsFor, missingRequired } from './validation'
import type { CalculatorDefinition, EngineResult, InputValues, OutputValue } from './types'

function outputOrder(definition: CalculatorDefinition): string[] {
  const ids = definition.outputs.map((o) => o.id)
  const deps = new Map<string, Set<string>>()
  for (const output of definition.outputs) {
    const refs = identifiersIn(output.formula).filter((name) => ids.includes(name))
    deps.set(output.id, new Set(refs))
  }
  const ordered: string[] = []
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const visit = (id: string) => {
    if (visited.has(id)) return
    if (visiting.has(id)) throw new FormulaError(`Circular formula dependency at ${id}`)
    visiting.add(id)
    for (const dep of deps.get(id) ?? []) visit(dep)
    visiting.delete(id)
    visited.add(id)
    ordered.push(id)
  }
  for (const id of ids) visit(id)
  return ordered
}

export function runCalculator(definition: CalculatorDefinition, rawInputs?: InputValues): EngineResult {
  const inputs = defaultsFor(definition, rawInputs)
  const missing = missingRequired(definition, inputs)
  const errors: string[] = []
  const outputs: Record<string, OutputValue> = {}
  const vars: Record<string, number> = {}

  for (const input of definition.inputs) {
    const value = inputs[input.id]
    if (value != null && Number.isFinite(value)) vars[input.id] = value
  }

  if (missing.length) {
    for (const output of definition.outputs) {
      outputs[output.id] = { id: output.id, value: null, error: 'Waiting for inputs' }
    }
    const primaryDef = definition.outputs.find((o) => o.primary) ?? definition.outputs[0]
    return {
      calculatorId: definition.id,
      inputs,
      outputs,
      primary: primaryDef ? outputs[primaryDef.id]! : null,
      missing,
      errors,
    }
  }

  let order: string[]
  try {
    order = outputOrder(definition)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Invalid formulas'
    errors.push(message)
    for (const output of definition.outputs) {
      outputs[output.id] = { id: output.id, value: null, error: message }
    }
    return { calculatorId: definition.id, inputs, outputs, primary: null, missing, errors }
  }

  const byId = new Map(definition.outputs.map((o) => [o.id, o]))
  for (const id of order) {
    const output = byId.get(id)!
    try {
      const value = evaluateFormula(output.formula, vars)
      if (!Number.isFinite(value)) {
        outputs[id] = { id, value: null, error: 'Result is undefined' }
      } else {
        vars[id] = value
        outputs[id] = { id, value }
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Formula failed'
      errors.push(`${output.label}: ${message}`)
      outputs[id] = { id, value: null, error: message }
    }
  }

  const primaryDef = definition.outputs.find((o) => o.primary) ?? definition.outputs[0]
  return {
    calculatorId: definition.id,
    inputs,
    outputs,
    primary: primaryDef ? outputs[primaryDef.id]! : null,
    missing,
    errors,
  }
}

export function numericOutputs(result: EngineResult): Record<string, number | null> {
  const next: Record<string, number | null> = {}
  for (const [id, output] of Object.entries(result.outputs)) next[id] = output.value
  return next
}
