import {
  formatQuoteRand,
  QUOTE_PACK_DISCLAIMERS,
  STATUTORY_NOTICE_PARAGRAPHS,
  type QuotePresentation,
  type QuoteReportSectionKey,
} from '../qeQuoteMapping'
import {
  AssetDetailsList,
  AssetProfile,
  BrokerContact,
  ClassicComparisonTable,
  ComparisonMatrix,
  DisclosureSection,
  ExecutiveSummary,
  InsightPanel,
  PremiumChart,
  QuickLeadOffer,
  ReportFooter,
  ReportHeader,
  SectionGate,
  UnquotedBanner,
} from './ReportParts'
import { QUOTE_REPORT_PRINT_CSS } from './printCss'
import type { PresentationStyle } from './types'
import { cn } from '@/lib/utils'

export function QuoteReportDocument({
  view,
  style = 'executive',
  sections,
  sampleLabel,
  className,
}: {
  view: QuotePresentation
  style?: PresentationStyle
  sections?: Record<QuoteReportSectionKey, boolean>
  sampleLabel?: string | null
  className?: string
}) {
  const s = sections ?? view.sections

  return (
    <article
      id="smart-quote-report"
      className={cn(
        'mx-auto max-w-3xl space-y-5 bg-white p-4 text-[var(--brand-primary,#243665)] sm:p-8',
        'font-[Arial,Helvetica,sans-serif]',
        className,
      )}
    >
      <style>{QUOTE_REPORT_PRINT_CSS}</style>

      {style === 'executive' && (
        <>
          <ReportHeader view={view} sampleLabel={sampleLabel} variant="executive" />
          <SectionGate show={s.executive_summary}>
            <AssetProfile view={view} />
            <ExecutiveSummary view={view} />
          </SectionGate>
          <SectionGate show={s.premium_comparison}>
            <PremiumChart view={view} />
          </SectionGate>
          <SectionGate show={s.insights}>
            <InsightPanel view={view} />
          </SectionGate>
          <SectionGate show={s.asset_details}>
            <AssetDetailsList view={view} />
          </SectionGate>
          <SectionGate show={s.insurer_offers}>
            <InsurerOfferTrace view={view} />
          </SectionGate>
          <SectionGate show={s.broker_contact}>
            <BrokerContact view={view} />
          </SectionGate>
        </>
      )}

      {style === 'fintastic' && (
        <>
          <ReportHeader view={view} sampleLabel={sampleLabel} variant="executive" />
          <SectionGate show={s.executive_summary}>
            <AssetProfile view={view} />
            <ExecutiveSummary view={view} />
          </SectionGate>
          <SectionGate show={s.premium_comparison}>
            <ComparisonMatrix view={view} />
          </SectionGate>
          <SectionGate show={s.insights}>
            <InsightPanel view={view} />
          </SectionGate>
          <SectionGate show={s.asset_details}>
            <AssetDetailsList view={view} />
          </SectionGate>
          <SectionGate show={s.broker_contact}>
            <BrokerContact view={view} />
          </SectionGate>
        </>
      )}

      {style === 'classic' && (
        <>
          <ReportHeader view={view} sampleLabel={sampleLabel} variant="classic" />
          <p className="text-xs text-navy-600">
            B-Covered is your broker. The companies below are insurers responding to this request.
          </p>
          <SectionGate show={s.executive_summary}>
            <AssetProfile view={view} />
          </SectionGate>
          <SectionGate show={s.premium_comparison}>
            <ClassicComparisonTable view={view} />
            {view.comparisonHint && <p className="text-sm text-navy-700">{view.comparisonHint}</p>}
          </SectionGate>
          <SectionGate show={s.asset_details}>
            <AssetDetailsList view={view} />
          </SectionGate>
          <SectionGate show={s.insurer_offers}>
            <InsurerOfferTrace view={view} />
          </SectionGate>
          <SectionGate show={s.broker_contact}>
            <BrokerContact view={view} />
          </SectionGate>
        </>
      )}

      {style === 'quick_quote' && (
        <>
          <ReportHeader view={view} sampleLabel={sampleLabel} variant="minimal" />
          <SectionGate show={s.executive_summary}>
            <QuickLeadOffer view={view} />
            <AssetProfile view={view} />
          </SectionGate>
          <SectionGate show={s.premium_comparison}>
            <ClassicComparisonTable view={view} />
          </SectionGate>
          <SectionGate show={s.insights}>
            <InsightPanel view={view} />
          </SectionGate>
          <SectionGate show={s.broker_contact}>
            <BrokerContact view={view} />
          </SectionGate>
          {view.unquoted.map((u) => (
            <UnquotedBanner key={u.quoteID} offer={u} />
          ))}
        </>
      )}

      <SectionGate show={s.disclosures}>
        <div className="space-y-2 text-[11px] text-navy-600">
          {QUOTE_PACK_DISCLAIMERS.slice(1).map((p) => (
            <p key={p.slice(0, 40)}>{p}</p>
          ))}
        </div>
        <DisclosureSection paragraphs={STATUTORY_NOTICE_PARAGRAPHS} />
      </SectionGate>

      <ReportFooter view={view} />
    </article>
  )
}

function InsurerOfferTrace({ view }: { view: QuotePresentation }) {
  return (
    <section>
      <h2 className="section-heading text-sm font-semibold text-navy-900">Each insurer&apos;s offer</h2>
      <div className="mt-2 space-y-3">
        {view.priced.map((o) => (
          <div key={o.quoteID} className="insurer-card rounded-lg border border-navy-800/10 p-3 text-xs text-navy-700">
            <p className="font-semibold text-navy-900">{o.displayName}</p>
            <p>
              Monthly {formatQuoteRand(o.monthlyPremium)} · Excess{' '}
              {o.basicExcess != null ? formatQuoteRand(o.basicExcess) : 'Not supplied'} · Sasria{' '}
              {o.sasria != null ? formatQuoteRand(o.sasria) : 'Not supplied'} · Fees{' '}
              {o.fees != null ? formatQuoteRand(o.fees) : 'Not supplied'}
            </p>
            <p>
              Annualised {formatQuoteRand(o.annualisedPremium)} · Ref {o.insurerReference || '–'} · QE #{o.quoteID}
            </p>
          </div>
        ))}
        {view.unquoted.map((u) => (
          <UnquotedBanner key={u.quoteID} offer={u} />
        ))}
      </div>
    </section>
  )
}
