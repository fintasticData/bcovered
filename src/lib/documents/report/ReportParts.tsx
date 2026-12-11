import type { ReactNode } from 'react'
import {
  formatQuoteRand,
  type QuotePresentation,
  type QuotedOfferView,
  type UnquotedOfferView,
} from '../qeQuoteMapping'
import { BCOVERED_REPORT_LOGOS } from '../insurerLogos'
import { InsurerLogoMark } from './InsurerLogoMark'
import { cn } from '@/lib/utils'

function BCoveredMark({ onDark }: { onDark?: boolean }) {
  // Keep brand mark compact — stacked/dark assets are large; always constrain for screen + print.
  const mark = (
    <img
      src={BCOVERED_REPORT_LOGOS.onLight}
      alt="bCovered"
      className="bcovered-mark h-9 max-h-9 w-auto max-w-[160px] object-contain sm:h-10 sm:max-h-10"
    />
  )
  if (!onDark) return mark
  return <span className="bcovered-mark-chip inline-flex rounded-md bg-white px-2 py-1 shadow-sm">{mark}</span>
}

export function ReportHeader({
  view,
  sampleLabel,
  variant = 'executive',
}: {
  view: QuotePresentation
  sampleLabel?: string | null
  variant?: 'executive' | 'classic' | 'minimal'
}) {
  if (variant === 'classic') {
    return (
      <header className="border-b-2 border-[var(--brand-accent,#8BD8BD)] pb-3">
        <BCoveredMark />
        <p className="mt-2 text-sm font-semibold text-navy-900">Your motor insurance quotes</p>
        <p className="mt-0.5 text-xs text-navy-600">
          {view.customerDisplayName} · Ref {view.reference} · {view.quoteDateLabel}
          {sampleLabel ? ` · ${sampleLabel}` : ''}
        </p>
      </header>
    )
  }

  if (variant === 'minimal') {
    return (
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-navy-800/10 pb-3">
        <div>
          <BCoveredMark />
          <p className="mt-1.5 text-sm font-semibold text-navy-900">Quick quote summary</p>
        </div>
        <p className="text-xs text-navy-600">
          Ref {view.reference} · {view.quoteDateLabel}
        </p>
      </header>
    )
  }

  return (
    <header className="summary-block overflow-hidden rounded-xl bg-[var(--brand-primary,#243665)] px-5 py-5 text-white">
      <div className="sq-header-top flex flex-wrap items-start justify-between gap-2">
        <BCoveredMark onDark />
        <p className="sq-eyebrow text-[10px] font-semibold tracking-[0.14em] text-[var(--brand-accent,#8BD8BD)] uppercase">
          Personal insurance
        </p>
      </div>
      <h1 className="[font-family:var(--font-heading)] mt-4 text-2xl font-bold leading-tight sm:text-3xl">{view.headline}</h1>
      <p className="sq-sub mt-1 text-sm text-white/80">{view.subheadline}</p>
      <p className="sq-meta mt-3 text-xs text-[var(--brand-accent,#8BD8BD)]">
        Quote reference {view.reference} · {view.quoteDateLabel}
        {sampleLabel ? ` · ${sampleLabel}` : ''}
      </p>
    </header>
  )
}

export function ExecutiveSummary({ view }: { view: QuotePresentation }) {
  const m = view.metrics
  return (
    <section className="sq-metrics summary-block grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Summary metrics">
      <Metric
        label="Lowest monthly premium"
        value={m.lowestMonthlyPremium != null ? formatQuoteRand(m.lowestMonthlyPremium) : '—'}
        accent
      />
      <Metric
        label="Lowest quoted excess"
        value={m.lowestQuotedExcess != null ? formatQuoteRand(m.lowestQuotedExcess) : '—'}
      />
      <Metric label="Available offers" value={m.availableOffersLabel} />
    </section>
  )
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="metric-card rounded-xl border border-navy-800/10 bg-white px-3 py-3">
      <span className="sq-label text-[11px] tracking-wide text-navy-500 uppercase">{label}</span>
      <span
        className={cn(
          'sq-value [font-family:var(--font-heading)] mt-1 block text-xl font-bold tabular-nums',
          accent ? 'is-accent text-emerald-700' : 'text-[var(--brand-primary,#243665)]',
        )}
      >
        {value}
      </span>
    </div>
  )
}

