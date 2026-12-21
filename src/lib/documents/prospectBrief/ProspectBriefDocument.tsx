import { BCOVERED_REPORT_LOGOS } from '../insurerLogos'
import { citationHosts } from './mapProspectBrief'
import { PROSPECT_BRIEF_PRINT_CSS } from './printCss'
import type { ProspectBriefPresentation } from './types'
import { cn } from '@/lib/utils'

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url.slice(0, 48)
  }
}

/** Client-facing B Covered company briefing — preview on screen; email uses the PDF builder. */
export function ProspectBriefDocument({
  view,
  className,
}: {
  view: ProspectBriefPresentation
  className?: string
}) {
  const placeBits = [view.industry, view.area].filter(Boolean).join(' · ')

  return (
    <article
      id="prospect-brief-report"
      className={cn(
        'mx-auto max-w-3xl space-y-3 bg-white p-4 text-[var(--brand-primary,#243665)] sm:p-8',
        'font-[Arial,Helvetica,sans-serif]',
        className,
      )}
    >
      <style>{PROSPECT_BRIEF_PRINT_CSS}</style>

      <header className="summary-block overflow-hidden rounded-xl bg-[var(--brand-primary,#243665)] px-5 py-5 text-white">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span className="inline-flex rounded-md bg-white px-2 py-1 shadow-sm">
            <img
              src={BCOVERED_REPORT_LOGOS.onLight}
              alt="bCovered"
              className="bcovered-mark h-14 max-h-14 w-auto max-w-[120px] object-contain"
            />
          </span>
          <p className="pb-eyebrow text-[10px] font-semibold tracking-[0.14em] text-[var(--brand-accent,#8BD8BD)] uppercase">
            Business cover briefing
          </p>
        </div>
        <h1 className="pb-title mt-4 text-2xl font-bold leading-tight sm:text-3xl [font-family:Arial_Narrow,Arial,sans-serif]">
          {view.businessName}
        </h1>
        {placeBits ? <p className="pb-sub mt-1 text-sm text-white/80">{placeBits}</p> : null}
        <p className="pb-meta mt-3 text-xs text-[var(--brand-accent,#8BD8BD)]">
          Prepared {view.preparedLabel} · Ref {view.reference}
          {view.confidenceLabel ? ` · ${view.confidenceLabel}` : ''}
        </p>
      </header>

      {!view.hasEnrichment && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          This briefing is based on contact details on file. Run Deep enrich in Lead Intelligence for a fuller company and
          insurance view before emailing.
        </div>
      )}

      <section className="pb-section rounded-[10px] border border-[#e2e5e9] px-3.5 py-3">
        <h2 className="mb-1.5 text-[11px] font-bold tracking-[0.12em] text-[var(--brand-primary,#243665)] uppercase">
          About the business
        </h2>
        <p className="text-[13px] leading-relaxed text-[#252525]">{view.companyOverview}</p>
        <div className="pb-grid mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ['What they do', view.whatTheyDo],
              ['Locations', view.locations],
              ['Fleet / assets', view.fleetOrAssets],
              ['Size signals', view.sizeSignals],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="pb-fact rounded-lg bg-[#f5f6f7] px-2.5 py-2">
              <span className="mb-0.5 block text-[10px] font-bold tracking-wide text-gray-500 uppercase">{label}</span>
              <strong className="text-xs font-semibold text-[var(--brand-primary,#243665)]">{value}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="pb-section rounded-[10px] border border-[#e2e5e9] px-3.5 py-3">
        <h2 className="mb-1.5 text-[11px] font-bold tracking-[0.12em] text-[var(--brand-primary,#243665)] uppercase">
          Insurance considerations
        </h2>
        <p className="text-[13px] leading-relaxed text-[#252525]">{view.insuranceOutlook}</p>
        {view.recommendedCovers.length > 0 && (
          <div className="pb-chips mt-2 flex flex-wrap gap-1.5">
            {view.recommendedCovers.map((c) => (
              <span key={c} className="pb-chip rounded-full bg-[#e8f8f2] px-2.5 py-0.5 text-[11px] font-semibold text-[#1e4d3f]">
                {c}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="pb-section rounded-[10px] border border-[#e2e5e9] px-3.5 py-3">
        <h2 className="mb-1.5 text-[11px] font-bold tracking-[0.12em] text-[var(--brand-primary,#243665)] uppercase">
          Market context
        </h2>
        <p className="text-[13px] leading-relaxed text-[#252525]">{view.marketSummary}</p>
        {view.competitors.length > 0 && (
          <div className="mt-2">
            {view.competitors.map((c) => (
              <div key={c.name} className="pb-comp border-t border-[#eef1f7] py-1.5 first:border-t-0 first:pt-0">
                <strong className="block text-xs text-[var(--brand-primary,#243665)]">{c.name}</strong>
                {c.note ? <span className="text-xs text-gray-600">{c.note}</span> : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {view.discussionPoints.length > 0 && (
        <section className="pb-section rounded-[10px] border border-[#e2e5e9] px-3.5 py-3">
          <h2 className="mb-1.5 text-[11px] font-bold tracking-[0.12em] text-[var(--brand-primary,#243665)] uppercase">
            Points for our conversation
          </h2>
          <ul className="pb-points mt-1 space-y-1.5">
            {view.discussionPoints.map((pt) => (
              <li
                key={pt}
                className="relative pl-3.5 text-[13px] text-[#252525] before:absolute before:top-1.5 before:left-0 before:h-1.5 before:w-1.5 before:rounded-full before:bg-[var(--brand-accent,#8BD8BD)]"
              >
                {pt}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(view.website || view.email || view.phone || view.address) && (
        <section className="pb-section rounded-[10px] border border-[#e2e5e9] px-3.5 py-3">
          <h2 className="mb-1.5 text-[11px] font-bold tracking-[0.12em] text-[var(--brand-primary,#243665)] uppercase">
            Contact
          </h2>
          <div className="pb-grid mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {view.website && (
              <div className="pb-fact rounded-lg bg-[#f5f6f7] px-2.5 py-2">
                <span className="mb-0.5 block text-[10px] font-bold tracking-wide text-gray-500 uppercase">Website</span>
                <strong className="text-xs font-semibold text-[var(--brand-primary,#243665)]">{hostLabel(view.website)}</strong>
              </div>
            )}
            {view.email && (
              <div className="pb-fact rounded-lg bg-[#f5f6f7] px-2.5 py-2">
                <span className="mb-0.5 block text-[10px] font-bold tracking-wide text-gray-500 uppercase">Email</span>
                <strong className="text-xs font-semibold text-[var(--brand-primary,#243665)]">{view.email}</strong>
              </div>
            )}
            {view.phone && (
              <div className="pb-fact rounded-lg bg-[#f5f6f7] px-2.5 py-2">
                <span className="mb-0.5 block text-[10px] font-bold tracking-wide text-gray-500 uppercase">Phone</span>
                <strong className="text-xs font-semibold text-[var(--brand-primary,#243665)]">{view.phone}</strong>
              </div>
            )}
            {view.address && (
              <div className="pb-fact rounded-lg bg-[#f5f6f7] px-2.5 py-2">
                <span className="mb-0.5 block text-[10px] font-bold tracking-wide text-gray-500 uppercase">Address</span>
                <strong className="text-xs font-semibold text-[var(--brand-primary,#243665)]">{view.address}</strong>
              </div>
            )}
          </div>
        </section>
      )}

      <footer className="mt-3.5 border-t-2 border-[var(--brand-accent,#8BD8BD)] pt-2.5 text-[10px] leading-snug text-gray-500">
        <p>
          Prepared for {view.businessName} by {view.brokerageName}
          {view.brokerName ? ` · ${view.brokerName}` : ''}. This briefing summarises publicly available information and
          broker research to support a cover discussion. It is not a quotation, policy wording, or financial advice. Cover
          and premiums are confirmed only after underwriting with a licensed B Covered broker.
        </p>
        {view.citations.length > 0 && (
          <p className="mt-2">Sources reviewed: {citationHosts(view.citations).join(' · ')}</p>
        )}
      </footer>
    </article>
  )
}
