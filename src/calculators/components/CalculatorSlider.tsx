import { formatInput, parseNumeric } from '../engine/formatters'
import { clampToStep, expandRange } from '../engine/validation'
import type { CalculatorInputDef } from '../engine/types'

export function CalculatorSlider({
  def,
  value,
  original,
  onChange,
}: {
  def: CalculatorInputDef
  value: number | null
  original: number | null
  onChange: (value: number | null) => void
}) {
  const range = expandRange(def, value)
  const shown = value ?? def.min
  const stepBy = (dir: number) => {
    const next = clampToStep((value ?? 0) + dir * def.step, def)
    onChange(next)
  }

  return (
    <div className="bc-calc-slider">
      <label htmlFor={`calc-${def.id}`}>{def.label}</label>
      {value == null && <span className="bc-calc-missing">Not supplied</span>}
      <div className="bc-calc-slider-row">
        <button type="button" aria-label={`Decrease ${def.label}`} onClick={() => stepBy(-1)}>
          −
        </button>
        <input
          id={`calc-${def.id}`}
          type="range"
          min={range.min}
          max={range.max}
          step={def.step}
          value={shown}
          aria-valuemin={range.min}
          aria-valuemax={range.max}
          aria-valuenow={value ?? undefined}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <button type="button" aria-label={`Increase ${def.label}`} onClick={() => stepBy(1)}>
          +
        </button>
        <input
          type="text"
          inputMode="decimal"
          aria-label={`${def.label} value`}
          value={formatInput(value, def.kind)}
          placeholder="Enter"
          onChange={(e) => onChange(parseNumeric(e.target.value))}
        />
      </div>
      {def.presets && def.presets.length > 0 && (
        <div className="bc-calc-presets">
          {def.presets.map((preset) => (
            <button key={preset} type="button" className="bc-calc-btn" onClick={() => onChange(preset)}>
              {def.kind === 'currency' ? `R${preset.toLocaleString('en-ZA')}` : def.kind === 'percentage' ? `${preset}%` : preset}
            </button>
          ))}
          <button type="button" className="bc-calc-btn" onClick={() => onChange(original)}>
            Reset
          </button>
        </div>
      )}
    </div>
  )
}
