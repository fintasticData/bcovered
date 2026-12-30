import { formatOutput } from '../engine/formatters'
import type { CalculatorDefinition, EngineResult, InputValues } from '../engine/types'

function series(definition: CalculatorDefinition, inputs: InputValues, result: EngineResult) {
  return definition.visualisation.fields.map((field) => {
    const input = inputs[field]
    const output = result.outputs[field]?.value
    const def = definition.inputs.find((i) => i.id === field) ?? definition.outputs.find((o) => o.id === field)
    const value = input ?? output ?? 0
    const label = def && 'label' in def ? def.label : field
    return { field, label, value: Number.isFinite(value) ? value : 0 }
  })
}

export function CalculatorChart({
  definition,
  inputs,
  result,
}: {
  definition: CalculatorDefinition
  inputs: InputValues
  result: EngineResult
}) {
  if (definition.visualisation.type === 'none' || result.missing.length) return null
  const rows = series(definition, inputs, result)
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1)

  if (definition.visualisation.type === 'gauge') {
    const pct = Math.max(0, Math.min(100, rows[0]?.value ?? 0))
    return (
      <svg className="bc-calc-chart" viewBox="0 0 220 88" role="img" aria-label="Cover gauge">
        <path d="M20 78 A90 90 0 0 1 200 78" fill="none" stroke="#e2e5e9" strokeWidth="12" />
        <path
          d="M20 78 A90 90 0 0 1 200 78"
          fill="none"
          stroke="#243665"
          strokeWidth="12"
          strokeDasharray={`${(pct / 100) * 283} 283`}
        />
        <text x="110" y="70" textAnchor="middle" fill="#243665" fontSize="16" fontWeight="700">
          {formatOutput(pct, 'percentage')}
        </text>
      </svg>
    )
  }

  if (definition.visualisation.type === 'line') {
    const points = rows
      .map((row, i) => {
        const x = 16 + (i * 180) / Math.max(rows.length - 1, 1)
        const y = 72 - (Math.abs(row.value) / max) * 52
        return `${x},${y}`
      })
      .join(' ')
    return (
      <svg className="bc-calc-chart" viewBox="0 0 220 88" role="img" aria-label="Projection chart">
        <polyline fill="none" stroke="#243665" strokeWidth="3" points={points} />
        {rows.map((row, i) => {
          const x = 16 + (i * 180) / Math.max(rows.length - 1, 1)
          const y = 72 - (Math.abs(row.value) / max) * 52
          return <circle key={row.field} cx={x} cy={y} r="4" fill="#8bd8bd" stroke="#243665" />
        })}
      </svg>
    )
  }

  return (
    <svg className="bc-calc-chart" viewBox="0 0 220 88" role="img" aria-label="Comparison bars">
      {rows.map((row, i) => {
        const width = (Math.abs(row.value) / max) * 140
        const y = 10 + i * 24
        return (
          <g key={row.field}>
            <text x="0" y={y + 12} fontSize="9" fill="#6b7280">
              {row.label.slice(0, 12)}
            </text>
            <rect x="72" y={y} width={width} height="14" rx="3" fill={i === 0 ? '#243665' : '#8bd8bd'} />
          </g>
        )
      })}
    </svg>
  )
}
