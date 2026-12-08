/**
 * Shared Admin Trix action handlers — used by Workboard row/stop menus, Records,
 * Activity deep-links and (later) the board copilot. Demo store today; RPCs when live.
 */
import {
  advanceAdminWork,
  assignTeamBulk,
  getAdminWork,
  grantDelegation,
  listAdminWork,
} from './adminDemo'
import type { AdminWorkItem } from './adminWorkTypes'

export type AdminHandlerResult = {
  ok: boolean
  message: string
  item?: AdminWorkItem | null
  duplicate?: boolean
  outcomes?: { id: string; ok: boolean }[]
}

export function previewGrantAccess(workId: string): AdminHandlerResult {
  const item = getAdminWork(workId)
  if (!item || item.type !== 'admin_delegation') {
    return { ok: false, message: 'Not an admin delegation work item.' }
  }
  if (item.currentStop !== 1) {
    return { ok: false, message: 'Grant is only available at Confirm scope.' }
  }
  return {
    ok: true,
    message: `Preview: grant ${item.customerLabel} authority at ${item.facts?.authorityRoot ?? item.branch} including descendants.`,
    item,
  }
}

export function commitGrantAccess(workId: string, actor: string): AdminHandlerResult {
  const preview = previewGrantAccess(workId)
  if (!preview.ok) return preview
  const key = `grant-${workId}-v1`
  const res = grantDelegation(workId, key, actor)
  return {
    ok: res.ok,
    duplicate: res.duplicate,
    item: res.item,
    message: res.duplicate
      ? 'Idempotent replay — one grant only.'
      : res.ok
        ? 'Access granted; stop completed; history recorded.'
        : 'Grant failed.',
  }
}

export function commitAdvance(workId: string, actor: string): AdminHandlerResult {
  const next = advanceAdminWork(workId, { actor })
  if (!next) return { ok: false, message: 'Work item not found.' }
  return {
    ok: true,
    item: next,
    message: `Advanced to ${next.stages[next.currentStop]?.label ?? '—'}`,
  }
}

export function commitBulkAssignTeam(
  ids: string[],
  teamLabel: string,
  actor: string,
): AdminHandlerResult {
  const res = assignTeamBulk(ids, teamLabel, actor)
  return {
    ok: res.ok.length > 0,
    message: `Assigned ${teamLabel} for ${res.ok.length}; ${res.failed.length} not eligible.`,
    outcomes: [
      ...res.ok.map((id) => ({ id, ok: true })),
      ...res.failed.map((id) => ({ id, ok: false })),
    ],
  }
}

export function listScopedWork(scope: 'platform' | 'benoni'): AdminWorkItem[] {
  return listAdminWork(scope)
}
