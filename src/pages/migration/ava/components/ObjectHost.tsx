import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronRight, FileText, Plane } from 'lucide-react'
import { zar, type NeedsCallRow, type QuoteAlternative } from '../fixtures/poloRenewal'
import type { AppearanceTheme, ObjectDescriptor } from '../types'
import { avaWorkspaceStore } from '../avaWorkspaceStore'
import { AvaChatQuoteCard } from './AvaChatQuoteCard'

const AFRICAN_SUNSET = {
  burgundy: '#6D3245',
  orange: '#C26C3B',
  gold: '#D69E44',
  surface: '#FFF5E4',
  text: '#31252B',
}

function SwatchStrip({ items, mode }: { items: Array<AppearanceTheme | { name: string; swatches: string[] }>; mode: string }) {
  return (
    <div className="space-y-3" data-mode={mode}>
      <p className="text-xs font-semibold uppercase tracking-wide text-navy-500">{mode === 'draft' ? 'Draft candidates' : 'Saved themes'}</p>
      <div className="flex flex-col gap-2">
        {items.map((t, i) => (
          <button
            key={'id' in t ? t.id : `d-${i}`}
            type="button"
            className="flex items-center gap-3 rounded-lg border border-navy-100 bg-white px-3 py-2 text-left hover:border-brand-300"
            onClick={() =>
              avaWorkspaceStore.setSelected({
                id: 'id' in t ? t.id : `draft-${i}`,
                label: t.name,
                kind: 'theme',
                dataRef: 'id' in t ? t.id : `draft-${i}`,
              })
            }
          >
            <span className="w-6 text-xs text-navy-400">{i + 1}</span>
            <span className="flex gap-1">
              {t.swatches.map((c) => (
                <span key={c} className="h-6 w-6 rounded-md ring-1 ring-black/10" style={{ background: c }} title={c} />
              ))}
            </span>
            <span className="text-sm font-medium text-navy-900">{t.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

type CompareColumn = {
  id: string
  label: string
  terms: { monthlyPremium: number; basicExcess: number; courtesyCarDays: number; sourceLabel?: string }
  headerColor?: string
}

function ComparisonTable({
  title,
  columns,
  highlightExcessValue,
  documentLinks,
  palette,
  simulated,
  footer,
  actions,
}: {
  title?: string
  columns: CompareColumn[]
  highlightExcessValue?: number | null
  documentLinks?: Array<{ id: string; label: string; href: string }>
  palette?: 'default' | 'african_sunset'
  simulated?: boolean
  footer?: string
  actions?: Array<{ id: string; label: string; primary?: boolean; onClick?: () => void }>
}) {
  const sunset = palette === 'african_sunset'
  const headerColors = sunset
    ? [AFRICAN_SUNSET.burgundy, AFRICAN_SUNSET.orange, AFRICAN_SUNSET.gold, AFRICAN_SUNSET.burgundy]
    : undefined

  const rows: Array<{ key: string; label: string; get: (c: CompareColumn) => string; excess?: boolean }> = [
    { key: 'premium', label: 'Monthly premium', get: (c) => zar(c.terms.monthlyPremium) },
    { key: 'excess', label: 'Basic excess', get: (c) => zar(c.terms.basicExcess), excess: true },
    { key: 'courtesy', label: 'Courtesy car', get: (c) => `${c.terms.courtesyCarDays} days` },
  ]

  return (
    <div
      className="space-y-3 overflow-hidden rounded-xl border border-navy-100"
      style={sunset ? { background: AFRICAN_SUNSET.surface, color: AFRICAN_SUNSET.text } : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3">
        <div className="flex items-center gap-2">
          {title && <h3 className="text-sm font-semibold">{title}</h3>}
          {sunset && (
            <span className="inline-flex gap-1" aria-label="African Sunset palette">
              {[AFRICAN_SUNSET.burgundy, AFRICAN_SUNSET.orange, AFRICAN_SUNSET.gold].map((c) => (
                <span key={c} className="h-3 w-3 rounded-sm" style={{ background: c }} />
              ))}
            </span>
          )}
        </div>
        {simulated && (
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-800">Simulated quotes</span>
        )}
      </div>

      {/* Desktop semantic table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-navy-500">Cover detail</th>
              {columns.map((c, i) => (
                <th
                  key={c.id}
                  className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-white"
                  style={{ background: headerColors?.[i] ?? (i === columns.length - 1 ? '#1a2b23' : '#3d5a4c') }}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-navy-100/80">
                <th scope="row" className="px-3 py-2.5 font-semibold text-navy-800">
                  {row.label}
                </th>
                {columns.map((c) => {
                  const match = row.excess && highlightExcessValue != null && c.terms.basicExcess === highlightExcessValue
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-2.5 font-medium ${match ? 'bg-emerald-50' : ''}`}
                      style={match ? { boxShadow: 'inset 0 0 0 2px #166534' } : undefined}
                    >
                      <span className="inline-flex items-center gap-1">
                        {row.get(c)}
                        {match && (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden />
                            <span className="sr-only">Matches requested excess</span>
                          </>
                        )}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked */}
      <div className="space-y-3 px-3 pb-1 sm:hidden">
        {rows.map((row) => (
          <div key={row.key} className="rounded-lg border border-navy-100 bg-white/80 p-3">
            <p className="text-xs font-semibold uppercase text-navy-500">{row.label}</p>
            <ul className="mt-2 space-y-1.5">
              {columns.map((c) => {
                const match = row.excess && highlightExcessValue != null && c.terms.basicExcess === highlightExcessValue
                return (
                  <li key={c.id} className={`flex items-center justify-between text-sm ${match ? 'font-semibold text-emerald-800' : ''}`}>
                    <span>{c.label}</span>
                    <span className="inline-flex items-center gap-1">
                      {row.get(c)}
                      {match && <Check className="h-3.5 w-3.5" aria-label="Matches requested excess" />}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      {documentLinks && documentLinks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-navy-100 px-3 py-2 text-sm">
          {documentLinks.map((d, i) => (
            <span key={d.id} className="inline-flex items-center gap-1">
              {i > 0 && <span className="text-navy-300" aria-hidden>
                |
              </span>}
              <a href={d.href} className="inline-flex items-center gap-1 font-medium text-amber-800 underline-offset-2 hover:underline">
                <FileText className="h-3.5 w-3.5" />
                {d.label}
              </a>
            </span>
          ))}
        </div>
      )}

      {footer && <p className="px-3 pb-2 text-sm text-navy-600">{footer}</p>}

      {actions && actions.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-navy-100 px-3 py-3">
          {actions.map((a) =>
            a.primary ? (
              <button
                key={a.id}
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-navy-950"
                style={{ background: AFRICAN_SUNSET.gold }}
                onClick={a.onClick}
              >
                <Check className="h-4 w-4" />
                {a.label}
              </button>
            ) : (
              <button key={a.id} type="button" className="text-sm font-semibold underline" style={{ color: AFRICAN_SUNSET.burgundy }} onClick={a.onClick}>
                {a.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

function RenewalComparison({ payload }: { payload: ReturnType<typeof import('../services/renewalJourney').compareMotorRenewal> & { ok: true; collapsed?: boolean } }) {
  const [open, setOpen] = useState(!payload.collapsed)
  if (!open) {
    return (
      <button type="button" className="flex w-full items-center justify-between rounded-lg border border-navy-100 bg-white px-3 py-2 text-left text-sm" onClick={() => setOpen(true)}>
        <span className="font-medium text-navy-800">VW Polo · Renewal comparison</span>
        <ChevronRight className="h-4 w-4 text-navy-400" />
      </button>
    )
  }
  const { fixture, premiumDelta, excessDelta } = payload
  return (
    <div className="space-y-2">
      <button type="button" className="flex w-full items-center justify-between text-left text-xs text-navy-500" onClick={() => setOpen(false)}>
        <span>Collapse comparison</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      <ComparisonTable
        title="VW Polo · Renewal comparison"
        columns={[
          { id: 'current', label: 'Current', terms: fixture.current },
          { id: 'renewal', label: 'Renewal', terms: fixture.offer },
        ]}
        documentLinks={payload.documentLinks}
        footer={
          payload.insurerReasonAbsent
            ? 'The insurer hasn’t given a reason for the increase.'
            : undefined
        }
      />
      <p className="text-xs text-navy-500">
        Deltas: premium {premiumDelta >= 0 ? '+' : ''}
        {zar(premiumDelta)}/mo · excess {excessDelta >= 0 ? '+' : ''}
        {zar(excessDelta)}
      </p>
    </div>
  )
}

function NeedsCallGrid({
  rows,
  onSelect,
  onFindAlternatives,
  selectedId: selectedIdProp,
}: {
  rows: NeedsCallRow[]
  onSelect: (row: NeedsCallRow) => void
  onFindAlternatives?: (row: NeedsCallRow) => void
  selectedId?: string | null
}) {
  const [sortKey, setSortKey] = useState<'dueDate' | 'clientName'>('dueDate')
  const [expanded, setExpanded] = useState<string | null>(null)
  const selectedId = selectedIdProp ?? null
  const sorted = useMemo(() => [...rows].sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey]))), [rows, sortKey])

  return (
    <div className="overflow-hidden rounded-xl border border-navy-100">
      <div className="flex items-center gap-2 border-b border-navy-100 bg-navy-50/80 px-3 py-2 text-xs">
        <span className="font-semibold text-navy-700">Sort</span>
        <button type="button" className="rounded px-2 py-1 hover:bg-white" onClick={() => setSortKey('dueDate')}>
          Due date
        </button>
        <button type="button" className="rounded px-2 py-1 hover:bg-white" onClick={() => setSortKey('clientName')}>
          Client
        </button>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="bg-white text-xs uppercase text-navy-500">
          <tr>
            <th className="px-3 py-2">Client / vehicle</th>
            <th className="px-3 py-2">Reason</th>
            <th className="px-3 py-2">Due</th>
            <th className="px-3 py-2">Next action</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const isSelected = selectedId === r.id
            return (
              <tr key={r.id} className={`border-t border-navy-50 ${isSelected ? 'bg-amber-50/80 ring-1 ring-inset ring-amber-400' : 'hover:bg-brand-50/40'}`}>
                <td className="px-3 py-2">
                  <button type="button" className="flex items-start gap-2 text-left" onClick={() => setExpanded(expanded === r.id ? null : r.id)}>
                    {expanded === r.id ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0" /> : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" />}
                    <span className="font-medium text-navy-900">
                      {r.clientName} · {r.vehicleLabel}
                    </span>
                  </button>
                  {expanded === r.id && (
                    <p className="mt-2 pl-6 text-xs text-navy-600">
                      {r.customerRequestText ?? (r.isPolo ? 'Keep my basic excess at R5,000.' : 'No customer request attached.')}
                    </p>
                  )}
                </td>
                <td className="px-3 py-2 align-top text-navy-700">{r.reason}</td>
                <td className="px-3 py-2 align-top text-navy-700">{r.dueDate ? new Date(r.dueDate).toLocaleDateString() : '—'}</td>
                <td className="px-3 py-2 align-top">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {r.isPolo && onFindAlternatives ? (
                      <button
                        type="button"
                        className="rounded-md bg-[#f3e9d2] px-2.5 py-1 text-xs font-semibold text-navy-900 ring-1 ring-amber-300/60"
                        onClick={() => onFindAlternatives(r)}
                      >
                        Find alternatives
                      </button>
                    ) : (
                      <span className="text-xs text-navy-600">{r.nextAction}</span>
                    )}
                    <button type="button" className="text-[11px] font-semibold text-brand-700 underline" onClick={() => onSelect(r)}>
                      Open
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function TaskCard({
  payload,
}: {
  payload: {
    taskId: string
    reused: boolean
    requestedExcess: number
    vehicle: string
    status: string
    label: string
    clientName: string
    assignedBroker: string
  }
}) {
  const steps = [
    { id: 'requested', label: 'Requested', done: true },
    { id: 'review', label: 'Broker review', done: payload.status === 'in_review' || payload.status === 'responded' },
    { id: 'response', label: 'Response', done: payload.status === 'responded' },
  ]
  return (
    <div className="rounded-xl border border-navy-100 bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-navy-900">Broker request</h3>
        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-orange-900">
          {payload.status === 'awaiting_broker' ? 'Awaiting broker' : payload.status.replace(/_/g, ' ')}
        </span>
      </div>
      <ol className="mt-4 flex items-center gap-0">
        {steps.map((s, i) => (
          <li key={s.id} className="flex flex-1 items-center">
            <div className="flex flex-col items-center gap-1">
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${s.done ? 'bg-amber-500 text-white' : 'border border-navy-200 text-navy-400'}`}
              >
                {s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className="text-[10px] font-medium text-navy-600">{s.label}</span>
            </div>
            {i < steps.length - 1 && <span className={`mx-1 h-0.5 flex-1 ${s.done ? 'bg-amber-400' : 'bg-navy-100'}`} />}
          </li>
        ))}
      </ol>
      <dl className="mt-4 space-y-1.5 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-navy-500">Client</dt>
          <dd className="font-medium text-navy-900">{payload.clientName}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-navy-500">Vehicle</dt>
          <dd className="font-medium text-navy-900">{payload.vehicle}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-navy-500">Requested basic excess</dt>
          <dd className="font-medium text-navy-900">{zar(payload.requestedExcess)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-navy-500">Assigned broker</dt>
          <dd className="font-medium text-navy-900">{payload.assignedBroker}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[11px] text-amber-800">
        {payload.label}
        {payload.reused ? ' · reused existing request' : ''} · {payload.taskId}
      </p>
    </div>
  )
}

function Alternatives({
  payload,
  onPrepare,
  onSaveView,
}: {
  payload: {
    matches: QuoteAlternative[]
    alternatives: QuoteAlternative[]
    unknown: QuoteAlternative[]
    all: QuoteAlternative[]
    requestedExcess: number | null
    demo: boolean
    sourceLabel?: string
    mode?: string
    highlightExcess?: boolean
    renewalTerms?: { monthlyPremium: number; basicExcess: number; courtesyCarDays: number }
    themeName?: string | null
    request?: import('@/lib/qe/types').QeMotorRequest
    result?: import('@/lib/qe/types').QeResult
    vehicleSummary?: string | null
  }
  onPrepare?: (offerId: string) => void
  onSaveView?: () => void
}) {
  if (payload.request && payload.result) {
    return (
      <AvaChatQuoteCard
        request={payload.request}
        result={payload.result}
        vehicleSummary={payload.vehicleSummary}
        sampleLabel={
          payload.mode === 'qe_test'
            ? null
            : payload.mode === 'qe_reference'
              ? 'REFERENCE PACK — figures frozen at quotation time'
              : payload.demo
                ? 'SAMPLE — not binding cover'
                : null
        }
      />
    )
  }

  if (payload.mode === 'multi_offer' && payload.renewalTerms) {
    const cols: CompareColumn[] = [
      { id: 'renewal', label: 'Renewal offer', terms: { ...payload.renewalTerms, sourceLabel: 'Renewal offer' } },
      ...payload.all
        .filter((a) => a.status === 'ready')
        .map((a) => ({
          id: a.id,
          label: a.label,
          terms: { monthlyPremium: a.monthlyPremium, basicExcess: a.basicExcess, courtesyCarDays: a.courtesyCarDays },
        })),
    ]
    return (
      <ComparisonTable
        title={payload.themeName ? payload.themeName : 'African Sunset'}
        columns={cols}
        highlightExcessValue={payload.highlightExcess === false ? null : payload.requestedExcess}
        palette="african_sunset"
        simulated={payload.demo}
        actions={[
          {
            id: 'prepare-a',
            label: 'Prepare Option A for Priya',
            primary: true,
            onClick: () => onPrepare?.('option-a'),
          },
          {
            id: 'save-view',
            label: 'Save call view',
            onClick: () => onSaveView?.(),
          },
        ]}
      />
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-amber-800">{payload.sourceLabel ?? (payload.demo ? 'Demo sample quotes — not binding cover' : 'QE quotes')}</p>
      {payload.requestedExcess != null && <p className="text-sm text-navy-700">Requested basic excess {zar(payload.requestedExcess)}</p>}
      <ul className="space-y-2">
        {payload.all.map((a) => (
          <li key={a.id} className="rounded-lg border border-navy-100 px-3 py-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-navy-900">
                {a.label} · {a.insurer}
              </span>
              <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] uppercase text-navy-600">
                {a.match} · {a.status}
              </span>
            </div>
            <p className="text-navy-700">
              {a.status === 'ready' ? `${zar(a.monthlyPremium)} / mo · excess ${zar(a.basicExcess)}` : '—'} — {a.note}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RenewalCallView({
  payload,
}: {
  payload: {
    layout: { panels: Array<{ id: string; width: string; order: number }>; highlightFields: string[]; themeId: string | null }
    fixture: import('../fixtures/poloRenewal').PoloRenewalFixture
    theme: AppearanceTheme | null
  }
}) {
  const theme = payload.theme
  const style = theme
    ? ({
        background: theme.roles.background,
        color: theme.roles.text,
        ['--ava-accent' as string]: theme.roles.accent,
      } as CSSProperties)
    : undefined
  const sorted = [...payload.layout.panels].sort((a, b) => a.order - b.order)
  const highlight = payload.layout.highlightFields.includes('basicExcess')
  return (
    <div className="space-y-3 rounded-xl p-4 ring-1 ring-navy-100" style={style}>
      {theme && (
        <p className="text-xs font-semibold">
          Theme: {theme.name}
          <span className="ml-2 inline-flex gap-1">
            {theme.swatches.map((c) => (
              <span key={c} className="inline-block h-3 w-3 rounded-sm" style={{ background: c }} />
            ))}
          </span>
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {sorted.map((p) => {
          const terms = p.id === 'current_cover' ? payload.fixture.current : payload.fixture.offer
          const wide = p.width === 'wide' ? 'md:col-span-2' : ''
          return (
            <div
              key={p.id}
              className={`rounded-lg p-3 ${wide}`}
              style={{ background: theme?.roles.surface ?? '#fff', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.06)' }}
            >
              <h3 className="text-sm font-semibold">{p.id === 'current_cover' ? 'Current cover' : 'Renewal offer'}</h3>
              <p className="mt-1 text-sm">
                Premium {zar(terms.monthlyPremium)} / month · Excess{' '}
                <span style={highlight && p.id === 'renewal_offer' ? { color: theme?.roles.accent, fontWeight: 700 } : undefined}>
                  {zar(terms.basicExcess)}
                </span>
              </p>
              {highlight && p.id === 'renewal_offer' && (
                <p className="mt-2 text-sm font-semibold" style={{ color: theme?.roles.accent }}>
                  Basic excess increases by {zar(payload.fixture.offer.basicExcess - payload.fixture.current.basicExcess)}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function OfferApproval({
  payload,
  onApprove,
  onDismiss,
}: {
  payload: {
    draftId: string
    recipientName: string
    offerLabel: string
    terms: { monthlyPremium: number; basicExcess: number; courtesyCarDays: number; label: string }
    channel: string
    status: string
  }
  onApprove?: () => void
  onDismiss?: () => void
}) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
      <h3 className="text-sm font-semibold text-navy-900">Approve send to {payload.recipientName}</h3>
      <p className="mt-1 text-sm text-navy-700">
        {payload.terms.label}: {zar(payload.terms.monthlyPremium)}/month · {zar(payload.terms.basicExcess)} basic excess · channel {payload.channel}
      </p>
      <p className="mt-1 text-xs text-navy-500">Draft {payload.draftId} · status {payload.status}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-navy-950" onClick={onApprove}>
          Approve & send
        </button>
        <button type="button" className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm font-semibold text-navy-800" onClick={onDismiss}>
          Dismiss
        </button>
      </div>
    </div>
  )
}

function OfferReceipt({
  payload,
}: {
  payload: {
    status: string
    vehicle: string
    monthlyPremium: number
    basicExcess: number
    simulated: boolean
    footer?: string
  }
}) {
  return (
    <div className="rounded-xl border border-navy-100 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full" style={{ background: AFRICAN_SUNSET.gold }}>
          <Plane className="h-5 w-5 text-navy-900" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-navy-900">
            {payload.status === 'awaiting_client_decision' ? 'Awaiting client decision' : payload.status.replace(/_/g, ' ')}
          </h3>
          <p className="mt-1 text-sm text-navy-700">
            {payload.vehicle} · {zar(payload.monthlyPremium)}/month · {zar(payload.basicExcess)} basic excess
          </p>
          <p className="mt-2 text-xs text-navy-500">{payload.footer ?? 'Current cover remains in force.'}</p>
          {payload.simulated && <p className="mt-1 text-[10px] font-semibold uppercase text-orange-700">Simulated dispatch</p>}
        </div>
      </div>
    </div>
  )
}

type LeadGridRow = {
  id: string
  customerName: string
  stage: string
  ownerLabel: string
  nextContact: string | null
  dueDate: string | null
  overdue: boolean
}

function LeadsFollowupGrid({
  payload,
  unavailableReason,
  onSelect,
  onComposerAction,
}: {
  payload: {
    ok?: boolean
    rows?: LeadGridRow[]
    refreshedAt?: string
    dataMode?: string
    filter?: string
    emptyReason?: string
    message?: string
  }
  unavailableReason?: string
  onSelect: (row: LeadGridRow) => void
  onComposerAction?: (text: string) => void
}) {
  const rows = payload.rows ?? []
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-navy-600">
        <p className="font-semibold text-navy-900">Lead follow-ups</p>
        <div className="flex flex-wrap gap-2">
          <span>Source · {payload.dataMode === 'live' ? 'Live book' : 'Demo · broker book'}</span>
          {payload.refreshedAt && <span>Refreshed · {new Date(payload.refreshedAt).toLocaleTimeString()}</span>}
        </div>
      </div>
      {unavailableReason && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">{unavailableReason}</p>}
      {!rows.length && !unavailableReason && (
        <div className="rounded-xl border border-navy-200 bg-navy-50/60 px-4 py-5 text-sm text-navy-700">
          <p className="font-medium text-navy-900">No leads in this scope</p>
          <p className="mt-1 text-xs">This is a successful open with zero rows. Clear filters or change scope.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="text-xs font-semibold text-brand-800 underline" onClick={() => onComposerAction?.('Leads')}>
              Clear filters
            </button>
            <button type="button" className="text-xs font-semibold text-brand-800 underline" onClick={() => onComposerAction?.('Build my own view')}>
              Change scope
            </button>
          </div>
        </div>
      )}
      {rows.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-navy-100">
          <div className="grid grid-cols-[1.2fr_0.8fr_0.9fr_0.9fr] gap-2 border-b border-navy-100 bg-navy-50/80 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-navy-500">
            <span>Client</span>
            <span>Stage</span>
            <span>Owner</span>
            <span>Due</span>
          </div>
          {rows.map((r) => (
            <button
              key={r.id}
              type="button"
              className="grid w-full grid-cols-[1.2fr_0.8fr_0.9fr_0.9fr] gap-2 border-t border-navy-50 px-3 py-2 text-left text-sm hover:bg-brand-50/40"
              onClick={() => onSelect(r)}
            >
              <span className="font-medium text-navy-900">{r.customerName}</span>
              <span className="capitalize text-navy-700">{r.stage.replace(/_/g, ' ')}</span>
              <span className="text-navy-600">{r.ownerLabel}</span>
              <span className={r.overdue ? 'font-semibold text-rose-700' : 'text-navy-600'}>
                {r.dueDate ? new Date(r.dueDate).toLocaleDateString() : '—'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export type MyDayPayload = {
  title: string
  roleKey: string
  widgets: Array<{
    id: string
    title: string
    items: Array<{ id: string; label: string; detail: string }>
    actionLabel: string
    actionText: string
    /** Navigate instead of queueing actionText in the composer. */
    actionHref?: string
  }>
  refreshedAt?: string
}

function MyDayBoard({ payload, onComposerAction }: { payload: MyDayPayload; onComposerAction?: (text: string) => void }) {
  const navigate = useNavigate()
  const act = (w: MyDayPayload['widgets'][number]) => (w.actionHref ? navigate(w.actionHref) : onComposerAction?.(w.actionText))
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-navy-900">{payload.title}</h3>
        <p className="text-xs text-navy-500">
          {[
            `Role · ${payload.roleKey}`,
            payload.refreshedAt
              ? `Updated ${new Date(payload.refreshedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {payload.widgets.map((w) => (
          <section key={w.id} className="rounded-xl border border-navy-100 bg-white p-3 shadow-sm">
            <button
              type="button"
              className="text-left text-sm font-semibold text-navy-900 hover:text-brand-800"
              onClick={() => act(w)}
            >
              {w.title}
            </button>
            <ul className="mt-2 space-y-1.5">
              {w.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="w-full rounded-lg px-1 py-1 text-left text-sm hover:bg-navy-50"
                    onClick={() => act(w)}
                  >
                    <span className="font-medium text-navy-900">{item.label}</span>
                    <span className="mt-0.5 block text-xs text-navy-600">{item.detail}</span>
                  </button>
                </li>
              ))}
              {!w.items.length && <li className="text-xs text-navy-500">Nothing waiting here.</li>}
            </ul>
            <button
              type="button"
              className="mt-3 text-xs font-semibold text-brand-800 underline"
              onClick={() => act(w)}
            >
              {w.actionLabel}
            </button>
          </section>
        ))}
      </div>
    </div>
  )
}

function SimpleDomainGrid({
  title,
  rows,
  empty,
  unavailableReason,
}: {
  title: string
  rows: Array<{ id: string; title: string; detail: string; status: string }>
  empty?: string
  unavailableReason?: string
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold capitalize text-navy-900">{title}</h3>
      {unavailableReason && <p className="text-xs text-amber-900">{unavailableReason}</p>}
      {!rows.length ? (
        <p className="rounded-xl border border-dashed border-navy-200 px-3 py-4 text-sm text-navy-600">{empty ?? 'No rows in this scope.'}</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-navy-100">
          {rows.map((r) => (
            <div key={r.id} className="border-t border-navy-50 px-3 py-2 text-sm first:border-t-0">
              <p className="font-medium text-navy-900">
                {r.title} · {r.status}
              </p>
              <p className="text-xs text-navy-600">{r.detail}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ObjectHost({
  objects,
  onComposerAction,
}: {
  objects: ObjectDescriptor[]
  onComposerAction?: (text: string) => void
}) {
  if (!objects.length) {
    return (
      <div className="grid h-full place-items-center rounded-2xl border border-dashed border-navy-200 bg-white/60 p-8 text-center text-sm text-navy-600">
        Ask Ava for an outcome. Comparisons, grids, themes and renewal views will appear here in the same thread.
      </div>
    )
  }
  return (
    <div className="space-y-4">
      {objects.map((o) => (
        <article key={o.instanceId} className="rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
          {o.component !== 'my_day_board' && (
            <header className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold capitalize text-navy-900">{o.component.replace(/_/g, ' ')}</h2>
              <span className="text-[11px] text-navy-500">
                {o.freshness}
                {o.accessOk === false ? ` · unavailable: ${o.unavailableReason}` : ''}
              </span>
            </header>
          )}
          {o.component === 'renewal_comparison' && <RenewalComparison payload={o.payload as never} />}
          {o.component === 'renewals_call_grid' && (
            <NeedsCallGrid
              rows={(o.payload as { rows: NeedsCallRow[] }).rows}
              selectedId={avaWorkspaceStore.getSnapshot().state.selected?.id ?? null}
              onSelect={(row) => {
                const caseRef = {
                  id: row.id,
                  label: `${row.clientName} · ${row.vehicleLabel}`,
                  kind: 'renewal' as const,
                  dataRef: row.id,
                }
                const active = avaWorkspaceStore.getSnapshot().state.tabs.find(
                  (t) => t.id === avaWorkspaceStore.getSnapshot().state.activeTabId,
                )
                avaWorkspaceStore.setSelected(caseRef, { bindActiveCaseTab: active?.kind === 'split' })
                // From the queue: open/focus a dedicated case tab (does not show the grid there).
                if (active?.kind !== 'split') {
                  avaWorkspaceStore.openOrFocusCase(caseRef, `${row.clientName.split(' ').pop()} renewal`)
                }
              }}
              onFindAlternatives={(row) => {
                const caseRef = {
                  id: row.id,
                  label: `${row.clientName} · ${row.vehicleLabel}`,
                  kind: 'renewal' as const,
                  dataRef: row.id,
                }
                avaWorkspaceStore.setSelected(caseRef, { bindActiveCaseTab: true })
                avaWorkspaceStore.openOrFocusCase(caseRef, `${row.clientName.split(' ').pop()} renewal`)
                onComposerAction?.('Get alternatives for this one with the old excess')
              }}
            />
          )}
          {o.component === 'client_overview' && (
            <div className="space-y-3 rounded-xl border border-navy-100 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">Client overview</p>
                  <h3 className="text-sm font-semibold text-navy-900">
                    {(o.payload as { subjectLabel?: string }).subjectLabel ?? 'Client'}
                  </h3>
                </div>
                <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-navy-600">
                  {(o.payload as { recordKind?: string }).recordKind ?? 'record'} ·{' '}
                  {(o.payload as { dataMode?: string }).dataMode ?? 'sample'}
                </span>
              </div>
              <p className="text-sm text-navy-700">{(o.payload as { summary?: string }).summary}</p>
              <dl className="grid gap-2 sm:grid-cols-2">
                {((o.payload as { facts?: Array<{ label: string; value: string }> }).facts ?? []).map((f) => (
                  <div key={f.label} className="rounded-lg border border-navy-50 bg-navy-50/40 px-3 py-2">
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">{f.label}</dt>
                    <dd className="mt-0.5 text-sm text-navy-900">{f.value}</dd>
                  </div>
                ))}
              </dl>
              {((o.payload as { nextActions?: string[] }).nextActions?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {((o.payload as { nextActions: string[] }).nextActions).slice(0, 3).map((label) => (
                    <button
                      key={label}
                      type="button"
                      className="rounded-md border border-brand-200 bg-brand-50/50 px-2.5 py-1 text-xs font-semibold text-brand-900 hover:bg-brand-50"
                      onClick={() => onComposerAction?.(label === 'Compare renewal' ? 'Compare' : label)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {o.component === 'broker_task_card' && <TaskCard payload={o.payload as never} />}
          {o.component === 'quote_alternatives' && (
            <Alternatives
              payload={o.payload as never}
              onPrepare={() => onComposerAction?.('Prepare Option A for Priya')}
              onSaveView={() => onComposerAction?.('Save call view')}
            />
          )}
          {o.component === 'theme_swatch_strip' && (
            <SwatchStrip items={(o.payload as { items: AppearanceTheme[] }).items} mode={(o.payload as { mode: string }).mode} />
          )}
          {o.component === 'renewal_call_view' && <RenewalCallView payload={o.payload as never} />}
          {o.component === 'offer_approval' && (
            <OfferApproval
              payload={o.payload as never}
              onApprove={() => onComposerAction?.('Approve and send Option A to Priya')}
              onDismiss={() => onComposerAction?.('Dismiss approval')}
            />
          )}
          {o.component === 'offer_receipt' && <OfferReceipt payload={o.payload as never} />}
          {o.component === 'no_matching_offer' && (
            <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
              <h3 className="text-sm font-semibold text-rose-950">No matching offer</h3>
              <p className="text-sm text-rose-900">
                {(o.payload as { qualification?: string; nextStep?: string }).qualification ??
                  'No comparable offer meets the requested basic excess.'}
              </p>
              {(o.payload as { nextStep?: string }).nextStep && (
                <p className="text-sm font-medium text-navy-800">Next: {(o.payload as { nextStep: string }).nextStep}</p>
              )}
              <button
                type="button"
                className="text-xs font-semibold text-brand-800 underline"
                onClick={() => onComposerAction?.('Ask my broker for an option with a R4,000 basic excess.')}
              >
                Supported next step
              </button>
            </div>
          )}
          {o.component === 'claims_followup_grid' && (
            <div className="overflow-hidden rounded-xl border border-navy-100">
              {(o.payload as { rows: Array<{ id: string; clientName: string; missingItem: string; responsibleParty: string; nextAction: string; status: string }> }).rows.map(
                (r) => (
                  <div key={r.id} className="border-t border-navy-50 px-3 py-2 text-sm first:border-t-0">
                    <p className="font-medium text-navy-900">
                      {r.clientName} · {r.status.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-navy-600">
                      Missing: {r.missingItem} · Owner: {r.responsibleParty} · {r.nextAction}
                    </p>
                  </div>
                ),
              )}
              {o.unavailableReason && <p className="border-t border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-900">{o.unavailableReason}</p>}
            </div>
          )}
          {o.component === 'leads_followup_grid' && (
            <LeadsFollowupGrid
              payload={o.payload as {
                ok?: boolean
                rows?: Array<{
                  id: string
                  customerName: string
                  stage: string
                  ownerLabel: string
                  nextContact: string | null
                  dueDate: string | null
                  overdue: boolean
                }>
                refreshedAt?: string
                dataMode?: string
                filter?: string
                emptyReason?: string
                message?: string
              }}
              unavailableReason={o.unavailableReason}
              onSelect={(row) => {
                avaWorkspaceStore.setSelected({
                  id: row.id,
                  label: `${row.customerName} · ${row.stage}`,
                  kind: 'lead',
                  dataRef: row.id,
                })
              }}
              onComposerAction={onComposerAction}
            />
          )}
          {o.component === 'my_day_board' && <MyDayBoard payload={o.payload as MyDayPayload} onComposerAction={onComposerAction} />}
          {(o.component === 'endorsements_grid' || o.component === 'documents_grid' || o.component === 'valuations_grid') && (
            <SimpleDomainGrid
              title={o.component.replace(/_/g, ' ')}
              rows={(o.payload as { rows: Array<{ id: string; title: string; detail: string; status: string }> }).rows ?? []}
              empty={(o.payload as { emptyMessage?: string }).emptyMessage}
              unavailableReason={o.unavailableReason}
            />
          )}
          {o.component === 'template_card' && (
            <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3 text-sm">
              <p className="font-semibold text-navy-900">{(o.payload as { template: { name: string } }).template.name}</p>
              <p className="mt-1 text-xs text-navy-600">
                Rule:{' '}
                {(o.payload as { template: { definition: { comparisonRules: Array<{ ruleKey: string }> } } }).template.definition
                  .comparisonRules[0]?.ruleKey ?? '—'}
              </p>
            </div>
          )}
          {o.component === 'starter_pack_preview' && (
            <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/40 p-3 text-sm">
              <p className="font-semibold text-navy-900">Starter pack draft</p>
              <ul className="list-inside list-disc text-xs text-navy-700">
                {((o.payload as { pack: { templates: Array<{ name: string; taskKey: string }> } }).pack.templates ?? []).map((t) => (
                  <li key={t.taskKey}>{t.name}</li>
                ))}
              </ul>
              <button type="button" className="text-xs font-semibold text-brand-800 underline" onClick={() => onComposerAction?.('Publish the starter pack')}>
                Publish pack
              </button>
            </div>
          )}
        </article>
      ))}
    </div>
  )
}
