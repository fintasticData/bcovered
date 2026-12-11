import type { QuotePresentation, QuoteReportSectionKey } from '../qeQuoteMapping'
import {
  DEFAULT_PRESENTATION_STYLE,
  PRESENTATION_STYLES,
  enforceRequiredSections,
  type DocumentAudience,
  type PresentationStyle,
  type QuotePackConfig,
} from './types'
import { cn } from '@/lib/utils'

const SECTION_LABELS: Record<QuoteReportSectionKey, string> = {
  executive_summary: 'Executive summary',
  premium_comparison: 'Premium comparison',
  asset_details: 'Customer and asset details',
  insurer_offers: 'Detailed insurer offers',
  insights: 'Insights',
  broker_contact: 'Broker commentary',
  disclosures: 'Statutory disclosures',
}

export function PrepareQuotePackPanel({
  view,
  config,
  onChange,
}: {
  view: QuotePresentation
  config: QuotePackConfig
  onChange: (next: QuotePackConfig) => void
}) {
  const selectedCount = Object.values(config.sections).filter(Boolean).length

  const setStyle = (style: PresentationStyle) => onChange({ ...config, style })
  const setAudience = (audience: DocumentAudience) => onChange({ ...config, audience })
  const toggleSection = (key: QuoteReportSectionKey) => {
    if (key === 'disclosures') return
    onChange({
      ...config,
      sections: enforceRequiredSections({ ...config.sections, [key]: !config.sections[key] }),
    })
  }

  return (
    <div className="space-y-4 rounded-xl border border-navy-800/10 bg-mist/40 p-4">
      <div>
        <h3 className="text-sm font-semibold text-navy-900">Prepare quote pack</h3>
        <p className="mt-0.5 text-xs text-navy-600">
          Ref {view.reference} · same snapshot as on-screen comparison
        </p>
      </div>

      <fieldset>
        <legend className="text-[11px] font-semibold tracking-wide text-navy-500 uppercase">Presentation style</legend>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PRESENTATION_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStyle(s.id)}
              className={cn(
                'rounded-xl border px-3 py-2 text-left transition',
                config.style === s.id
                  ? 'border-[var(--brand-accent,#8BD8BD)] bg-white ring-1 ring-[var(--brand-accent,#8BD8BD)]'
                  : 'border-navy-800/10 bg-white/70 hover:border-navy-800/20',
              )}
            >
              <span className="text-sm font-semibold text-navy-900">{s.label}</span>
              <span className="mt-0.5 block text-[11px] text-navy-600">{s.description}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-[11px] font-semibold tracking-wide text-navy-500 uppercase">Document audience</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(['customer', 'broker'] as DocumentAudience[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAudience(a)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold capitalize',
                config.audience === a
                  ? 'bg-[var(--brand-primary,#243665)] text-white'
                  : 'bg-white text-navy-700 ring-1 ring-navy-800/15',
              )}
            >
              {a}
            </button>
          ))}
        </div>
        {config.audience === 'broker' && view.brokerMissing.length > 0 && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-900">
            Internal: {view.brokerMissing.join('; ')}
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend className="text-[11px] font-semibold tracking-wide text-navy-500 uppercase">Include sections</legend>
        <ul className="mt-2 space-y-1.5">
          {(Object.keys(SECTION_LABELS) as QuoteReportSectionKey[]).map((key) => {
            const required = key === 'disclosures'
            return (
              <li key={key}>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-navy-800">
                  <input
                    type="checkbox"
                    checked={config.sections[key]}
                    disabled={required}
                    onChange={() => toggleSection(key)}
                    className="rounded border-navy-300"
                  />
                  <span>
                    {SECTION_LABELS[key]}
                    {required ? <span className="ml-1 text-[10px] text-navy-500">Required</span> : null}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
        <p className="mt-2 text-[11px] text-navy-500">
          {selectedCount} sections selected · A4 · PDF via print · Default style {DEFAULT_PRESENTATION_STYLE}
        </p>
      </fieldset>
    </div>
  )
}
