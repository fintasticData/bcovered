import { useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { RouteStops } from './RouteStops'
import { stopVisualFor, type TrixTypeDef, type TrixWorkItem } from './types'

export type StopRelatedItem = {
  id: string
  kind: string
  label: string
  href?: string
  required?: boolean
  status?: string
}

export type StopHistoryEntry = {
  id: string
  at: string
  actor: string
  summary: string
  evidence?: string
}

type TabId = 'overview' | 'related' | 'history'

/** Thin Trix stop inspect: Overview · Related · History. Inspection never advances the route. */
export function StopInspect({
  item,
  stageIndex,
  typeDef,
  related = [],
  history = [],
  onPrimaryAction,
  onAddRelated,
  mobileVerticalStops = false,
}: {
  item: TrixWorkItem
  stageIndex: number
  typeDef?: TrixTypeDef
  related?: StopRelatedItem[]
  history?: StopHistoryEntry[]
  onPrimaryAction?: () => void
  onAddRelated?: () => void
  mobileVerticalStops?: boolean
}) {
  const [tab, setTab] = useState<TabId>('overview')
  const stage = item.stages[stageIndex]
  const visual = stopVisualFor(item, stageIndex)
  const isCurrent = stageIndex === item.currentStop
  const primary = typeDef?.defaultActions[0] ?? item.nextAction ?? 'Open'

  const overviewCopy =
    visual === 'done'
      ? 'Completed stop — outcome and history only. Viewing does not change the recorded state.'
      : visual === 'blocked'
        ? `Blocked — ${item.facts?.blockReason ?? 'see responsible party'}.`
        : visual === 'current'
          ? 'Current stop. Viewing leaves the recorded workflow state intact.'
          : 'Upcoming stop — prerequisites must be met before this decision.'

  return (
    <div className="flex h-full flex-col text-sm">
      <header className="border-b border-navy-800/10 px-1 pb-3">
        <p className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">
          {typeDef?.label ?? item.type} · {stage?.label ?? 'Stop'}
        </p>
        <h2 className="mt-1 text-base font-semibold text-navy-900">{item.customerLabel}</h2>
        <p className="text-navy-600">{item.title}</p>
        {item.sample ? (
          <span className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 uppercase">
            SAMPLE
          </span>
        ) : null}
      </header>

      {mobileVerticalStops ? (
        <div className="border-b border-navy-800/10 py-3">
          <RouteStops item={item} vertical selectedStageIndex={stageIndex} />
        </div>
      ) : null}

      <nav className="mt-3 flex gap-1 border-b border-navy-800/10" aria-label="Stop details">
        {(
          [
            ['overview', 'Overview'],
            ['related', `Related${related.length ? ` (${related.length})` : ''}`],
            ['history', 'History'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={cn(
              '-mb-px cursor-pointer border-b-2 px-3 py-2 text-sm font-medium',
              tab === id ? 'border-brand-500 text-navy-900' : 'border-transparent text-navy-600',
            )}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="flex-1 space-y-4 overflow-auto py-4">
        {tab === 'overview' ? (
          <>
            <p className="text-navy-700">{overviewCopy}</p>
            <dl className="grid gap-2">
              <Fact label="State" value={visual} />
              <Fact label="Owner" value={item.ownerLabel} />
              <Fact label="Branch" value={item.branch ?? '—'} />
              <Fact label="Due" value={item.dueAt ?? '—'} />
              <Fact label="Next decision" value={isCurrent ? primary : currentHint(visual)} />
            </dl>
            {isCurrent ? (
              <div className="rounded-xl border border-navy-800/10 bg-mist p-3">
                <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Permitted actions</p>
                <ul className="mt-1 list-inside list-disc text-navy-800">
                  {(typeDef?.defaultActions ?? [primary]).map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
                {onPrimaryAction ? (
                  <Button type="button" size="sm" className="mt-3" onClick={onPrimaryAction}>
                    {primary}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {item.facts ? (
              <div className="rounded-xl border border-navy-800/10 p-3">
                <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Context</p>
                <ul className="mt-2 space-y-1 text-navy-700">
                  {Object.entries(item.facts).map(([k, v]) => (
                    <li key={k}>
                      <span className="font-medium capitalize">{k.replace(/_/g, ' ')}:</span>{' '}
                      {v == null ? '—' : String(v)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-[11px] text-navy-500">Primary action stays on the in-row hub when the hub owns the decision.</p>
          </>
        ) : null}

        {tab === 'related' ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-navy-700">Linked entities, evidence, documents and child work.</p>
              {onAddRelated ? (
                <Button type="button" size="sm" variant="outline" onClick={onAddRelated}>
                  <Plus className="h-3.5 w-3.5" /> Add related
                </Button>
              ) : null}
            </div>
            {related.length === 0 ? (
              <p className="rounded-xl border border-dashed border-navy-800/15 bg-mist/50 px-3 py-6 text-center text-navy-600">
                No related records on this stop yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {related.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-navy-800/10 px-3 py-2"
                  >
                    <div>
                      <p className="font-medium text-navy-900">{r.label}</p>
                      <p className="text-[11px] text-navy-500">
                        {r.kind}
                        {r.required ? ' · required' : ''}
                        {r.status ? ` · ${r.status}` : ''}
                      </p>
                    </div>
                    {r.href ? (
                      <a href={r.href} className="text-xs font-semibold text-brand-700 underline">
                        Open
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}

        {tab === 'history' ? (
          history.length === 0 ? (
            <p className="rounded-xl border border-dashed border-navy-800/15 bg-mist/50 px-3 py-6 text-center text-navy-600">
              No transitions recorded for this stop yet.
            </p>
          ) : (
            <ol className="space-y-3">
              {history.map((h) => (
                <li key={h.id} className="border-l-2 border-brand-200 pl-3">
                  <p className="font-medium text-navy-900">{h.summary}</p>
                  <p className="text-[11px] text-navy-500">
                    {h.actor} · {h.at}
                    {h.evidence ? ` · evidence: ${h.evidence}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          )
        ) : null}
      </div>
    </div>
  )
}

function currentHint(visual: string): string {
  if (visual === 'done') return 'Completed'
  if (visual === 'blocked') return 'Unblock first'
  return 'Prerequisites'
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2">
      <dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">{label}</dt>
      <dd className="text-navy-900 capitalize">{value}</dd>
    </div>
  )
}
