import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { zar } from '@/lib/money'
import { cn } from '@/lib/utils'
import { JourneyDots } from './RouteStops'
import {
  TRANSACTIONS_DEMO,
  TXN_TYPE_CLASS,
  txnTotals,
  type TransactionRow,
  type TxnType,
} from './workboardDemo'

export function TransactionsGrid({
  rows = TRANSACTIONS_DEMO,
  commissionOnly = false,
  onOpenDifference,
  expandedId,
  onExpand,
}: {
  rows?: TransactionRow[]
  commissionOnly?: boolean
  onOpenDifference?: (row: TransactionRow) => void
  expandedId?: string | null
  onExpand?: (id: string | null) => void
}) {
  const [search, setSearch] = useState('')
  const [type, setType] = useState<'all' | TxnType>(commissionOnly ? 'commission' : 'all')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (commissionOnly && r.type !== 'commission') return false
      if (type !== 'all' && r.type !== type) return false
      if (!q) return true
      return (
        r.client.toLowerCase().includes(q) ||
        r.event.toLowerCase().includes(q) ||
        r.relatedRef.toLowerCase().includes(q)
      )
    })
  }, [rows, search, type, commissionOnly])

  const totals = txnTotals(commissionOnly ? filtered : rows)

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Premiums received" value={zar(totals.premiums)} hint="Cleared premiums only" />
        <KpiCard label="Claims paid" value={zar(totals.claimsPaid)} hint="Claim payments only" />
        <KpiCard
          label="Commission posted"
          value={zar(totals.commissionPosted)}
          hint="Commission receipts (not quote premiums)"
        />
      </div>

      {totals.commissionDiff.outstanding > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span className="font-semibold">Commission differences:</span>{' '}
          {zar(totals.commissionDiff.expected)} expected · {zar(totals.commissionDiff.received)} received ·{' '}
          {zar(totals.commissionDiff.outstanding)} outstanding
        </div>
      ) : null}

      <section className="rounded-2xl border border-navy-800/10 bg-white shadow-sm">
        <div className="flex flex-wrap items-end gap-2 border-b border-navy-800/10 px-3 py-2">
          <label className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <input
              className="field w-full py-1.5 pl-7 text-sm"
              placeholder="Search client, policy or event…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">
            Type
            <select
              className="field mt-0.5 block py-1.5 text-sm font-normal normal-case"
              value={type}
              onChange={(e) => setType(e.target.value as 'all' | TxnType)}
            >
              <option value="all">All types</option>
              <option value="premium">Premium</option>
              <option value="claim">Claim</option>
              <option value="sale">Sale</option>
              <option value="commission">Commission</option>
              <option value="service">Service</option>
              <option value="refund">Refund</option>
            </select>
          </label>
        </div>

        <div className="overflow-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-mist text-[10px] font-bold tracking-wide text-navy-500 uppercase">
              <tr>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Client / event</th>
                <th className="px-3 py-2">Payer / payee</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2">Case journey</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const open = expandedId === row.id
                return (
                  <Fragment key={row.id}>
                    <tr
                      className={cn(
                        'cursor-pointer border-t border-navy-800/5 hover:bg-mist/80',
                        open && 'bg-brand-50/60',
                      )}
                      onClick={() => onExpand?.(open ? null : row.id)}
                    >
                      <td className="px-3 py-2 tabular-nums text-navy-700">{row.time}</td>
                      <td className="px-3 py-2">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                            TXN_TYPE_CLASS[row.type],
                          )}
                        >
                          {row.type}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-navy-900">{row.client}</div>
                        <div className="text-[11px] text-navy-500">
                          {row.event}
                          {row.sample ? ' · SAMPLE' : ''}
                        </div>
                        <div className="text-[11px] text-navy-400">{row.relatedRef}</div>
                      </td>
                      <td className="px-3 py-2 text-navy-700">{row.payerPayee}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="font-medium tabular-nums text-navy-900">
                          {row.amount != null ? zar(row.amount) : '—'}
                        </div>
                        <div className="text-[10px] text-navy-500">{row.amountLabel}</div>
                      </td>
                      <td className="px-3 py-2">
                        <JourneyDots done={row.journeyDone} total={row.journeyTotal} current={row.journeyCurrent} />
                      </td>
                      <td className="px-3 py-2 text-navy-700">{row.status}</td>
                    </tr>
                    {open ? (
                      <tr className="border-t border-brand-100 bg-brand-50/40">
                        <td colSpan={7} className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span className="font-medium text-navy-800">{row.relatedRef}</span>
                            {row.commissionExpected != null ? (
                              <span className="text-navy-700">
                                Expected {zar(row.commissionExpected)} · received{' '}
                                {zar(row.commissionReceived ?? 0)}
                                {row.amount != null ? ` · outstanding ${zar(row.amount)}` : ''}
                              </span>
                            ) : null}
                            {row.status === 'Exception' ? (
                              <Button type="button" size="sm" onClick={() => onOpenDifference?.(row)}>
                                Review difference
                              </Button>
                            ) : null}
                            {row.policyId ? (
                              <Button type="button" size="sm" variant="outline" asChild>
                                <Link to={`/broker/financials?tab=statements`}>View statement</Link>
                              </Button>
                            ) : null}
                            {row.workItemId ? (
                              <Button type="button" size="sm" variant="outline" asChild>
                                <Link to={`/broker/workboard?tab=work&focus=${encodeURIComponent(row.workItemId)}`}>
                                  Open work item
                                </Link>
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <ActivityByHour rows={filtered} />
    </div>
  )
}

function KpiCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-navy-800/10 bg-white px-4 py-3 shadow-sm">
      <p className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-navy-900">{value}</p>
      <p className="text-[11px] text-navy-500">{hint}</p>
    </div>
  )
}

function ActivityByHour({ rows }: { rows: TransactionRow[] }) {
  const hours = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00']
  const buckets = hours.map((h) => {
    const hh = h.slice(0, 2)
    const inHour = rows.filter((r) => r.time.startsWith(hh))
    return {
      hour: h,
      commission: inHour.filter((r) => r.type === 'commission').length,
      premium: inHour.filter((r) => r.type === 'premium').length,
      claim: inHour.filter((r) => r.type === 'claim').length,
    }
  })
  const max = Math.max(1, ...buckets.map((b) => b.commission + b.premium + b.claim))

  return (
    <section className="rounded-2xl border border-navy-800/10 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-navy-900">Activity by hour</h3>
      <p className="mb-3 text-[11px] text-navy-500">SAMPLE stacked volume · commission / premium / claim</p>
      <div className="flex h-36 items-end gap-2">
        {buckets.map((b) => {
          const total = b.commission + b.premium + b.claim
          const h = `${Math.max(8, (total / max) * 100)}%`
          return (
            <div key={b.hour} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-col justify-end" style={{ height: '7rem' }}>
                <div className="flex w-full flex-col justify-end overflow-hidden rounded-t" style={{ height: h }}>
                  <div className="bg-emerald-500" style={{ height: `${(b.commission / Math.max(1, total)) * 100}%` }} />
                  <div className="bg-sky-500" style={{ height: `${(b.premium / Math.max(1, total)) * 100}%` }} />
                  <div className="bg-violet-500" style={{ height: `${(b.claim / Math.max(1, total)) * 100}%` }} />
                </div>
              </div>
              <span className="text-[10px] text-navy-500">{b.hour.slice(0, 2)}</span>
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-navy-600">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Commission
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-sky-500" /> Premium
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-violet-500" /> Claim
        </span>
      </div>
    </section>
  )
}