export function AssetProfile({ view }: { view: QuotePresentation }) {
  return (
    <section className="asset-profile rounded-xl border border-navy-800/10 bg-mist/40 px-4 py-3">
      <p className="sq-kicker section-heading text-[11px] font-semibold tracking-wide text-navy-500 uppercase">Your vehicle</p>
      <p className="sq-vehicle mt-1 text-base font-semibold text-navy-900">{view.vehicleSummary}</p>
      {view.insuredAmount != null ? (
        <p className="mt-1 text-xs text-navy-600">Insured amount {formatQuoteRand(view.insuredAmount)}</p>
      ) : (
        <p className="mt-1 text-xs text-navy-500">Value basis shown is not a rand valuation unless an amount was supplied.</p>
      )}
    </section>
  )
}

export function PremiumChart({ view }: { view: QuotePresentation }) {
  if (!view.priced.length) return null
  return (
    <section className="sq-offers" aria-label="Premium comparison">
      <h2 className="section-heading text-sm font-semibold text-navy-900">Your insurance options</h2>
      <table className="sq-offer-table mt-3 w-full border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col">Insurer</th>
            <th scope="col" className="text-right">
              Monthly premium
            </th>
            <th scope="col" className="text-right">
              Vehicle excess
            </th>
          </tr>
        </thead>
        <tbody>
          {view.priced.map((o) => (
            <tr key={o.quoteID} className="sq-offer-row insurer-card border-b border-navy-800/10">
              <td className="py-2.5 pr-2 align-middle">
                <div className="sq-offer-insurer flex items-center gap-2 font-semibold text-navy-900">
                  <InsurerLogoMark name={o.displayName} imageUrl={o.insurerImage} size="sm" />
                  <span>{o.displayName}</span>
                  {o.lowestPremium ? <span className="sq-badge">Lowest premium</span> : null}
                </div>
                <div className="sq-bar mt-1.5 hidden h-1.5 overflow-hidden rounded-full bg-navy-100 sm:block" aria-hidden>
                  <span
                    className={cn('block h-full rounded-full', o.lowestPremium ? 'is-lowest bg-[var(--brand-accent,#8BD8BD)]' : 'bg-[var(--brand-primary,#243665)]')}
                    style={{ width: `${Math.max(o.premiumBarPct, 8)}%` }}
                  />
                </div>
              </td>
              <td className="sq-offer-premium py-2.5 px-2 text-right align-middle font-bold tabular-nums text-navy-900">
                {formatQuoteRand(o.monthlyPremium)}
                <span className="sq-unit ml-1 text-[11px] font-normal text-navy-500">per month</span>
              </td>
              <td className="sq-offer-excess py-2.5 pl-2 text-right align-middle tabular-nums text-navy-700">
                {o.basicExcess != null ? formatQuoteRand(o.basicExcess) : 'Not supplied'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function InsurerCard({ offer }: { offer: QuotedOfferView }) {
  return (
    <article className="insurer-card flex flex-col rounded-xl border border-navy-800/10 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <InsurerLogoMark name={offer.displayName} imageUrl={offer.insurerImage} size="hero" />
        {offer.lowestPremium ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
            Lowest premium
          </span>
        ) : (
          <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[10px] font-semibold text-navy-600">
            Alternative offer
          </span>
        )}
      </div>
      <p className="mt-3 text-xs font-semibold text-navy-700">{offer.displayName}</p>
      <p className="[font-family:var(--font-heading)] mt-1 text-2xl font-bold tabular-nums text-navy-900">
        {formatQuoteRand(offer.monthlyPremium)}
      </p>
      <p className="text-[11px] text-navy-500">Monthly premium</p>
      <dl className="mt-3 space-y-1.5 border-t border-navy-800/10 pt-2 text-xs">
        <Row label="Annualised premium" value={formatQuoteRand(offer.annualisedPremium)} />
        <Row
          label="Vehicle excess"
          value={offer.basicExcess != null ? formatQuoteRand(offer.basicExcess) : 'Not supplied'}
        />
        <Row label="Sasria line" value={offer.sasria != null ? formatQuoteRand(offer.sasria) : 'Not supplied'} />
      </dl>
    </article>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-navy-500">{label}</dt>
      <dd className="font-medium tabular-nums text-navy-900">{value}</dd>
    </div>
  )
}

export function ComparisonMatrix({ view }: { view: QuotePresentation }) {
  return (
    <section>
      <h2 className="section-heading text-sm font-semibold text-navy-900">Compare your cover</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {view.priced.map((o) => (
          <InsurerCard key={o.quoteID} offer={o} />
        ))}
      </div>
      {!view.priced.length && <p className="mt-2 text-sm text-navy-600">No available offers for this vehicle.</p>}
      {view.unquoted.map((u) => (
        <UnquotedBanner key={u.quoteID} offer={u} />
      ))}
      <p className="mt-3 text-[11px] text-navy-500">
        Annualised premiums assume 12 unchanged monthly payments. Sasria is shown as reported, without assuming it is an
        additional charge.
      </p>
    </section>
  )
}

export function UnquotedBanner({ offer }: { offer: UnquotedOfferView }) {
  return (
    <div className="unquoted-banner mt-3 flex gap-2 rounded-xl border border-navy-800/10 bg-navy-50/80 px-3 py-2 text-sm text-navy-800">
      <InsurerLogoMark name={offer.displayName} imageUrl={offer.insurerImage} size="sm" />
      <div>
        <p className="font-semibold">
          {offer.displayName} — No quote
        </p>
        <p className="text-xs text-navy-600">{offer.reason}</p>
      </div>
    </div>
  )
}

export function InsightPanel({ view }: { view: QuotePresentation }) {
  if (!view.comparisonHint && !view.unquoted.length) return null
  return (
    <section className="sq-insight rounded-xl border border-navy-800/10 bg-mist/50 px-4 py-3">
      <h2 className="section-heading text-sm font-semibold text-navy-900">Worth considering</h2>
      {view.comparisonHint && <p className="mt-1 text-sm text-navy-800">{view.comparisonHint}</p>}
      {view.unquoted.length > 0 && (
        <p className="mt-1 text-sm text-navy-700">
          {view.unquoted.length === 1
            ? 'One insurer was unable to quote.'
            : `${view.unquoted.length} insurers were unable to quote.`}{' '}
          Terms, benefits and additional excesses must be reviewed before selecting cover.
        </p>
      )}
    </section>
  )
}

export function ClassicComparisonTable({ view }: { view: QuotePresentation }) {
  return (
    <section>
      <h2 className="section-heading text-sm font-semibold text-navy-900">Available quotes</h2>
      <p className="mt-1 text-xs text-navy-500">{view.excessExplainer}</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--brand-accent,#8BD8BD)]">
              <th className="px-2 py-1.5 text-left text-[11px] font-semibold text-navy-500 uppercase">Insurer</th>
              <th className="px-2 py-1.5 text-right text-[11px] font-semibold text-navy-500 uppercase">Monthly</th>
              <th className="px-2 py-1.5 text-right text-[11px] font-semibold text-navy-500 uppercase">Excess</th>
            </tr>
          </thead>
          <tbody>
            {view.priced.map((o) => (
              <tr key={o.quoteID} className="border-b border-navy-800/10">
                <td className="px-2 py-2 font-semibold text-navy-900">
                  <span className="inline-flex items-center gap-2">
                    <InsurerLogoMark name={o.displayName} imageUrl={o.insurerImage} size="sm" />
                    {o.displayName}
                    {o.lowestPremium ? ' (lowest)' : ''}
                  </span>
                </td>
                <td className="px-2 py-2 text-right tabular-nums font-semibold">{formatQuoteRand(o.monthlyPremium)}</td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {o.basicExcess != null ? formatQuoteRand(o.basicExcess) : 'Not supplied'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view.unquoted.map((u) => (
        <UnquotedBanner key={u.quoteID} offer={u} />
      ))}
    </section>
  )
}

export function QuickLeadOffer({ view }: { view: QuotePresentation }) {
  const lead = view.priced[0]
  if (!lead) {
    return <p className="text-sm text-navy-600">No available offers for this vehicle.</p>
  }
  return (
    <section className="summary-block rounded-xl border border-[var(--brand-accent,#8BD8BD)] bg-[var(--brand-accent,#8BD8BD)]/15 px-4 py-4">
      <p className="text-[11px] font-semibold tracking-wide text-navy-600 uppercase">Primary offer</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <InsurerLogoMark name={lead.displayName} imageUrl={lead.insurerImage} size="lg" />
        <div>
          <p className="text-lg font-bold text-navy-900">{lead.displayName}</p>
          <p className="[font-family:var(--font-heading)] text-2xl font-bold tabular-nums text-[var(--brand-primary,#243665)]">
            {formatQuoteRand(lead.monthlyPremium)}
            <span className="ml-1 text-sm font-normal text-navy-600">/ month</span>
          </p>
        </div>
      </div>
      <p className="mt-2 text-xs text-navy-600">
        Excess {lead.basicExcess != null ? formatQuoteRand(lead.basicExcess) : 'Not supplied'}
        {view.priced.length > 1 ? ` · ${view.priced.length - 1} alternative offer(s) below` : ''}
      </p>
    </section>
  )
}

export function AssetDetailsList({ view }: { view: QuotePresentation }) {
  return (
    <section className="sq-details">
      <h2 className="section-heading text-sm font-semibold text-navy-900">Details used for your quote</h2>
      <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {view.askedFields.map((f) => (
          <div key={`${f.group}-${f.label}`}>
            <dt className="text-[11px] text-navy-500">{f.label}</dt>
            <dd className="text-sm text-navy-900">{f.value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-3 text-[11px] font-semibold tracking-wide text-navy-500 uppercase">Policyholder</h3>
      <dl className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {view.policyholderPublic.map((f) => (
          <div key={f.label}>
            <dt className="text-[11px] text-navy-500">{f.label}</dt>
            <dd className="text-sm text-navy-900">{f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function BrokerContact({ view }: { view: QuotePresentation }) {
  return (
    <section className="sq-broker rounded-xl border border-navy-800/10 px-4 py-3">
      <h2 className="section-heading text-sm font-semibold text-navy-900">Your B-Covered broker</h2>
      <p className="mt-1 text-sm text-navy-700">Personal assistance with your insurance selection.</p>
      <p className="mt-2 text-sm text-navy-800">{view.nextStep}</p>
      <p className="mt-1 text-xs text-navy-500">{view.coverStartsNote}</p>
    </section>
  )
}

export function DisclosureSection({ paragraphs }: { paragraphs: readonly string[] }) {
  return (
    <section className="border-t border-navy-800/10 pt-4">
      <h2 className="section-heading text-sm font-semibold text-navy-900">Disclosures</h2>
      <div className="mt-2 space-y-2 text-[11px] leading-relaxed text-navy-700">
        {paragraphs.map((para) => {
          const isTitle = para === para.toUpperCase() && para.length < 80
          return isTitle ? (
            <h3 key={para} className="pt-2 text-xs font-bold tracking-wide text-navy-900">
              {para}
            </h3>
          ) : (
            <p key={para.slice(0, 48)}>{para}</p>
          )
        })}
      </div>
    </section>
  )
}

export function ReportFooter({ view }: { view: QuotePresentation }) {
  return (
    <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-navy-800/10 pt-2 text-[10px] text-navy-500">
      <span>Quote {view.reference}</span>
      <span>bCovered Smart Quote · {view.quoteDateLabel}</span>
    </footer>
  )
}

export function SectionGate({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) return null
  return <>{children}</>
}
