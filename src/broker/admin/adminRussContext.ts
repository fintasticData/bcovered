import type { AdminWorkItem } from './adminWorkTypes'

/** Ava/Russ context for Admin Trix — role, scope, selection, work instance, stop. */
export type AdminRussContext = {
  role: 'system_admin'
  scopeRoot: 'platform' | 'benoni' | 'none'
  includeDescendants: boolean
  workItemId: string | null
  workType: string | null
  subjectLabel: string | null
  selectedStopId: string | null
  selectedStopLabel: string | null
  selectedIds: string[]
  branchFilter: string | null
}

let current: AdminRussContext = {
  role: 'system_admin',
  scopeRoot: 'none',
  includeDescendants: true,
  workItemId: null,
  workType: null,
  subjectLabel: null,
  selectedStopId: null,
  selectedStopLabel: null,
  selectedIds: [],
  branchFilter: null,
}

const listeners = new Set<() => void>()

export function getAdminRussContext(): AdminRussContext {
  return current
}

export function setAdminRussContext(partial: Partial<AdminRussContext>) {
  current = { ...current, ...partial }
  for (const l of listeners) l()
}

export function setAdminContextFromWorkItem(
  item: AdminWorkItem | null,
  stopIndex?: number | null,
  extras?: Partial<AdminRussContext>,
) {
  if (!item) {
    setAdminRussContext({
      workItemId: null,
      workType: null,
      subjectLabel: null,
      selectedStopId: null,
      selectedStopLabel: null,
      ...extras,
    })
    return
  }
  const idx = stopIndex ?? item.currentStop
  const stage = item.stages[idx]
  setAdminRussContext({
    workItemId: item.id,
    workType: item.type,
    subjectLabel: item.customerLabel,
    selectedStopId: stage?.id ?? null,
    selectedStopLabel: stage?.label ?? null,
    ...extras,
  })
}

export function subscribeAdminRussContext(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function adminWorkingOnLine(ctx: AdminRussContext = current): string | null {
  if (!ctx.workItemId) return null
  const stop = ctx.selectedStopLabel ? ` · stop ${ctx.selectedStopLabel}` : ''
  return `Admin · ${ctx.workType ?? 'work'} · ${ctx.subjectLabel ?? 'record'}${stop}`
}
