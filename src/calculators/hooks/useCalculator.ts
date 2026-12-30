import { useMemo, useState } from 'react'
import { runCalculator } from '../engine/calculatorEngine'
import { defaultsFor } from '../engine/validation'
import type { CalculatorDefinition, EngineResult, InputValues } from '../engine/types'

export function useCalculator(definition: CalculatorDefinition, initial?: InputValues) {
  const originals = useMemo(() => defaultsFor(definition, initial), [definition, initial])
  const [inputs, setInputs] = useState<InputValues>(originals)
  const result: EngineResult = useMemo(() => runCalculator(definition, inputs), [definition, inputs])

  const setInput = (id: string, value: number | null) => {
    setInputs((prev) => ({ ...prev, [id]: value }))
  }

  const reset = () => setInputs(originals)
  const replace = (next: InputValues) => setInputs(defaultsFor(definition, next))

  return { inputs, setInput, reset, replace, result, originals }
}
