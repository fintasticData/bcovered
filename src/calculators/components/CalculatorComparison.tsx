import { formatOutput } from '../engine/formatters'
import type { ScenarioComparison } from '../engine/scenarioEngine'
import type { CalculatorDefinition } from '../engine/types'

export function CalculatorComparison({
  definition,
  comparison,
}: {
  definition: CalculatorDefinition
  comparison: ScenarioComparison
}) {
  const rows = definition.outputs.slice(0, 6)
  return (
    <table className="bc-calc-compare">
      <thead>
        <tr>
          <th>Result</th>
          {comparison.scenarios.map((s) => (
            <th key={s.id}>{s.name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((output) => (
          <tr key={output.id}>
            <td>{output.label}</td>
            {comparison.scenarios.map((s) => (
              <td key={s.id}>{formatOutput(s.result.outputs[output.id]?.value, output.format)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
