import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/broker/PageHeader'
import { Page } from '@/broker/shared/ui'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import { ActionCard } from '@/fintastic-ux'
import { Button } from '@/components/ui/button'
import type { ContextMenuItem, ContextMenuState } from '@/broker/shared/RowContextMenu'
import {
  EMPTY_TRIX_FILTERS,
  StopInspect,
  TrixWorkGrid,
  nextActionLabel,
  type TrixFilters,
  type TrixStageDef,
  type TrixWorkItem,
} from '@/trix'
import { usePublishWorkspaceSelection } from '@/broker/shell'
import { ADMIN_WORK_TYPE_DEFS, type AdminWorkItem } from './adminWorkTypes'
import { getAdminWork, historyForStop, relatedForStop } from './adminDemo'
import { useAdminMutation, useAdminWorkItems } from './adminApi'
import { adminWorkingOnLine, setAdminContextFromWorkItem, setAdminRussContext } from './adminRussContext'
import { useAdminScope } from './useAdminScope'
import { AdminGate } from './AdminGate'

const FILTER_KEY = 'bcovered_admin_trix_filters_v1'

function readFilters(): TrixFilters {
  try {
    const raw = sessionStorage.getItem(FILTER_KEY)
    if (!raw) return EMPTY_TRIX_FILTERS
    return { ...EMPTY_TRIX_FILTERS, ...(JSON.parse(raw) as Partial<TrixFilters>) }
  } catch {
    return EMPTY_TRIX_FILTERS
  }
}

