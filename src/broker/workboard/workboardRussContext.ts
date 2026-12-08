import type { WorkItem, WorkType } from './workTypes'

/** Lightweight Russ/Ava context for the Workboard (role, record, route, selected stop). */
export type WorkboardRussContext = {
  role: 'broker' | 'manager'
  workItemId: string | null
  workType: WorkType | null
  customerLabel: string | null
  selectedStopId: string | null
  selectedStopLabel: string | null
  sourceRef: WorkItem['sourceRef'] | null
}

let current: WorkboardRussContext = {
  role: 'broker',
  workItemId: null,
  workType: null,
  customerLabel: null,
  selectedStopId: null,
  selectedStopLabel: null,
  sourceRef: null,
}

const listeners = new Set<() => void>()

export function getWorkboardRussContext(): WorkboardRussContext {
  return current
}

export function setWorkboardRussContext(partial: Partial<WorkboardRussContext>) {
  current = { ...current, ...partial }
  for (const l of listeners) l()
}

export function setRussContextFromWorkItem(item: WorkItem | null, stopIndex?: number | null) {
  if (!item) {
    setWorkboardRussContext({
      workItemId: null,
      workType: null,
      customerLabel: null,
      selectedStopId: null,
      selectedStopLabel: null,
      sourceRef: null,
    })
    return
  }
  const idx = stopIndex ?? item.currentStop
  const stage = item.stages[idx]
  setWorkboardRussContext({
    workItemId: item.id,
    workType: item.type,
    customerLabel: item.customerLabel,
    selectedStopId: stage?.id ?? null,
    selectedStopLabel: stage?.label ?? null,
    sourceRef: item.sourceRef,
  })
}

export function subscribeWorkboardRussContext(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function russWorkingOnLine(ctx: WorkboardRussContext = current): string | null {
  if (!ctx.workItemId) return null
  const stop = ctx.selectedStopLabel ? ` · stop ${ctx.selectedStopLabel}` : ''
  return `${ctx.workType ?? 'work'} · ${ctx.customerLabel ?? 'client'}${stop}`
}
