import { useMemo, useState } from 'react'
import { formatOutput } from '../engine/formatters'
import { prefillInputs } from '../engine/prefill'
import type { CalculatorDefinition, DisplayMode, InputValues, PrefillContext } from '../engine/types'
import { useCalculator } from '../hooks/useCalculator'
import { useCalculatorScenarios } from '../hooks/useCalculatorScenarios'
import { CalculatorChart } from './CalculatorChart'
import { CalculatorComparison } from './CalculatorComparison'
import { CalculatorSlider } from './CalculatorSlider'

export interface CalculatorBlockProps {
  definition: CalculatorDefinition
  initialInputs?: InputValues
  context?: PrefillContext | null
  displayMode?: DisplayMode
  defaultOpen?: boolean
  defaultCompare?: boolean
  defaultHow?: boolean
  embedded?: boolean
  work?: boolean
  saveStatus?: string
  signedIn?: boolean
  onSave?: (inputs: InputValues, outputs: Record<string, number | null>) => void
  onAskAva?: (definition: CalculatorDefinition, inputs: InputValues) => void
  onRequestQuote?: () => void
  onRequestReview?: () => void
  onShare?: () => void
}

export function CalculatorBlock({
  definition,
  initialInputs,
  context,
  displayMode = 'workspace',
  defaultOpen = true,
  defaultCompare = false,
  defaultHow = false,
  embedded = false,
  work = false,
  saveStatus,
  signedIn,
  onSave,
  onAskAva,
  onRequestQuote,
  onRequestReview,
  onShare,
}: CalculatorBlockProps) {
  const seeded = useMemo(() => prefillInputs(definition, context, initialInputs), [definition, context, initialInputs])
  const { inputs, setInput, reset, result, originals } = useCalculator(definition, seeded)
  const [open, setOpen] = useState(embedded || defaultOpen)
  const [compare, setCompare] = useState(defaultCompare)
  const [how, setHow] = useState(defaultHow)
  const scenarios = useCalculatorScenarios(definition, inputs)
  const compact = displayMode === 'mini'

  const outputs = Object.fromEntries(Object.entries(result.outputs).map(([id, row]) => [id, row.value]))
  const primaryFormat = definition.outputs.find((o) => o.primary)?.format ?? 'number'
  const primaryLabel = definition.outputs.find((o) => o.primary)?.label ?? 'Result'
  const primaryValue = formatOutput(result.primary?.value, primaryFormat)
  const showBody = work || embedded || open
  const showChart = !compact && definition.visualisation.type !== 'none' && result.missing.length === 0
  const resultRows = work ? definition.outputs.filter((output) => !output.primary) : definition.outputs

  return (
    <article className={`bc-calc bc-calc-block${compact ? ' is-mini' : ''}${embedded || work ? ' is-embedded' : ''}${work ? ' is-work' : ''}`}>
      {!embedded && !work && (
        <button type="button" className="bc-calc-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span>
            <strong>{definition.name}</strong>
            {context?.itemLabel ? <span className="bc-calc-note"> · {context.itemLabel}</span> : null}
          </span>
          <span className="bc-calc-primary">{primaryValue}</span>
        </button>
      )}
      {work && (
        <div className={`bc-calc-hero-result${result.primary?.value == null ? ' is-empty' : ''}`}>
          <p className="bc-calc-note">{primaryLabel}</p>
          <p className="bc-calc-primary">{primaryValue}</p>
          <p className="bc-calc-note">Change the figures below. This does not change cover.</p>
          <div className="bc-calc-actions">
            {definition.actions.includes('save') && onSave && (
              <button type="button" className="bc-calc-btn bc-calc-btn--primary" onClick={() => onSave(inputs, outputs)}>
                {signedIn ? 'Save' : 'Sign in to save'}
              </button>
            )}
            {definition.actions.includes('compare') && (
              <button type="button" className="bc-calc-btn" onClick={() => setCompare((v) => !v)}>
                {compare ? 'Hide What If?' : 'Compare'}
              </button>
            )}
          </div>
        </div>
      )}
      {embedded && !work && (
        <p className="bc-calc-primary bc-calc-embedded-result">{primaryValue}</p>
      )}
      {showBody && (
        <div className="bc-calc-body">
          <section className="bc-calc-section">
            <h3>{work ? 'Your figures' : 'Inputs'}</h3>
            {definition.inputs.map((input) => (
              <CalculatorSlider
                key={input.id}
                def={input}
                value={inputs[input.id] ?? null}
                original={originals[input.id] ?? null}
                onChange={(value) => setInput(input.id, value)}
              />
            ))}
          </section>
          {resultRows.length > 0 && (
            <section className="bc-calc-section">
              <h3>Results</h3>
              <div className="bc-calc-results">
                {resultRows.map((output) => (
                  <div key={output.id} className={`bc-calc-result${output.primary ? ' is-primary' : ''}`}>
                    <span>{output.label}</span>
                    <span>{formatOutput(result.outputs[output.id]?.value, output.format)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {showChart && (
            <section className="bc-calc-section">
              <h3>Visualisation</h3>
              <CalculatorChart definition={definition} inputs={inputs} result={result} />
            </section>
          )}
          {compare && (
            <section className="bc-calc-section">
              <h3>What If?</h3>
              <p className="bc-calc-note">Adjust each scenario independently. Premiums are entered or quote-supplied, never derived from excess.</p>
              {scenarios.scenarios.map((scenario) => (
                <details key={scenario.id} open={scenario.id === 'current'}>
                  <summary>{scenario.name}</summary>
                  {definition.inputs.map((input) => (
                    <CalculatorSlider
                      key={`${scenario.id}-${input.id}`}
                      def={input}
                      value={scenario.inputs[input.id] ?? inputs[input.id] ?? null}
                      original={inputs[input.id] ?? null}
                      onChange={(value) => scenarios.update(scenario.id, { ...scenario.inputs, [input.id]: value })}
                    />
                  ))}
                </details>
              ))}
              <CalculatorComparison definition={definition} comparison={scenarios.comparison} />
            </section>
          )}
          <section className="bc-calc-section">
            <h3>Actions</h3>
            <div className="bc-calc-actions">
              <button type="button" className="bc-calc-btn" onClick={reset}>
                Reset
              </button>
              {definition.actions.includes('compare') && !work && (
                <button type="button" className="bc-calc-btn" onClick={() => setCompare((v) => !v)}>
                  {compare ? 'Hide What If?' : 'Compare'}
                </button>
              )}
              {definition.actions.includes('save') && onSave && !work && (
                <button
                  type="button"
                  className="bc-calc-btn bc-calc-btn--primary"
                  onClick={() => onSave(inputs, outputs)}
                >
                  {signedIn ? 'Save' : 'Sign in to save'}
                </button>
              )}
              {definition.actions.includes('share') && signedIn && onShare && (
                <button type="button" className="bc-calc-btn" onClick={onShare}>
                  Share
                </button>
              )}
              {definition.actions.includes('askAva') && (
                <button type="button" className="bc-calc-btn bc-calc-btn--accent" onClick={() => onAskAva?.(definition, inputs)}>
                  Ask Ava
                </button>
              )}
              {definition.actions.includes('requestQuote') && onRequestQuote && (
                <button type="button" className="bc-calc-btn" onClick={onRequestQuote}>
                  Request Quote
                </button>
              )}
              {definition.actions.includes('requestReview') && onRequestReview && (
                <button type="button" className="bc-calc-btn" onClick={onRequestReview}>
                  Request review
                </button>
              )}
            </div>
            {saveStatus && <p className="bc-calc-status">{saveStatus}</p>}
            <p className="bc-calc-note">{definition.disclaimer}</p>
            <button type="button" className="bc-calc-btn" onClick={() => setHow((v) => !v)}>
              How this is calculated
            </button>
            {how && (
              <div className="bc-calc-how">
                <p>{definition.howCalculated}</p>
                <ul>
                  {definition.assumptions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </article>
  )
}