export default function AdminWorkboardPage() {
  const { scopeRoot, canAccess, isPlatform, actorLabel, isLoading } = useAdminScope()
  const [params, setParams] = useSearchParams()
  const [includeDescendants, setIncludeDescendants] = useState(true)
  const [branchFilter, setBranchFilter] = useState<'all' | 'Benoni' | 'Sandton'>('all')
  const [filters, setFilters] = useState<TrixFilters>(() => readFilters())
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [gridExpanded, setGridExpanded] = useState(true)
  const [actionMenu, setActionMenu] = useState<ContextMenuState>(null)
  const [stageDrawer, setStageDrawer] = useState<{ item: AdminWorkItem; stageIndex: number } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [addRelatedOpen, setAddRelatedOpen] = useState(false)
  const workQuery = useAdminWorkItems(includeDescendants, canAccess && scopeRoot !== 'none')
  const mutations = useAdminMutation()

  const items = useMemo(() => {
    let rows = workQuery.data?.items ?? []
    if (scopeRoot === 'benoni') rows = rows.filter((r) => !r.branch || r.branch === 'Benoni')
    if (branchFilter !== 'all') rows = rows.filter((r) => r.branch === branchFilter)
    return rows
  }, [workQuery.data?.items, scopeRoot, branchFilter])

  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters))
    } catch {
      /* ignore */
    }
  }, [filters])

  // URL → state only. Never write focus back from an effect (that looped setParams).
  useEffect(() => {
    const focus = params.get('focus')
    if (focus && items.some((i) => i.id === focus)) {
      setFocusedId((prev) => (prev === focus ? prev : focus))
      setExpandedRowId((prev) => (prev === focus ? prev : focus))
      return
    }
    setFocusedId((prev) => {
      if (prev && items.some((i) => i.id === prev)) return prev
      return items[0]?.id ?? null
    })
  }, [params, items])

  const focusRow = useCallback(
    (id: string) => {
      setFocusedId(id)
      if (params.get('focus') === id) return
      const next = new URLSearchParams(params)
      next.set('focus', id)
      setParams(next, { replace: true })
    },
    [params, setParams],
  )

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(t)
  }, [toast])

  /** Changing branch clears ineligible selections. */
  useEffect(() => {
    setChecked((prev) => {
      const next = new Set<string>()
      for (const id of prev) {
        if (items.some((i) => i.id === id)) next.add(id)
      }
      return next
    })
  }, [items])

  const focused = useMemo(
    () => items.find((i) => i.id === focusedId) ?? null,
    [items, focusedId],
  )

  const checkedIdsKey = useMemo(() => [...checked].sort().join(','), [checked])

  useEffect(() => {
    setAdminRussContext({
      scopeRoot,
      includeDescendants,
      branchFilter: branchFilter === 'all' ? null : branchFilter,
      selectedIds: [...checked],
    })
    setAdminContextFromWorkItem(focused, stageDrawer?.stageIndex ?? focused?.currentStop ?? null)
  }, [scopeRoot, includeDescendants, branchFilter, checked, focused, stageDrawer?.stageIndex])

  const workspaceSelection = useMemo(() => {
    if (!focused && checked.size === 0) return null
    return {
      type: 'work' as const,
      ids: checked.size ? [...checked] : focused ? [focused.id] : [],
      label: focused
        ? `Admin · ${focused.customerLabel}`
        : `Admin · ${checked.size} selected`,
      workspacePath: focused ? `/broker/admin?focus=${encodeURIComponent(focused.id)}` : '/broker/admin',
    }
  }, [focused, checked, checkedIdsKey])

  usePublishWorkspaceSelection(workspaceSelection)

  if (isLoading || workQuery.isLoading) {
    return (
      <Page>
        <PageHeader title="Admin Workboard" description="Loading authority…" line={null} />
      </Page>
    )
  }

  if (!canAccess) {
    return (
      <Page>
        <AdminGate />
      </Page>
    )
  }

  const checkedItems = items.filter((i) => checked.has(i.id))
  const dataSource = workQuery.data?.source ?? 'demo'

  const runPrimary = async (item: AdminWorkItem) => {
    if (item.type === 'admin_delegation' && item.currentStop === 1) {
      const res = await mutations.grant.mutateAsync({ workId: item.id, actor: actorLabel })
      setToast(res.message)
      if (res.item) setStageDrawer((d) => (d?.item.id === item.id ? { item: res.item!, stageIndex: res.item!.currentStop } : d))
      return
    }
    if (item.type === 'membership_suspension' && item.currentStop >= 1) {
      const res = await mutations.suspend.mutateAsync({
        workId: item.id,
        reason: String(item.facts?.reason ?? 'Pending FAIS attestation'),
      })
      setToast(res.message)
      return
    }
    if (item.type === 'client_transfer' && item.currentStop >= 2) {
      const res = await mutations.transfer.mutateAsync({
        workId: item.id,
        effectiveDate: String(item.facts?.effectiveDate ?? '2026-12-01'),
      })
      setToast(res.message)
      return
    }
    const res = await mutations.advance.mutateAsync({ workId: item.id, actor: actorLabel })
    setToast(res.message)
  }

  const menuFor = (row: TrixWorkItem): ContextMenuItem[] => {
    const item = row as AdminWorkItem
    const inSelection = checked.has(item.id) && checked.size > 1
    return [
      {
        id: 'primary',
        label: nextActionLabel(item, ADMIN_WORK_TYPE_DEFS),
        onSelect: () => runPrimary(item),
      },
      {
        id: 'open-stop',
        label: 'Inspect current stop',
        onSelect: () => setStageDrawer({ item, stageIndex: item.currentStop }),
      },
      {
        id: 'add-related',
        label: 'Add related…',
        onSelect: () => {
          setStageDrawer({ item, stageIndex: item.currentStop })
          setAddRelatedOpen(true)
        },
      },
      { type: 'separator', id: 'sep' },
      {
        id: 'bulk-hint',
        label: inSelection
          ? `Selection actions (${checked.size} named)`
          : 'Row actions (this item only)',
        disabled: true,
        onSelect: () => {},
      },
      {
        id: 'records',
        label: 'Open in Records',
        onSelect: () => {
          window.location.href = `/broker/admin/records?q=${encodeURIComponent(item.customerLabel)}`
        },
      },
      {
        id: 'activity',
        label: 'View Activity',
        onSelect: () => {
          window.location.href = `/broker/admin/activity?work=${encodeURIComponent(item.id)}`
        },
      },
    ]
  }

  const onBulkAssignTeam = async () => {
    const eligible = checkedItems.filter((i) => i.type === 'broker_onboarding' && i.currentStop === 2 && !i.outcome)
    if (eligible.length === 0) {
      setToast('No eligible broker-onboarding items at Assign team.')
      return
    }
    const res = await mutations.bulkAssignTeam.mutateAsync({
      ids: eligible.map((e) => e.id),
      teamLabel: 'East Rand Team',
      actor: actorLabel,
    })
    setChecked(new Set())
    setToast(res.message)
  }

  const onBulkAction = async (action: string, payload?: Record<string, unknown>) => {
    if (checkedItems.length === 0) {
      setToast('Select work items first.')
      return
    }
    const labels = checkedItems.map((i) => i.customerLabel).join(', ')
    const res = await mutations.bulkWork.mutateAsync({
      ids: checkedItems.map((i) => i.id),
      action,
      payload,
    })
    setChecked(new Set())
    setToast(`${res.message} · ${labels}`)
  }

  return (
    <Page>
      <PageHeader
        title="Workboard"
        line={null}
        description={
          <>
            Admin Trix — compact work matrix. Scope:{' '}
            <strong>{isPlatform ? 'Platform (B-Covered)' : 'Benoni + descendants'}</strong>
            {' · '}
            data <strong>{dataSource}</strong>
            {adminWorkingOnLine() ? <> · Ava: {adminWorkingOnLine()}</> : null}.{' '}
            <Link className="font-semibold text-brand-700 underline" to="/broker/admin/records">
              Records
            </Link>
            {' · '}
            <Link className="font-semibold text-brand-700 underline" to="/broker/admin/activity">
              Activity
            </Link>
          </>
        }
        actions={
          <>
            <label className="flex items-center gap-2 text-xs font-semibold text-navy-700">
              Branch
              <select
                className="field py-1.5 text-sm font-normal"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value as typeof branchFilter)}
              >
                <option value="all">{isPlatform ? 'All authorised' : 'Benoni scope'}</option>
                {(isPlatform ? (['Benoni', 'Sandton'] as const) : (['Benoni'] as const)).map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-navy-700">
              <input
                type="checkbox"
                checked={includeDescendants}
                onChange={(e) => setIncludeDescendants(e.target.checked)}
              />
              Include descendants
            </label>
            <Button type="button" size="sm" onClick={() => { window.location.href = '/broker/admin/records' }}>
              <Plus className="h-3.5 w-3.5" /> Create
            </Button>
          </>
        }
      />

      {toast ? (
        <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-navy-800" role="status">
          {toast}
        </div>
      ) : null}

      {checked.size > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-navy-800/10 bg-white px-3 py-2 text-sm">
          <span className="font-semibold text-navy-900">
            {checked.size} selected
            {checkedItems.length ? ` · ${checkedItems.map((i) => i.customerLabel).slice(0, 3).join(', ')}${checkedItems.length > 3 ? '…' : ''}` : ''}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={onBulkAssignTeam}>
            Assign team…
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => onBulkAction('advance')}>
            Bulk advance
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => onBulkAction('grant')}>
            Bulk grant
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onBulkAction('suspend_membership', { reason: 'Bulk suspension from Workboard' })}
          >
            Bulk suspend
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              onBulkAction('assign_owner', { owner_label: actorLabel })
            }
          >
            Assign owner…
          </Button>
          <button
            type="button"
            className="cursor-pointer text-xs font-semibold text-navy-600 underline"
            onClick={() => setChecked(new Set())}
          >
            Clear selection
          </button>
        </div>
      ) : null}

      <TrixWorkGrid
        items={items}
        typeDefs={ADMIN_WORK_TYPE_DEFS}
        density="compact"
        columnMode="admin"
        scope="all"
        filters={filters}
        onFiltersChange={setFilters}
        focusedId={focusedId}
        onFocus={focusRow}
        expandedRowId={expandedRowId}
        onToggleExpand={(id) => setExpandedRowId(id)}
        checkedIds={checked}
        onToggleCheck={(id) =>
          setChecked((prev) => {
            const next = new Set(prev)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
          })
        }
        onToggleCheckAll={(ids, select) =>
          setChecked((prev) => {
            const next = new Set(prev)
            for (const id of ids) {
              if (select) next.add(id)
              else next.delete(id)
            }
            return next
          })
        }
        gridExpanded={gridExpanded}
        onGridExpandedChange={setGridExpanded}
        menuFor={menuFor}
        onActionMenu={setActionMenu}
        onStopClick={(item, _stage: TrixStageDef, index) => {
          focusRow(item.id)
          setStageDrawer({ item: item as AdminWorkItem, stageIndex: index })
        }}
        onTypeChipClick={(type) => setFilters((f) => ({ ...f, type, kpi: null }))}
        gridLabel="Administration · work matrix"
        searchPlaceholder="Search work item…"
        emptyNoDataLabel="No admin work in this scope yet"
        renderExpanded={(item) => {
          const row = item as AdminWorkItem
          const primary = nextActionLabel(row, ADMIN_WORK_TYPE_DEFS)
          return (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-navy-900">
                  {row.customerLabel} · {ADMIN_WORK_TYPE_DEFS[row.type]?.label}
                </p>
                <p className="text-sm text-navy-700">{row.title}</p>
                <p className="mt-1 text-xs text-navy-500">
                  {row.branch ?? 'No branch'} · stop {row.stages[row.currentStop]?.label}
                  {row.parentWorkId ? ` · child of ${row.parentWorkId}` : ''}
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => runPrimary(row)}>
                {primary}
              </Button>
            </div>
          )
        }}
      />

      <ActionCard state={actionMenu} onClose={() => setActionMenu(null)} />

      <RightSlideout
        open={Boolean(stageDrawer)}
        onClose={() => {
          setStageDrawer(null)
          setAddRelatedOpen(false)
        }}
        size="wide"
        title={
          stageDrawer
            ? `${stageDrawer.item.customerLabel} · ${stageDrawer.item.stages[stageDrawer.stageIndex]?.label}`
            : 'Stop'
        }
      >
        {stageDrawer ? (
          <StopInspect
            item={stageDrawer.item}
            stageIndex={stageDrawer.stageIndex}
            typeDef={ADMIN_WORK_TYPE_DEFS[stageDrawer.item.type]}
            related={relatedForStop(stageDrawer.item, stageDrawer.stageIndex)}
            history={historyForStop(stageDrawer.item, stageDrawer.stageIndex)}
            mobileVerticalStops={typeof window !== 'undefined' && window.innerWidth < 768}
            onPrimaryAction={async () => {
              await runPrimary(stageDrawer.item)
              const refreshed =
                (workQuery.data?.items ?? []).find((i) => i.id === stageDrawer.item.id) ??
                getAdminWork(stageDrawer.item.id)
              if (refreshed) setStageDrawer({ item: refreshed, stageIndex: refreshed.currentStop })
            }}
            onAddRelated={() => setAddRelatedOpen(true)}
          />
        ) : null}
        {addRelatedOpen ? (
          <div className="mt-4 rounded-xl border border-navy-800/10 bg-mist p-3 text-sm">
            <p className="font-semibold text-navy-900">Add related</p>
            <p className="mt-1 text-navy-600">
              Create new or link existing — scope, parent and stop are prefilled from{' '}
              {stageDrawer?.item.customerLabel ?? focused?.customerLabel}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setToast('SAMPLE: evidence request created (demo handler).')
                  setAddRelatedOpen(false)
                }}
              >
                Create evidence request
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setAddRelatedOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </RightSlideout>

    </Page>
  )
}
