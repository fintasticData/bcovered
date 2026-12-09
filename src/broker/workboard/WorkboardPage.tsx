import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LayoutGrid, Users } from 'lucide-react'
import { PageHeader } from '@/broker/PageHeader'
import { Page } from '@/broker/shared/ui'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import { ActionCard } from '@/fintastic-ux'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ContextMenuItem, ContextMenuState } from '@/broker/shared/RowContextMenu'
import { usePublishWorkspaceSelection, useRegisterWorkspaceFilters, type WorkspaceFilterRegistration } from '@/broker/shell'
import { TrixWorkGrid } from './TrixWorkGrid'
import { TransactionsGrid } from './TransactionsGrid'
import { WorkItemHub, WorkStageInspect } from './WorkItemHub'
import {
  DEMO_OWNER_AYANDA,
  DEMO_OWNER_NALEDI,
  DEMO_OWNER_THABO,
  TRANSACTIONS_DEMO,
  assignWorkItems,
} from './workboardDemo'
import {
  EMPTY_WORKBOARD_FILTERS,
  WORK_KPIS,
  WORK_TYPE_DEFS,
  bulkAssignable,
  countWorkKpis,
  deepLinkForWorkItem,
  type WorkItem,
  type WorkKpiId,
  type WorkType,
  type WorkboardFilters,
} from './workTypes'
import { russWorkingOnLine, setRussContextFromWorkItem } from './workboardRussContext'
import { useWorkboardItems, useWorkboardTransactions } from './workboardApi'
import { policyClaimsApi, usePolicyClaimsMutation } from '@/copilot/policyClaimsApi'
import { useDataCategory } from '@/lib/supabase/category'
import { supabaseAuth, useSupabaseAuth } from '@/lib/supabase/client'
import { useMe } from '@/api/hooks'

const FILTER_KEY = 'bcovered_workboard_filters_v1'

function readFilters(): WorkboardFilters {
  try {
    const raw = sessionStorage.getItem(FILTER_KEY)
    if (!raw) return EMPTY_WORKBOARD_FILTERS
    return { ...EMPTY_WORKBOARD_FILTERS, ...(JSON.parse(raw) as Partial<WorkboardFilters>) }
  } catch {
    return EMPTY_WORKBOARD_FILTERS
  }
}

