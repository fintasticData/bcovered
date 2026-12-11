import type { ReactNode } from 'react'
import { Check, Info, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  buildQuotePresentation,
  formatQuoteRand,
  type QuotePresentation,
  type QuotedOfferView,
} from '@/lib/documents/qeQuoteMapping'
import { coverLabel, formatQeDate, isQuoted, vehicleItem } from '@/lib/qe/sampleQuotes'
import type { QeInsurerQuote, QeMotorRequest, QeResult } from '@/lib/qe/types'
import { cn } from '@/lib/utils'
import { Section } from '../shared/ui'
import { InsurerLogoMark } from '@/lib/documents/report'
import { DemoSampleBadge, OutcomeBadge } from './shared'

/** Legacy helpers used by offer dialog / flow panel. */
export const premiumText = (q: QeInsurerQuote) => (isQuoted(q) ? `${formatQuoteRand(q.totalPremium)}/month` : 'No quote')

export const excessText = (q: QeInsurerQuote) => {
  if (!isQuoted(q)) return 'No quote'
  const item = vehicleItem(q)
  const basic = item?.excess.find((x) => x.name.toLowerCase() === 'basic') ?? item?.excess[0]
  return basic ? formatQuoteRand(basic.value) : 'Not supplied'
}

export function SubmittedRequestSummary({ request, onEdit }: { request: Readonly<QeMotorRequest>; onEdit: () => void }) {
  const p = request.policyholder
  const v = request.vehicles[0]
  const initial = p.name?.trim()?.[0]
  const client =
    initial && p.surname?.trim() ? `${initial}. ${p.surname.trim()}` : p.surname?.trim() || 'On file'
  const rows: Array<[string, string]> = [
    ['Client', client],
    ['ID / ITC', p.idNumber?.trim() ? 'On file (not shown)' : '–'],
    ['Suburb', p.address.suburb],
    ['Vehicle M&M code', v?.meadCode ?? '–'],
    ['Model year', v ? String(v.year) : '–'],
    ['Cover', coverLabel(v?.cover)],
  ]
  return (
    <Section
      title="Submitted request"
      actions={
        <>
          <DemoSampleBadge />
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil /> Edit request
          </Button>
        </>
      }
    >
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(([k, val]) => (
          <div key={k}>
            <dt className="text-[11px] text-navy-500">{k}</dt>
            <dd className="font-medium break-words text-navy-900">{val}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

function PricedCard({
  offer,
  onOpen,
}: {
  offer: QuotedOfferView
  onOpen: (quoteID: number) => void
}) {
  return (
    <article
      className={cn(
        'rounded-xl border px-3 py-3',
        offer.lowestPremium ? 'border-emerald-400 bg-emerald-50/40' : 'border-navy-800/10 bg-white',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <InsurerLogoMark name={offer.displayName} imageUrl={offer.insurerImage} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-navy-900">{offer.displayName}</p>
            {offer.lowestPremium && (
              <p className="text-[11px] font-semibold text-emerald-800">Lowest monthly premium</p>
            )}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => onOpen(offer.quoteID)}>
          Choose this quote
        </Button>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-[11px] text-navy-500">Monthly premium</dt>
          <dd className="text-right font-semibold tabular-nums text-navy-900 sm:text-left">{formatQuoteRand(offer.monthlyPremium)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-navy-500">Quoted vehicle excess</dt>
          <dd className="text-right font-semibold tabular-nums text-navy-900 sm:text-left">
            {offer.basicExcess != null ? formatQuoteRand(offer.basicExcess) : 'Not supplied'}
          </dd>
        </div>
      </dl>
      {offer.sasria != null && (
        <p className="mt-1 text-[11px] text-navy-500">Sasria (breakdown): {formatQuoteRand(offer.sasria)}</p>
      )}
    </article>
  )
}

function DesktopTable({ view, onOpen }: { view: QuotePresentation; onOpen: (quoteID: number) => void }) {
  return (
    <div className="scroll-area hidden overflow-x-auto md:block">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="border-b border-brand-400/40">
            <th scope="col" className="px-3 py-2 text-left text-[11px] font-semibold tracking-wide text-navy-500 uppercase">
              Insurer
            </th>
            <th scope="col" className="px-3 py-2 text-right text-[11px] font-semibold tracking-wide text-navy-500 uppercase">
              Monthly premium
            </th>
            <th scope="col" className="px-3 py-2 text-right text-[11px] font-semibold tracking-wide text-navy-500 uppercase">
              Quoted vehicle excess
            </th>
            <th scope="col" className="px-3 py-2 text-right text-[11px] font-semibold tracking-wide text-navy-500 uppercase">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {view.priced.map((o) => (
            <tr key={o.quoteID} className={cn('border-t border-navy-800/10', o.lowestPremium && 'bg-emerald-50/50')}>
              <th scope="row" className="px-3 py-3 text-left font-semibold text-navy-900">
                <span className="inline-flex items-center gap-2">
                  <InsurerLogoMark name={o.displayName} imageUrl={o.insurerImage} size="sm" />
                  {o.displayName}
                  {o.lowestPremium && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                      <Check className="h-3 w-3" /> Lowest
                    </span>
                  )}
                </span>
              </th>
              <td className="px-3 py-3 text-right font-semibold tabular-nums text-navy-900">{formatQuoteRand(o.monthlyPremium)}</td>
              <td className="px-3 py-3 text-right tabular-nums text-navy-800">
                {o.basicExcess != null ? formatQuoteRand(o.basicExcess) : 'Not supplied'}
              </td>
              <td className="px-3 py-3 text-right">
                <Button variant="outline" size="sm" onClick={() => onOpen(o.quoteID)}>
                  Choose this quote
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function QeQuoteComparison({
  result,
  request,
  onOpen,
  vehicleSummaryOverride,
}: {
  result: QeResult
  request: Readonly<QeMotorRequest>
  onOpen: (quoteID: number) => void
  vehicleSummaryOverride?: string | null
}) {
  const view = buildQuotePresentation({ request, result, vehicleSummaryOverride })

  return (
    <Section
      title="Your motor insurance quotes"
      actions={
        <>
          <span className="text-[11px] text-navy-500">
            Ref {view.reference} · {view.quoteDateLabel}
          </span>
          <span className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
            <Info className="h-3.5 w-3.5 shrink-0" />
            B-Covered is your broker. Companies below are insurers.
          </span>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-semibold tracking-wide text-navy-500 uppercase">What you asked us to quote</h3>
          <p className="mt-1 text-sm font-medium text-navy-900">{view.vehicleSummary}</p>
          <p className="mt-1 text-[11px] text-navy-500">{view.excessExplainer}</p>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-navy-500 uppercase">Available quotes</h3>
          <div className="grid gap-2 md:hidden">
            {view.priced.map((o) => (
              <PricedCard key={o.quoteID} offer={o} onOpen={onOpen} />
            ))}
            {!view.priced.length && <p className="text-sm text-navy-600">No available offers for this vehicle.</p>}
          </div>
          <DesktopTable view={view} onOpen={onOpen} />
          {view.comparisonHint && <p className="mt-2 text-sm text-navy-700">{view.comparisonHint}</p>}
          {view.lowestPremiumLabel && <p className="text-[11px] font-medium text-emerald-800">{view.lowestPremiumLabel}</p>}
        </div>

        {view.unquoted.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-navy-500 uppercase">Insurer unable to quote</h3>
            <ul className="space-y-2">
              {view.unquoted.map((u) => (
                <li key={u.quoteID} className="rounded-xl border border-red-200 bg-red-50/60 px-3 py-2 text-sm text-red-900">
                  <span className="font-semibold">{u.displayName}</span>
                  <span className="mx-1.5 text-red-400">·</span>
                  {u.reason}
                  <span className="ml-1.5 font-semibold">No quote</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="rounded-xl border border-navy-800/10 bg-mist/60 px-3 py-3">
          <h3 className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Next step</h3>
          <p className="mt-1 text-sm text-navy-800">{view.nextStep}</p>
          <p className="mt-1 text-[11px] text-navy-600">{view.coverStartsNote}</p>
        </div>

        <details className="rounded-xl border border-navy-800/10 px-3 py-2">
          <summary className="cursor-pointer text-xs font-semibold text-navy-700">Details used for your quote</summary>
          <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {view.askedFields.map((f) => (
              <div key={`${f.group}-${f.label}`}>
                <dt className="text-[11px] text-navy-500">{f.label}</dt>
                <dd className="text-sm text-navy-900">{f.value}</dd>
              </div>
            ))}
          </dl>
          <h4 className="mt-3 text-[11px] font-semibold tracking-wide text-navy-500 uppercase">Policyholder</h4>
          <dl className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {view.policyholderPublic.map((f) => (
              <div key={f.label}>
                <dt className="text-[11px] text-navy-500">{f.label}</dt>
                <dd className="text-sm text-navy-900">{f.value}</dd>
              </div>
            ))}
          </dl>
        </details>

        <details className="rounded-xl border border-navy-800/10 px-3 py-2">
          <summary className="cursor-pointer text-xs font-semibold text-navy-700">Each insurer’s offer (broker trace)</summary>
          <div className="mt-2 space-y-3">
            {view.priced.map((o) => (
              <div key={o.quoteID} className="rounded-lg border border-navy-800/10 p-2 text-xs text-navy-700">
                <p className="font-semibold text-navy-900">{o.displayName}</p>
                <p>
                  Premium {formatQuoteRand(o.monthlyPremium)} · Excess{' '}
                  {o.basicExcess != null ? formatQuoteRand(o.basicExcess) : 'Not supplied'} · Sasria{' '}
                  {o.sasria != null ? formatQuoteRand(o.sasria) : 'Not supplied'} · Fees{' '}
                  {o.fees != null ? formatQuoteRand(o.fees) : 'Not supplied'}
                </p>
                <p>
                  Ref {o.insurerReference || '–'} · QE quote #{o.quoteID}
                  {o.quoteExpires ? ` · Expires ${formatQeDate(o.quoteExpires)}` : ''}
                </p>
              </div>
            ))}
            {view.unquoted.map((u) => (
              <div key={u.quoteID} className="rounded-lg border border-red-200 bg-red-50/40 p-2 text-xs text-red-900">
                <p className="font-semibold">{u.displayName}</p>
                <p>
                  No quote — {u.reason} · QE quote #{u.quoteID}
                </p>
              </div>
            ))}
          </div>
        </details>

        {view.brokerMissing.length > 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Before customer issue: {view.brokerMissing.join('; ')}.
          </p>
        )}
      </div>
    </Section>
  )
}

/** Keep OutcomeBadge usable for offer dialog. */
export function QuoteOutcomeBadge({ quote }: { quote: QeInsurerQuote }): ReactNode {
  return <OutcomeBadge quote={quote} />
}
