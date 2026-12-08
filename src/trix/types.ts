/** Shared Trix (Fintastic Matrix Solution) contracts — board-agnostic. */

export type StopVisual = 'done' | 'current' | 'upcoming' | 'blocked'

export type TrixStageDef = {
  id: string
  label: string
}

export type TrixTypeDef = {
  type: string
  label: string
  chipClass: string
  stages: TrixStageDef[]
  outcomes: Array<string | null>
  defaultActions: string[]
}

export type TrixSourceRef = Record<string, string | string[] | undefined>

/** One work instance on a Trix matrix row. */
export type TrixWorkItem = {
  id: string
  type: string
  title: string
  /** Subject shown in the work-item column (person, org, team, …). */
  customerLabel: string
  customerCategory?: 'individual' | 'business' | 'org' | 'team' | 'user'
  ownerId: string
  ownerLabel: string
  branch?: string
  dueAt?: string | null
  amount?: number | null
  amountMeaning?: string
  stages: TrixStageDef[]
  currentStop: number
  blockedStops?: string[]
  outcome?: string | null
  sample?: boolean
  sourceRef: TrixSourceRef
  facts?: Record<string, string | number | null | undefined>
  bookScope?: 'mine' | 'team'
  /** Label for the next permitted action (Admin / compact columns). */
  nextAction?: string
  parentWorkId?: string
}

export type TrixFilters = {
  search: string
  type: 'all' | string
  owner: 'all' | string
  status: 'all' | 'open' | 'blocked' | 'done'
  branch: 'all' | string
  dueFrom: string
  dueTo: string
  kpi: string | null
}

export const EMPTY_TRIX_FILTERS: TrixFilters = {
  search: '',
  type: 'all',
  owner: 'all',
  status: 'all',
  branch: 'all',
  dueFrom: '',
  dueTo: '',
  kpi: null,
}

export type TrixDensity = 'standard' | 'compact'

export const TRIX_DENSITY: Record<
  TrixDensity,
  { rowPx: number; headerPx: number; defaultVisible: number; minVisible: number; maxVisible: number }
> = {
  standard: { rowPx: 48, headerPx: 36, defaultVisible: 6, minVisible: 5, maxVisible: 8 },
  compact: { rowPx: 40, headerPx: 32, defaultVisible: 12, minVisible: 10, maxVisible: 14 },
}

export function stopVisualFor(item: TrixWorkItem, stageIndex: number): StopVisual {
  const stage = item.stages[stageIndex]
  if (stage && item.blockedStops?.includes(stage.id)) return 'blocked'
  if (stageIndex < item.currentStop) return 'done'
  if (stageIndex === item.currentStop) return 'current'
  return 'upcoming'
}

export function currentStageLabel(item: TrixWorkItem): string {
  return item.stages[item.currentStop]?.label ?? '—'
}

export function isTrixOpen(item: TrixWorkItem): boolean {
  return !item.outcome
}

export function nextActionLabel(item: TrixWorkItem, typeDefs: Record<string, TrixTypeDef>): string {
  if (item.nextAction) return item.nextAction
  if (item.outcome) return '—'
  const def = typeDefs[item.type]
  return def?.defaultActions[0] ?? currentStageLabel(item)
}

export function filterTrixItems(
  items: TrixWorkItem[],
  filters: TrixFilters,
  opts?: { scope?: 'mine' | 'team' | 'all'; ownerId?: string | null },
): TrixWorkItem[] {
  const q = filters.search.trim().toLowerCase()
  const scope = opts?.scope ?? 'all'
  const ownerId = opts?.ownerId

  return items.filter((item) => {
    if (scope === 'mine') {
      if (ownerId) {
        if (item.ownerId !== ownerId) return false
      } else if (item.bookScope && item.bookScope !== 'mine') {
        return false
      }
    }
    if (filters.type !== 'all' && item.type !== filters.type) return false
    if (filters.owner !== 'all' && item.ownerId !== filters.owner) return false
    if (filters.branch !== 'all' && (item.branch ?? '') !== filters.branch) return false
    if (filters.status === 'open' && !isTrixOpen(item)) return false
    if (filters.status === 'blocked' && !item.blockedStops?.length) return false
    if (filters.status === 'done' && isTrixOpen(item)) return false
    if (filters.dueFrom && item.dueAt && item.dueAt < filters.dueFrom) return false
    if (filters.dueTo && item.dueAt && item.dueAt > filters.dueTo) return false
    if (!q) return true
    return (
      item.customerLabel.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.ownerLabel.toLowerCase().includes(q) ||
      String(item.branch ?? '').toLowerCase().includes(q)
    )
  })
}

export function bulkAssignable(items: TrixWorkItem[]): boolean {
  if (items.length < 2) return false
  const type = items[0]?.type
  return items.every((i) => i.type === type && !i.outcome)
}
