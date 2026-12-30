import { useEffect, useMemo, useState } from 'react'
import { runScenarios, type Scenario } from '../engine/scenarioEngine'
import type { CalculatorDefinition, InputValues } from '../engine/types'

export function useCalculatorScenarios(definition: CalculatorDefinition, base: InputValues) {
  const [scenarios, setScenarios] = useState<Scenario[]>([
    { id: 'current', name: 'Current', inputs: base },
    { id: 'a', name: 'Option A', inputs: base },
    { id: 'b', name: 'Option B', inputs: base },
  ])

  useEffect(() => {
    setScenarios((rows) => rows.map((row) => (row.id === 'current' ? { ...row, inputs: base } : row)))
  }, [base])

  const comparison = useMemo(() => runScenarios(definition, scenarios), [definition, scenarios])

  const update = (id: string, inputs: InputValues) => {
    setScenarios((rows) => rows.map((row) => (row.id === id ? { ...row, inputs } : row)))
  }

  return { scenarios, comparison, update, setScenarios }
}
