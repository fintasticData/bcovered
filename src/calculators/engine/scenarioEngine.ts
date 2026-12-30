import { runCalculator } from './calculatorEngine'
import type { CalculatorDefinition, EngineResult, InputValues } from './types'

export interface Scenario {
  id: string
  name: string
  inputs: InputValues
}

export interface ScenarioComparison {
  scenarios: Array<Scenario & { result: EngineResult }>
}

export function runScenarios(definition: CalculatorDefinition, scenarios: Scenario[]): ScenarioComparison {
  return {
    scenarios: scenarios.map((scenario) => ({
      ...scenario,
      result: runCalculator(definition, scenario.inputs),
    })),
  }
}

export function cloneScenario(base: InputValues, patch: InputValues): InputValues {
  return { ...base, ...patch }
}
