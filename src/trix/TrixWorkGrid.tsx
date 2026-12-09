import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { zar } from '@/lib/money'
import { RowActionsButton, type ContextMenuItem, type ContextMenuState } from '@/broker/shared/RowContextMenu'
import { RouteStops } from './RouteStops'
import {
  EMPTY_TRIX_FILTERS,
  TRIX_DENSITY,
  currentStageLabel,
  filterTrixItems,
  nextActionLabel,
  type TrixDensity,
  type TrixFilters,
  type TrixStageDef,
  type TrixTypeDef,
  type TrixWorkItem,
} from './types'

type SortKey = 'customerLabel' | 'type' | 'dueAt' | 'amount' | 'ownerLabel' | 'branch' | 'nextAction'
type SortDir = 'asc' | 'desc'
type ColumnMode = 'broker' | 'admin'

function amountDisplay(item: TrixWorkItem): string {
  if (item.amount == null) return '—'
  return zar(item.amount)
}

/** Shared Fintastic Trix working grid — register typeDefs per board; density compact ≈ 12 rows. */
export function TrixWorkGrid({
  items,
  typeDefs,
  density = 'standard',
  columnMode = 'broker',
  scope = 'all',
  ownerId,
  filters,
  onFiltersChange,
  focusedId,
  onFocus,
  expandedRowId,
  onToggleExpand,
  checkedIds,
  onToggleCheck,
  onToggleCheckAll,
  gridExpanded,
  onGridExpandedChange,
  menuFor,
  onActionMenu,
  onStopClick,
  onTypeChipClick,
  renderExpanded,
  emptyNoDataLabel = 'No work in this book yet',
  gridLabel = 'Work grid',
  searchPlaceholder = 'Search…',
  className,
  toolbarExtra,
}: {
  items: TrixWorkItem[]
  typeDefs: Record<string, TrixTypeDef>
  density?: TrixDensity
  columnMode?: ColumnMode
  scope?: 'mine' | 'team' | 'all'
  ownerId?: string | null
  filters: TrixFilters
  onFiltersChange: (next: TrixFilters) => void
  focusedId: string | null
  onFocus: (id: string) => void
  expandedRowId: string | null
  onToggleExpand: (id: string | null) => void
  checkedIds: Set<string>
  onToggleCheck: (id: string) => void
  onToggleCheckAll?: (ids: string[], select: boolean) => void
  gridExpanded: boolean
  onGridExpandedChange: (expanded: boolean) => void
  menuFor: (row: TrixWorkItem) => ContextMenuItem[]
  onActionMenu: (state: ContextMenuState) => void
  onStopClick: (item: TrixWorkItem, stage: TrixStageDef, index: number) => void
  onTypeChipClick: (type: string) => void
  renderExpanded?: (item: TrixWorkItem) => ReactNode
  emptyNoDataLabel?: string
  gridLabel?: string
  searchPlaceholder?: string
  className?: string
  toolbarExtra?: ReactNode
}) {
  const dens = TRIX_DENSITY[density]
  const [sortKey, setSortKey] = useState<SortKey>(columnMode === 'admin' ? 'customerLabel' : 'dueAt')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const bodyRef = useRef<HTMLDivElement>(null)
  const scrollPos = useRef(0)

  const filtered = useMemo(
    () => filterTrixItems(items, filters, { scope, ownerId }),
    [items, filters, scope, ownerId],
  )

  const sorted = useMemo(() => {
    const list = [...filtered]
    list.sort((a, b) => {
      const av =
        sortKey === 'nextAction'
          ? nextActionLabel(a, typeDefs)
          : sortKey === 'branch'
            ? (a.branch ?? '')
            : (a[sortKey] ?? '')
      const bv =
        sortKey === 'nextAction'
          ? nextActionLabel(b, typeDefs)
          : sortKey === 'branch'
            ? (b.branch ?? '')
            : (b[sortKey] ?? '')
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv))
      return sortDir === 'asc' ? cmp : -cmp
    })
    return list
  }, [filtered, sortKey, sortDir, typeDefs])

  const owners = useMemo(() => {
    const map = new Map<string, string>()
    for (const i of items) map.set(i.ownerId, i.ownerLabel)
    return [...map.entries()]
  }, [items])

  const branches = useMemo(() => {
    const set = new Set<string>()
    for (const i of items) if (i.branch) set.add(i.branch)
    return [...set].sort()
  }, [items])

  const typeKeys = useMemo(() => Object.keys(typeDefs), [typeDefs])

  const naturalCount = sorted.length
  const bodyHeight =
    naturalCount === 0
      ? dens.rowPx * 2
      : naturalCount <= 2
        ? naturalCount * dens.rowPx
        : gridExpanded
          ? undefined
          : Math.min(dens.maxVisible, Math.max(dens.minVisible, Math.min(dens.defaultVisible, naturalCount))) *
            dens.rowPx

  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    if (gridExpanded) el.scrollTop = scrollPos.current
    else scrollPos.current = el.scrollTop
  }, [gridExpanded])

  const activeChips: { id: string; label: string; clear: () => void }[] = []
  if (filters.search.trim()) {
    activeChips.push({
      id: 'search',
      label: `Search: ${filters.search.trim()}`,
      clear: () => onFiltersChange({ ...filters, search: '' }),
    })
  }
  if (filters.type !== 'all') {
    activeChips.push({
      id: 'type',
      label: typeDefs[filters.type]?.label ?? filters.type,
      clear: () => onFiltersChange({ ...filters, type: 'all' }),
    })
  }
  if (filters.owner !== 'all') {
    const label = owners.find(([id]) => id === filters.owner)?.[1] ?? filters.owner
    activeChips.push({
      id: 'owner',
      label: `Owner: ${label}`,
      clear: () => onFiltersChange({ ...filters, owner: 'all' }),
    })
  }
  if (filters.status !== 'all') {
    activeChips.push({
      id: 'status',
      label: `Status: ${filters.status}`,
      clear: () => onFiltersChange({ ...filters, status: 'all' }),
    })
  }
  if (filters.branch !== 'all') {
    activeChips.push({
      id: 'branch',
      label: `Branch: ${filters.branch}`,
      clear: () => onFiltersChange({ ...filters, branch: 'all' }),
    })
  }
  if (filters.dueFrom || filters.dueTo) {
    activeChips.push({
      id: 'due',
      label: `Due ${filters.dueFrom || '…'} → ${filters.dueTo || '…'}`,
      clear: () => onFiltersChange({ ...filters, dueFrom: '', dueTo: '' }),
    })
  }

  const hasFilters = activeChips.length > 0
  const allFilteredChecked = sorted.length > 0 && sorted.every((r) => checkedIds.has(r.id))
  const someFilteredChecked = sorted.some((r) => checkedIds.has(r.id))
  const showStageLabels = filters.type !== 'all'
  const colSpan = columnMode === 'admin' ? 8 : 9

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const onRowKey = (e: KeyboardEvent, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onFocus(id)
      onToggleExpand(expandedRowId === id ? null : id)
    }
  }

  const SortBtn = ({ col, label, align = 'left' }: { col: SortKey; label: string; align?: 'left' | 'right' }) => (
    <button
      type="button"
      className={cn(
        'inline-flex cursor-pointer items-center gap-0.5 font-bold tracking-wide uppercase hover:text-navy-800',
        align === 'right' && 'w-full justify-end',
        sortKey === col && 'text-navy-900',
      )}
      onClick={() => toggleSort(col)}
    >
      {label}
      {sortKey === col ? (sortDir === 'asc' ? ' ↑' : ' ↓') : null}
    </button>
  )

  return (
    <section className={cn('rounded-2xl border border-navy-800/10 bg-white shadow-sm', className)}>
      <div className="sticky top-0 z-10 space-y-2 border-b border-navy-800/10 bg-white px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">{gridLabel}</p>
          <span className="text-xs text-navy-600">
            {sorted.length} of {items.length} items
          </span>
          {toolbarExtra}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" type="button" onClick={() => onGridExpandedChange(!gridExpanded)}>
              {gridExpanded ? (
                <>
                  <ChevronUp /> <span className="sm:hidden">Collapse</span>
                  <span className="hidden sm:inline">Collapse grid</span>
                </>
              ) : (
                <>
                  <ChevronDown /> <span className="sm:hidden">Expand</span>
                  <span className="hidden sm:inline">Expand grid</span>
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <label className="relative min-w-0 flex-[1_1_100%] sm:min-w-[160px] sm:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <input
              className="field w-full py-1.5 pl-7 text-sm"
              placeholder={searchPlaceholder}
              value={filters.search}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              aria-label="Search work"
            />
          </label>
          <label className="min-w-0 flex-[1_1_calc(50%-0.25rem)] text-[10px] font-semibold tracking-wide text-navy-500 uppercase sm:flex-none">
            Type
            <select
              className="field mt-0.5 block w-full py-1.5 text-sm font-normal normal-case"
              value={filters.type}
              onChange={(e) => onFiltersChange({ ...filters, type: e.target.value, kpi: null })}
            >
              <option value="all">All types</option>
              {typeKeys.map((t) => (
                <option key={t} value={t}>
                  {typeDefs[t].label}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 flex-[1_1_calc(50%-0.25rem)] text-[10px] font-semibold tracking-wide text-navy-500 uppercase sm:flex-none">
            Owner
            <select
              className="field mt-0.5 block w-full py-1.5 text-sm font-normal normal-case"
              value={filters.owner}
              onChange={(e) => onFiltersChange({ ...filters, owner: e.target.value })}
            >
              <option value="all">All owners</option>
              {owners.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 flex-[1_1_calc(50%-0.25rem)] text-[10px] font-semibold tracking-wide text-navy-500 uppercase sm:flex-none">
            Status
            <select
              className="field mt-0.5 block w-full py-1.5 text-sm font-normal normal-case"
              value={filters.status}
              onChange={(e) =>
                onFiltersChange({ ...filters, status: e.target.value as TrixFilters['status'] })
              }
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="blocked">Blocked</option>
              <option value="done">Done</option>
            </select>
          </label>
          <label className="min-w-0 flex-[1_1_calc(50%-0.25rem)] text-[10px] font-semibold tracking-wide text-navy-500 uppercase sm:flex-none">
            Branch
            <select
              className="field mt-0.5 block w-full py-1.5 text-sm font-normal normal-case"
              value={filters.branch}
              onChange={(e) => onFiltersChange({ ...filters, branch: e.target.value })}
            >
              <option value="all">All branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        </div>

        {hasFilters ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((c) => (
              <button
                key={c.id}
                type="button"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-mist px-2 py-0.5 text-[11px] font-semibold text-navy-700"
                onClick={c.clear}
              >
                {c.label} <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              className="cursor-pointer text-[11px] font-semibold text-brand-700 underline"
              onClick={() => onFiltersChange(EMPTY_TRIX_FILTERS)}
            >
              Clear filters
            </button>
          </div>
        ) : null}

        {showStageLabels && typeDefs[filters.type] ? (
          <p className="text-[11px] text-navy-600">
            Stage labels for {typeDefs[filters.type].label}:{' '}
            {typeDefs[filters.type].stages.map((s) => s.label).join(' → ')}
          </p>
        ) : null}
      </div>

      <div
        ref={bodyRef}
        className={cn('overflow-auto', gridExpanded && 'max-h-[min(70vh,40rem)]')}
        style={!gridExpanded && bodyHeight != null ? { maxHeight: bodyHeight + dens.headerPx } : undefined}
        onScroll={(e) => {
          scrollPos.current = e.currentTarget.scrollTop
        }}
      >
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="sticky top-0 z-[1] bg-mist text-[10px] font-bold tracking-wide text-navy-500 uppercase">
            <tr>
              <th className="w-10 px-3 py-2">
                <input
                  type="checkbox"
                  aria-label={
                    hasFilters
                      ? `Select all ${sorted.length} filtered items`
                      : `Select all ${items.length} items`
                  }
                  checked={allFilteredChecked}
                  ref={(el) => {
                    if (el) el.indeterminate = !allFilteredChecked && someFilteredChecked
                  }}
                  onChange={() => {
                    if (!onToggleCheckAll) return
                    onToggleCheckAll(
                      sorted.map((r) => r.id),
                      !allFilteredChecked,
                    )
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              </th>
              <th className="px-3 py-2">
                <SortBtn col="customerLabel" label={columnMode === 'admin' ? 'Work item' : 'Customer'} />
              </th>
              {columnMode === 'admin' ? (
                <th className="px-3 py-2">
                  <SortBtn col="branch" label="Branch" />
                </th>
              ) : null}
              <th className="px-3 py-2">
                <SortBtn col="type" label="Type" />
              </th>
              <th className="min-w-[200px] px-3 py-2">
                {columnMode === 'admin' ? 'Case journey' : 'Route'}
              </th>
              {columnMode === 'broker' ? (
                <>
                  <th className="px-3 py-2">Current stop</th>
                  <th className="px-3 py-2 text-right">
                    <SortBtn col="amount" label="Amount" align="right" />
                  </th>
                </>
              ) : null}
              <th className="px-3 py-2">
                <SortBtn col="ownerLabel" label="Owner" />
              </th>
              {columnMode === 'admin' ? (
                <th className="px-3 py-2">
                  <SortBtn col="nextAction" label="Next action" />
                </th>
              ) : (
                <th className="px-3 py-2">
                  <SortBtn col="dueAt" label="Due" />
                </th>
              )}
              <th className="w-12 px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="px-3 py-8 text-center text-sm text-navy-600">
                  {emptyNoDataLabel}
                </td>
              </tr>
            ) : sorted.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="px-3 py-8 text-center text-sm text-navy-600">
                  <p>No work matches these filters.</p>
                  <button
                    type="button"
                    className="mt-2 cursor-pointer text-sm font-semibold text-brand-700 underline"
                    onClick={() => onFiltersChange(EMPTY_TRIX_FILTERS)}
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            ) : (
              sorted.map((row) => {
                const focusedRow = row.id === focusedId
                const expanded = row.id === expandedRowId
                const def = typeDefs[row.type]
                return (
                  <Fragment key={row.id}>
                    <tr
                      tabIndex={0}
                      role="row"
                      aria-selected={focusedRow}
                      aria-expanded={expanded}
                      className={cn(
                        'cursor-pointer border-t border-navy-800/5 outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-inset',
                        focusedRow && 'bg-brand-50/70',
                        !focusedRow && 'hover:bg-mist/80',
                      )}
                      style={{ height: dens.rowPx }}
                      onClick={() => {
                        onFocus(row.id)
                        onToggleExpand(expanded ? null : row.id)
                      }}
                      onKeyDown={(e) => onRowKey(e, row.id)}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        onFocus(row.id)
                        onActionMenu({ x: e.clientX, y: e.clientY, items: menuFor(row) })
                      }}
                    >
                      <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checkedIds.has(row.id)}
                          onChange={() => onToggleCheck(row.id)}
                          aria-label={`Select ${row.customerLabel}`}
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="truncate font-semibold text-navy-900">{row.customerLabel}</div>
                        <div className="truncate text-[11px] text-navy-500">
                          {row.title}
                          {row.sample ? ' · SAMPLE' : ''}
                        </div>
                      </td>
                      {columnMode === 'admin' ? (
                        <td className="px-3 py-1.5 text-navy-700">{row.branch ?? '—'}</td>
                      ) : null}
                      <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={cn(
                            'cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                            def?.chipClass ?? 'bg-mist text-navy-800',
                          )}
                          onClick={() => onTypeChipClick(row.type)}
                        >
                          {def?.label ?? row.type}
                        </button>
                      </td>
                      <td className="px-3 py-1.5">
                        <RouteStops
                          item={row}
                          showLabels={showStageLabels}
                          onStopClick={(stage, index) => onStopClick(row, stage, index)}
                        />
                      </td>
                      {columnMode === 'broker' ? (
                        <>
                          <td className="px-3 py-1.5 text-navy-700">{currentStageLabel(row)}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums text-navy-800">
                            {amountDisplay(row)}
                          </td>
                        </>
                      ) : null}
                      <td className="px-3 py-1.5 text-navy-700">{row.ownerLabel}</td>
                      {columnMode === 'admin' ? (
                        <td className="px-3 py-1.5 font-medium text-navy-900">
                          {nextActionLabel(row, typeDefs)}
                        </td>
                      ) : (
                        <td className="px-3 py-1.5 tabular-nums text-navy-700">{row.dueAt ?? '—'}</td>
                      )}
                      <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
                        <RowActionsButton items={menuFor(row)} onOpen={onActionMenu} />
                      </td>
                    </tr>
                    {expanded && renderExpanded ? (
                      <tr className="border-t border-brand-100 bg-brand-50/40">
                        <td colSpan={colSpan} className="px-3 py-3">
                          <div className="max-h-56 overflow-auto">{renderExpanded(row)}</div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