export default function WorkboardPage() {
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const { data: me } = useMe()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as 'work' | 'transactions') || 'work'
  const scope = (params.get('scope') as 'mine' | 'team') || 'mine'
  const [reconnectBusy, setReconnectBusy] = useState(false)
  const [reconnectNote, setReconnectNote] = useState<string | null>(null)

  const [tick, setTick] = useState(0)
  const workQuery = useWorkboardItems(scope)
  const txnQuery = useWorkboardTransactions()
  const assignClaim = usePolicyClaimsMutation(policyClaimsApi.assignClaimOwner)
  const items = useMemo(() => workQuery.data?.items ?? [], [workQuery.data?.items, tick])
  const [filters, setFilters] = useState<WorkboardFilters>(() => readFilters())
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [gridExpanded, setGridExpanded] = useState(true)
  const [actionMenu, setActionMenu] = useState<ContextMenuState>(null)
  const [stageDrawer, setStageDrawer] = useState<{ item: WorkItem; stageIndex: number } | null>(null)
  const [txnExpanded, setTxnExpanded] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [assignOpen, setAssignOpen] = useState(false)

  const viewerOwnerId = workQuery.data?.memberId ?? DEMO_OWNER_NALEDI.id
  const kpiCounts = useMemo(() => countWorkKpis(items, scope, viewerOwnerId), [items, scope, viewerOwnerId])

  useEffect(() => {
    if (!focusedId && items[0]) setFocusedId(items[0].id)
  }, [items, focusedId])

  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters))
    } catch {
      /* ignore */
    }
  }, [filters])

  useEffect(() => {
    const focus = params.get('focus')
    if (focus && items.some((i) => i.id === focus)) {
      setFocusedId(focus)
      setExpandedRowId(focus)
    }
    const kpi = params.get('kpi') as WorkKpiId | null
    if (kpi && WORK_KPIS.some((k) => k.id === kpi)) {
      setFilters((f) => ({ ...f, kpi, type: 'all' }))
    }
    if (params.get('tab') === 'transactions' && params.get('commission') === '1') {
      const rows = txnQuery.rows ?? TRANSACTIONS_DEMO
      setTxnExpanded(rows.find((t) => t.status === 'Exception')?.id ?? null)
    }
  }, [params, items, txnQuery.rows])

  const setScope = (next: 'mine' | 'team') => {
    const p = new URLSearchParams(params)
    p.set('scope', next)
    setParams(p, { replace: true })
  }

  const setTab = (next: 'work' | 'transactions') => {
    const p = new URLSearchParams(params)
    p.set('tab', next)
    setParams(p, { replace: true })
  }

  const selectKpi = (id: WorkKpiId) => {
    const next = filters.kpi === id ? null : id
    setFilters({ ...EMPTY_WORKBOARD_FILTERS, kpi: next })
    setTab('work')
    if (id === 'commission_differences' && next) {
      /* stay on work; user can switch to transactions for money view */
    }
  }

  const menuFor = (row: WorkItem): ContextMenuItem[] => [
    {
      id: 'open',
      label: 'Open record',
      onSelect: () => {
        window.location.assign(deepLinkForWorkItem(row))
      },
    },
    {
      id: 'expand',
      label: 'Expand on board',
      onSelect: () => {
        setFocusedId(row.id)
        setExpandedRowId(row.id)
      },
    },
    {
      id: 'stage',
      label: 'Inspect current stop',
      onSelect: () => setStageDrawer({ item: row, stageIndex: row.currentStop }),
    },
  ]

  const checkedItems = items.filter((i) => checked.has(i.id))
  const canBulkAssign = bulkAssignable(checkedItems)

  const filterReg = useMemo((): WorkspaceFilterRegistration => {
    const types = (Object.keys(WORK_TYPE_DEFS) as WorkType[]).map((t) => ({
      id: `type:${t}`,
      label: WORK_TYPE_DEFS[t].label,
      active: filters.type === t,
      onPunch: () => setFilters((f) => ({ ...f, type: f.type === t ? 'all' : t, kpi: null })),
    }))
    const statuses: Array<{ id: string; label: string; value: WorkboardFilters['status'] }> = [
      { id: 'status:open', label: 'Open', value: 'open' },
      { id: 'status:blocked', label: 'Blocked', value: 'blocked' },
      { id: 'status:done', label: 'Done', value: 'done' },
    ]
    const statusChips = statuses.map((s) => ({
      id: s.id,
      label: s.label,
      active: filters.status === s.value,
      onPunch: () => setFilters((f) => ({ ...f, status: f.status === s.value ? 'all' : s.value })),
    }))
    const kpiChips = WORK_KPIS.map((k) => ({
      id: `kpi:${k.id}`,
      label: k.label,
      active: filters.kpi === k.id,
      onPunch: () => {
        setFilters((f) => ({
          ...EMPTY_WORKBOARD_FILTERS,
          kpi: f.kpi === k.id ? null : k.id,
        }))
        setTab('work')
      },
    }))
    let activeCount = 0
    if (filters.search.trim()) activeCount += 1
    if (filters.type !== 'all') activeCount += 1
    if (filters.owner !== 'all') activeCount += 1
    if (filters.status !== 'all') activeCount += 1
    if (filters.branch !== 'all') activeCount += 1
    if (filters.dueFrom || filters.dueTo) activeCount += 1
    if (filters.kpi) activeCount += 1
    return {
      deskId: 'workboard',
      title: 'Workboard filters',
      subtitle: 'Trix working grid · punch a chip to filter the board',
      activeCount,
      clearAll: () => setFilters(EMPTY_WORKBOARD_FILTERS),
      chips: [...kpiChips, ...types, ...statusChips],
    }
  }, [filters])

  useRegisterWorkspaceFilters(filterReg)

  const selectionPub = useMemo(
    () =>
      checked.size > 0
        ? {
            type: 'work' as const,
            ids: [...checked],
            label: `${checked.size} selected work item${checked.size === 1 ? '' : 's'}`,
            workspacePath: '/broker/workboard',
          }
        : null,
    [checked],
  )
  usePublishWorkspaceSelection(selectionPub)

  const onBulkAssign = (ownerId: string, ownerLabel: string) => {
    assignWorkItems([...checked], ownerId, ownerLabel)
    for (const item of checkedItems) {
      if (item.type === 'claim' && item.sourceRef.claimId && !item.sample && !ownerId.startsWith('owner-')) {
        void assignClaim.mutateAsync({
          claim_id: item.sourceRef.claimId,
          owner_member_id: ownerId,
        }).catch(() => undefined)
      }
    }
    setTick((t) => t + 1)
    void workQuery.refetch()
    setChecked(new Set())
    setAssignOpen(false)
    setToast(`Assigned ${checkedItems.length} item(s) to ${ownerLabel}`)
  }

  return (
    <Page>
      <PageHeader
        title="Workboard"
        description={
          <>
            Brokerage activity · South Africa · SAMPLE demo book with live deep links where available.
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-navy-800/15 bg-white p-0.5">
              <button
                type="button"
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold',
                  scope === 'mine' ? 'bg-brand-600 text-white' : 'text-navy-700',
                )}
                onClick={() => setScope('mine')}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> My book
              </button>
              <button
                type="button"
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold',
                  scope === 'team' ? 'bg-brand-600 text-white' : 'text-navy-700',
                )}
                onClick={() => setScope('team')}
              >
                <Users className="h-3.5 w-3.5" /> Team
              </button>
            </div>
          </div>
        }
      />

      <p className="mb-3 text-sm text-navy-600">
        Naledi Maseko · B-Covered Authorised Broker
        {scope === 'team' ? ' · viewing team book' : ' · viewing My book'}
        {(() => {
          const line = russWorkingOnLine()
          return line ? <span className="ml-2 text-brand-800">· Russ context: {line}</span> : null
        })()}
      </p>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {WORK_KPIS.map((k) => {
          const active = filters.kpi === k.id
          return (
            <button
              key={k.id}
              type="button"
              className={cn(
                'min-w-0 cursor-pointer rounded-2xl border px-3 py-2.5 text-left shadow-sm transition sm:py-2',
                active
                  ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-200'
                  : 'border-navy-800/10 bg-white hover:border-brand-300',
              )}
              onClick={() => selectKpi(k.id)}
            >
              <div className="truncate text-[10px] font-semibold tracking-wide text-navy-500 uppercase">{k.label}</div>
              <div className="text-xl font-semibold tabular-nums text-navy-900">{kpiCounts[k.id]}</div>
            </button>
          )
        })}
      </div>

      <div className="mb-4 inline-flex rounded-full border border-navy-800/15 bg-white p-0.5">
        <button
          type="button"
          className={cn(
            'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold',
            tab === 'work' ? 'bg-navy-900 text-white' : 'text-navy-700',
          )}
          onClick={() => setTab('work')}
        >
          Work
        </button>
        <button
          type="button"
          className={cn(
            'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold',
            tab === 'transactions' ? 'bg-navy-900 text-white' : 'text-navy-700',
          )}
          onClick={() => setTab('transactions')}
        >
          Transactions
        </button>
      </div>

      {toast ? (
        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {toast}
          <button type="button" className="ml-2 cursor-pointer underline" onClick={() => setToast(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      {auth.status === 'signing_in' || (auth.status === 'signed_out' && !workQuery.isError) || workQuery.isLoading ? (
        <div className="mb-3 text-sm text-navy-600">
          {auth.status === 'signing_in' || auth.status === 'signed_out' ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950">
              <p>
                {auth.status === 'signing_in'
                  ? 'Connecting database session…'
                  : 'No Supabase Auth session yet. The UI identity is set, but broker RPCs need a database login.'}
              </p>
              {me?.email && auth.status === 'signed_out' ? (
                <button
                  type="button"
                  className="mt-2 cursor-pointer font-semibold underline"
                  disabled={reconnectBusy}
                  onClick={() => {
                    setReconnectBusy(true)
                    setReconnectNote(null)
                    void supabaseAuth.connectDemo(me.email).finally(() => {
                      setReconnectBusy(false)
                      const a = supabaseAuth.get()
                      if (a.status !== 'signed_in') {
                        setReconnectNote(a.error ?? 'Demo database sign-in failed. Check VITE_DEMO_STAFF_PASSWORD and that this email exists in Supabase Auth.')
                      }
                    })
                  }}
                >
                  {reconnectBusy ? 'Reconnecting…' : `Connect database session as ${me.email}`}
                </button>
              ) : null}
              {(reconnectNote || auth.error) && (
                <p className="mt-2 text-xs text-amber-900">{reconnectNote ?? auth.error}</p>
              )}
            </div>
          ) : (
            <p>Loading live workboard…</p>
          )}
        </div>
      ) : workQuery.isError ? (
        <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          <p>
            {workQuery.error instanceof Error
              ? workQuery.error.message
              : 'Workboard could not load. Fix auth or RPC errors — SAMPLE fixtures are not substituted silently.'}
          </p>
          {me?.email ? (
            <button
              type="button"
              className="mt-2 cursor-pointer font-semibold underline"
              disabled={reconnectBusy}
              onClick={() => {
                setReconnectBusy(true)
                setReconnectNote(null)
                void supabaseAuth.connectDemo(me.email).finally(() => {
                  setReconnectBusy(false)
                  const a = supabaseAuth.get()
                  if (a.status === 'signed_in') void workQuery.refetch()
                  else setReconnectNote(a.error ?? 'Demo database sign-in failed. Check VITE_DEMO_STAFF_PASSWORD and that this email exists in Supabase Auth.')
                })
              }}
            >
              {reconnectBusy ? 'Reconnecting…' : `Reconnect database session as ${me.email}`}
            </button>
          ) : null}
          {(reconnectNote || auth.error) && (
            <p className="mt-2 text-xs">{reconnectNote ?? auth.error}</p>
          )}
        </div>
      ) : (
        <p className="mb-3 text-xs text-navy-500">
          {workQuery.data?.liveCount ?? 0} live row(s)
          {category === 'sample' ? ' (SAMPLE may also show extra demo fixtures)' : ' (Live — no demo renewals appended)'}.
        </p>
      )}

      {tab === 'work' ? (
        <div className="space-y-3">
          {checked.size > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-navy-800/10 bg-mist px-3 py-2 text-sm">
              <span className="font-semibold text-navy-800">{checked.size} selected</span>
              {canBulkAssign ? (
                <Button type="button" size="sm" onClick={() => setAssignOpen(true)}>
                  Assign broker…
                </Button>
              ) : (
                <span className="text-navy-600">Bulk assign only when selected rows share an open work type.</span>
              )}
              <button
                type="button"
                className="cursor-pointer text-xs font-semibold text-brand-700 underline"
                onClick={() => setChecked(new Set())}
              >
                Clear selection
              </button>
            </div>
          ) : null}

          <TrixWorkGrid
            items={items}
            scope={scope}
            ownerId={viewerOwnerId}
            filters={filters}
            onFiltersChange={setFilters}
            focusedId={focusedId}
            onFocus={(id) => {
              setFocusedId(id)
              const item = items.find((i) => i.id === id)
              setRussContextFromWorkItem(item ?? null)
            }}
            expandedRowId={expandedRowId}
            onToggleExpand={(id) => {
              setExpandedRowId(id)
              if (id) {
                const item = items.find((i) => i.id === id)
                setRussContextFromWorkItem(item ?? null)
              }
            }}
            checkedIds={checked}
            onToggleCheck={(id) => {
              setChecked((prev) => {
                const next = new Set(prev)
                if (next.has(id)) next.delete(id)
                else next.add(id)
                return next
              })
            }}
            onToggleCheckAll={(ids, select) => {
              setChecked((prev) => {
                const next = new Set(prev)
                for (const id of ids) {
                  if (select) next.add(id)
                  else next.delete(id)
                }
                return next
              })
            }}
            gridExpanded={gridExpanded}
            onGridExpandedChange={setGridExpanded}
            menuFor={menuFor}
            onActionMenu={setActionMenu}
            onStopClick={(item, _stage, index) => {
              setFocusedId(item.id)
              setRussContextFromWorkItem(item, index)
              setStageDrawer({ item, stageIndex: index })
            }}
            onTypeChipClick={(type: WorkType) => {
              setFilters({ ...filters, type, kpi: null })
            }}
            renderExpanded={(item) => (
              <WorkItemHub
                item={item}
                onPrimary={(it) => setStageDrawer({ item: it, stageIndex: it.currentStop })}
              />
            )}
          />
        </div>
      ) : (
        <TransactionsGrid
          rows={txnQuery.rows}
          commissionOnly={filters.kpi === 'commission_differences'}
          expandedId={txnExpanded}
          onExpand={setTxnExpanded}
          onOpenDifference={(row) => {
            if (row.workItemId) {
              setTab('work')
              setFocusedId(row.workItemId)
              setExpandedRowId(row.workItemId)
              setFilters({ ...EMPTY_WORKBOARD_FILTERS, kpi: 'commission_differences' })
            }
          }}
        />
      )}

      <div className="mt-4 space-y-2 text-xs text-navy-500">
        <p>
          Deep queues:{' '}
          <Link className="text-brand-700 underline" to="/broker/customers">
            Customer Area
          </Link>
          {' · '}
          <Link className="text-brand-700 underline" to="/broker/claims">
            Claims
          </Link>
          {' · '}
          <Link className="text-brand-700 underline" to="/broker/renewals">
            Renewals
          </Link>
          {' · '}
          <Link className="text-brand-700 underline" to="/broker/financials">
            Financials
          </Link>
        </p>
        <p className="font-semibold text-navy-700">Acceptance walkthroughs</p>
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          <li>
            <Link className="text-brand-700 underline" to="/demo/my?tab=claims">
              1. Confirm booking
            </Link>
          </li>
          <li>
            <Link
              className="text-brand-700 underline"
              to="/demo/my/business?view=fintastic&layout=cards"
            >
              2. Fleet + invoice
            </Link>
          </li>
          <li>
            <Link
              className="text-brand-700 underline"
              to="/broker/workboard?scope=team&tab=work&kpi=renewals_due"
            >
              3. Team renewals assign
            </Link>
          </li>
          <li>
            <Link
              className="text-brand-700 underline"
              to="/broker/workboard?tab=work&focus=sample-renewal-r1"
            >
              4. Renewal stop drawer
            </Link>
          </li>
          <li>
            <Link
              className="text-brand-700 underline"
              to="/broker/workboard?tab=transactions&commission=1"
            >
              5. Commission difference
            </Link>
          </li>
        </ul>
      </div>

      <RightSlideout
        open={Boolean(stageDrawer)}
        onClose={() => setStageDrawer(null)}
        title={stageDrawer?.item.stages[stageDrawer.stageIndex]?.label ?? 'Stage'}
        subtitle={
          stageDrawer
            ? `${stageDrawer.item.customerLabel} · ${stageDrawer.item.title}`
            : undefined
        }
        size="wide"
        demo={stageDrawer?.item.sample}
      >
        {stageDrawer ? (
          <WorkStageInspect item={stageDrawer.item} stageIndex={stageDrawer.stageIndex} />
        ) : null}
      </RightSlideout>

      <RightSlideout
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign broker"
        subtitle={`${checked.size} selected work item(s)`}
        size="default"
      >
        <div className="space-y-2">
          {[DEMO_OWNER_NALEDI, DEMO_OWNER_THABO, DEMO_OWNER_AYANDA].map((o) => (
            <Button
              key={o.id}
              type="button"
              variant="outline"
              className="w-full justify-start"
              onClick={() => onBulkAssign(o.id, o.label)}
            >
              {o.label}
            </Button>
          ))}
        </div>
      </RightSlideout>

      <ActionCard state={actionMenu} onClose={() => setActionMenu(null)} />
    </Page>
  )
}
