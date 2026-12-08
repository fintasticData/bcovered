import type { ReactNode } from 'react'
import { TrixWorkGrid as SharedTrixWorkGrid } from '@/trix'
import type { ContextMenuItem, ContextMenuState } from '@/broker/shared/RowContextMenu'
import {
  EMPTY_WORKBOARD_FILTERS,
  WORK_TYPE_DEFS,
  type WorkItem,
  type WorkStageDef,
  type WorkType,
  type WorkboardFilters,
} from './workTypes'

/** Broker Workboard wrapper around the shared Trix kit (standard density, broker columns). */
export function TrixWorkGrid({
  items,
  scope,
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
  className,
  toolbarExtra,
}: {
  items: WorkItem[]
  scope: 'mine' | 'team'
  ownerId?: string | null
  filters: WorkboardFilters
  onFiltersChange: (next: WorkboardFilters) => void
  focusedId: string | null
  onFocus: (id: string) => void
  expandedRowId: string | null
  onToggleExpand: (id: string | null) => void
  checkedIds: Set<string>
  onToggleCheck: (id: string) => void
  onToggleCheckAll?: (ids: string[], select: boolean) => void
  gridExpanded: boolean
  onGridExpandedChange: (expanded: boolean) => void
  menuFor: (row: WorkItem) => ContextMenuItem[]
  onActionMenu: (state: ContextMenuState) => void
  onStopClick: (item: WorkItem, stage: WorkStageDef, index: number) => void
  onTypeChipClick: (type: WorkType) => void
  renderExpanded?: (item: WorkItem) => ReactNode
  emptyNoDataLabel?: string
  className?: string
  toolbarExtra?: ReactNode
}) {
  return (
    <SharedTrixWorkGrid
      items={items}
      typeDefs={WORK_TYPE_DEFS}
      density="standard"
      columnMode="broker"
      scope={scope}
      ownerId={ownerId}
      filters={filters}
      onFiltersChange={(next) => onFiltersChange({ ...EMPTY_WORKBOARD_FILTERS, ...next } as WorkboardFilters)}
      focusedId={focusedId}
      onFocus={onFocus}
      expandedRowId={expandedRowId}
      onToggleExpand={onToggleExpand}
      checkedIds={checkedIds}
      onToggleCheck={onToggleCheck}
      onToggleCheckAll={onToggleCheckAll}
      gridExpanded={gridExpanded}
      onGridExpandedChange={onGridExpandedChange}
      menuFor={(row) => menuFor(row as WorkItem)}
      onActionMenu={onActionMenu}
      onStopClick={(item, stage, index) => onStopClick(item as WorkItem, stage, index)}
      onTypeChipClick={(type) => onTypeChipClick(type as WorkType)}
      renderExpanded={renderExpanded ? (item) => renderExpanded(item as WorkItem) : undefined}
      emptyNoDataLabel={emptyNoDataLabel}
      gridLabel="My book · work grid"
      searchPlaceholder="Search client…"
      className={className}
      toolbarExtra={toolbarExtra}
    />
  )
}
