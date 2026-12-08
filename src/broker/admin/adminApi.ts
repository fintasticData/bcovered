import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CopilotError } from '@/copilot/api'
import { salesRpc } from '@/copilot/salesApi'
import { useDataCategory, type DataCategory } from '@/lib/supabase/category'
import { SUPABASE_KEY, SUPABASE_URL, supabaseAuth } from '@/lib/supabase/client'
import type { TrixStageDef } from '@/trix'
import {
  ADMIN_WORK_TYPE_DEFS,
  type AdminActivityEvent,
  type AdminDirectoryRecord,
  type AdminWorkItem,
  type AdminWorkType,
} from './adminWorkTypes'
import { listAdminActivity, listAdminDirectory, listAdminWork } from './adminDemo'
import {
  commitAdvance,
  commitBulkAssignTeam,
  commitGrantAccess,
  type AdminHandlerResult,
} from './adminHandlers'

export type LiveAdminWorkRow = {
  id: string
  work_type: string
  subject_label: string
  title: string
  owner_user_id?: string | null
  owner_label?: string | null
  current_stop: number
  stages: TrixStageDef[] | unknown
  blocked_stops?: string[] | null
  outcome?: string | null
  parent_work_id?: string | null
  source_ref?: Record<string, unknown> | null
  facts?: Record<string, string | number | null | undefined> | null
  data_category?: string
  org_node_id?: string | null
  branch?: string | null
  next_action?: string | null
  updated_at?: string
}

export type AdminScopeDto = {
  signed_in: boolean
  can_access: boolean
  is_platform?: boolean
  roots?: Array<{ id: string; name: string; kind: string }>
}

/**
 * Admin RPCs. Pass `category` only when the Postgres function accepts `p_category`
 * (salesRpc injects it). Mutations like advance/grant must use `null` or PostgREST 404s.
 */
async function rpc<T>(fn: string, args: Record<string, unknown>, category: DataCategory | null): Promise<T> {
  try {
    return await salesRpc<T>(fn, args, category)
  } catch (e) {
    if (e instanceof CopilotError) throw e
    throw new CopilotError(400, e instanceof Error ? e.message : 'Admin Trix request failed')
  }
}

function parseStages(raw: unknown): TrixStageDef[] {
  if (Array.isArray(raw)) {
    return raw.map((s) => {
      const row = s as { id?: string; label?: string }
      return { id: String(row.id ?? ''), label: String(row.label ?? row.id ?? '') }
    })
  }
  return []
}

export function liveRowToAdminWorkItem(row: LiveAdminWorkRow): AdminWorkItem {
  const type = (row.work_type in ADMIN_WORK_TYPE_DEFS ? row.work_type : 'broker_onboarding') as AdminWorkType
  const stages = parseStages(row.stages)
  const def = ADMIN_WORK_TYPE_DEFS[type]
  return {
    id: row.id,
    type,
    title: row.title,
    customerLabel: row.subject_label,
    ownerId: row.owner_user_id ?? 'owner-unknown',
    ownerLabel: row.owner_label ?? 'System Admin',
    branch: row.branch ?? undefined,
    stages: stages.length ? stages : def.stages.map((s) => ({ ...s })),
    currentStop: row.current_stop ?? 0,
    blockedStops: row.blocked_stops ?? undefined,
    outcome: row.outcome ?? null,
    sample: row.data_category === 'sample',
    sourceRef: (row.source_ref ?? {}) as AdminWorkItem['sourceRef'],
    facts: (row.facts ?? {}) as AdminWorkItem['facts'],
    nextAction: row.next_action ?? undefined,
    parentWorkId: row.parent_work_id ?? undefined,
    bookScope: 'team',
  }
}

export const adminApi = {
  myScope: () => rpc<AdminScopeDto>('admin_trix_my_scope', {}, null),
  list: (c: DataCategory, includeDescendants = true, branchNodeId?: string | null) =>
    rpc<{ items: LiveAdminWorkRow[] }>(
      'admin_trix_list',
      {
        p_include_descendants: includeDescendants,
        p_branch_node_id: branchNodeId ?? null,
        p_category: c,
      },
      c,
    ),
  advance: (_c: DataCategory, workId: string, idempotencyKey?: string) =>
    rpc<{ ok: boolean; duplicate?: boolean; item: LiveAdminWorkRow; automation?: { created: number } }>(
      'admin_trix_advance',
      { p_work_id: workId, p_idempotency_key: idempotencyKey ?? null },
      null,
    ),
  grant: (_c: DataCategory, workId: string, idempotencyKey?: string) =>
    rpc<{ ok: boolean; duplicate?: boolean; item: LiveAdminWorkRow; grant_id?: string }>(
      'admin_trix_grant_delegation',
      {
        p_work_id: workId,
        p_grantee_user_id: null,
        p_authority_root_id: null,
        p_idempotency_key: idempotencyKey ?? null,
      },
      null,
    ),
  suspendMembership: (_c: DataCategory, workId: string, reason: string, idempotencyKey?: string) =>
    rpc<{ ok: boolean; duplicate?: boolean; item: LiveAdminWorkRow }>(
      'admin_trix_suspend_membership',
      { p_work_id: workId, p_reason: reason, p_idempotency_key: idempotencyKey ?? null },
      null,
    ),
  transferClient: (_c: DataCategory, workId: string, effectiveDate: string, idempotencyKey?: string) =>
    rpc<{ ok: boolean; duplicate?: boolean; item: LiveAdminWorkRow }>(
      'admin_trix_transfer_client',
      { p_work_id: workId, p_effective_date: effectiveDate, p_idempotency_key: idempotencyKey ?? null },
      null,
    ),
  directory: (c: DataCategory, includeDescendants = true) =>
    rpc<{ nodes: DirectoryNodeRow[]; assignments: DirectoryAssignmentRow[] }>(
      'admin_directory_list',
      { p_include_descendants: includeDescendants, p_category: c === 'live' ? 'live' : c === 'sample' ? 'sample' : 'all' },
      c,
    ),
  orgNodes: async () => {
    const raw = await rpc<OrgNodeOption[] | null>('admin_org_nodes_list', {}, null)
    return Array.isArray(raw) ? raw : []
  },
  upsertOrgNode: (a: {
    id?: string | null
    parentId?: string | null
    kind: string
    name: string
    status?: string
    dataCategory?: string
  }) =>
    rpc<Record<string, unknown>>(
      'admin_org_node_upsert',
      {
        p_id: a.id ?? null,
        p_parent_id: a.parentId ?? null,
        p_kind: a.kind,
        p_name: a.name,
        p_status: a.status ?? 'active',
        p_data_category: a.dataCategory ?? 'live',
      },
      null,
    ),
  assignUser: (a: {
    userId: string
    orgNodeId: string
    assignmentKind?: string
    roleLabel?: string
    grantAuthority?: boolean
    notes?: string
    idempotencyKey?: string
  }) =>
    rpc<{ ok: boolean; assignment_id: string; grant_id?: string }>(
      'admin_assign_user',
      {
        p_user_id: a.userId,
        p_org_node_id: a.orgNodeId,
        p_assignment_kind: a.assignmentKind ?? 'membership',
        p_role_label: a.roleLabel ?? 'representative',
        p_grant_authority: Boolean(a.grantAuthority),
        p_notes: a.notes ?? null,
        p_idempotency_key: a.idempotencyKey ?? null,
      },
      null,
    ),
  setAssignmentStatus: (assignmentId: string, status: string, reason?: string) =>
    rpc<Record<string, unknown>>(
      'admin_assignment_set_status',
      { p_assignment_id: assignmentId, p_status: status, p_reason: reason ?? null },
      null,
    ),
  bulkWork: (_c: DataCategory, workIds: string[], action: string, payload?: Record<string, unknown>) =>
    rpc<{ ok: boolean; ok_count: number; fail_count: number; outcomes: Array<{ id: string; ok: boolean; error?: string }> }>(
      'admin_bulk_work_action',
      { p_work_ids: workIds, p_action: action, p_payload: payload ?? {} },
      null,
    ),
  activity: (limit = 50) =>
    rpc<{ events: AdminActivityRow[] }>('admin_activity_list', { p_limit: limit }, null),
  createAuthUser: async (a: {
    email: string
    fullName?: string
    password?: string
    orgNodeId?: string
    assignmentKind?: string
    roleLabel?: string
    grantAuthority?: boolean
  }) => {
    if (!SUPABASE_URL || !SUPABASE_KEY) throw new CopilotError(503, 'Supabase is not configured for this build.')
    const token = await supabaseAuth.accessToken()
    if (!token) throw new CopilotError(401, 'Sign in as a platform administrator first.')
    const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-user`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: a.email,
        full_name: a.fullName,
        password: a.password,
        org_node_id: a.orgNodeId,
        assignment_kind: a.assignmentKind ?? 'membership',
        role_label: a.roleLabel ?? 'representative',
        grant_authority: Boolean(a.grantAuthority),
        temporary_password: !a.password,
      }),
    })
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      throw new CopilotError(res.status, (body?.error ?? `Create user failed (${res.status})`) as string)
    }
    return body as {
      ok: boolean
      created: boolean
      user_id: string
      email: string
      temporary_password: string | null
      assignment: unknown
    }
  },
}

export type DirectoryNodeRow = {
  id: string
  kind: string
  label: string
  parent_id?: string | null
  status: string
  branch?: string | null
  brokerage?: string | null
  sample?: boolean
}

export type DirectoryAssignmentRow = {
  id: string
  kind: 'assignment'
  assignment_kind?: string
  label: string
  user_id: string
  email?: string | null
  org_node_id: string
  branch?: string | null
  status: string
  role_label?: string | null
  sample?: boolean
}

export type OrgNodeOption = {
  id: string
  name: string
  kind: string
  parent_id?: string | null
  status: string
}

export type AdminActivityRow = {
  id: string
  at: string
  actor: string
  action: string
  recordLabel: string
  recordId?: string
  workId?: string
  scope: string
  sample?: boolean
}

export function useAdminScopeQuery() {
  return useQuery({
    queryKey: ['supabase', 'admin_trix_my_scope'],
    queryFn: () => adminApi.myScope(),
    retry: false,
    staleTime: 30_000,
  })
}

export function useAdminWorkItems(includeDescendants: boolean, enabled: boolean) {
  const category = useDataCategory()
  return useQuery({
    queryKey: ['supabase', 'admin_trix_list', category, includeDescendants],
    enabled,
    queryFn: async () => {
      try {
        const res = await adminApi.list(category, includeDescendants)
        const items = (res.items ?? []).map(liveRowToAdminWorkItem)
        if (items.length > 0) return { items, source: 'live' as const }
      } catch {
        /* fall through to demo */
      }
      return { items: listAdminWork('platform'), source: 'demo' as const }
    },
    staleTime: 5_000,
  })
}

function mapDirectoryRows(
  nodes: DirectoryNodeRow[],
  assignments: DirectoryAssignmentRow[],
): AdminDirectoryRecord[] {
  const fromNodes: AdminDirectoryRecord[] = (nodes ?? []).map((n) => ({
    id: n.id,
    kind: (n.kind as AdminDirectoryRecord['kind']) || 'branch',
    label: n.label,
    branch: n.branch ?? undefined,
    brokerage: n.brokerage ?? undefined,
    status: (n.status as AdminDirectoryRecord['status']) || 'active',
    sample: n.sample,
  }))
  const fromAssign: AdminDirectoryRecord[] = (assignments ?? []).map((a) => ({
    id: a.id,
    kind: 'assignment',
    label: a.label,
    branch: a.branch ?? undefined,
    status: (a.status as AdminDirectoryRecord['status']) || 'active',
    sample: a.sample,
    userId: a.user_id,
    orgNodeId: a.org_node_id,
    assignmentKind: a.assignment_kind,
    roleLabel: a.role_label ?? undefined,
    email: a.email ?? undefined,
  }))
  return [...fromNodes, ...fromAssign]
}

export function useAdminDirectory(includeDescendants: boolean, enabled: boolean, scopeRoot: string) {
  const category = useDataCategory()
  return useQuery({
    queryKey: ['supabase', 'admin_directory_list', category, includeDescendants, scopeRoot],
    enabled,
    queryFn: async () => {
      try {
        const res = await adminApi.directory(category, includeDescendants)
        const rows = mapDirectoryRows(res.nodes ?? [], res.assignments ?? [])
        if (rows.length > 0) return { rows, source: 'live' as const }
      } catch {
        /* demo */
      }
      return {
        rows: listAdminDirectory(scopeRoot === 'benoni' ? 'benoni' : 'platform'),
        source: 'demo' as const,
      }
    },
    staleTime: 5_000,
  })
}

export function useAdminOrgNodes(enabled: boolean) {
  return useQuery({
    queryKey: ['supabase', 'admin_org_nodes_list'],
    enabled,
    queryFn: () => adminApi.orgNodes(),
    staleTime: 30_000,
  })
}

export function useAdminActivity(enabled: boolean, scopeRoot: string, workFilter?: string | null) {
  return useQuery({
    queryKey: ['supabase', 'admin_activity_list', scopeRoot, workFilter],
    enabled,
    queryFn: async () => {
      try {
        const res = await adminApi.activity(80)
        let events: AdminActivityEvent[] = (res.events ?? []).map((e) => ({
          id: String(e.id),
          at: e.at,
          actor: e.actor,
          action: e.action,
          recordLabel: e.recordLabel,
          recordId: e.recordId,
          workId: e.workId,
          scope: e.scope,
          sample: e.sample,
        }))
        if (workFilter) events = events.filter((e) => e.workId === workFilter)
        if (events.length > 0) return { events, source: 'live' as const }
      } catch {
        /* demo */
      }
      let demo = listAdminActivity(scopeRoot === 'benoni' ? 'benoni' : 'platform')
      if (workFilter) demo = demo.filter((e) => e.workId === workFilter)
      return { events: demo, source: 'demo' as const }
    },
    staleTime: 5_000,
  })
}

export function useAdminMutation() {
  const category = useDataCategory()
  const qc = useQueryClient()
  const invalidateWork = () => qc.invalidateQueries({ queryKey: ['supabase', 'admin_trix_list'] })
  const invalidateRecords = () => {
    qc.invalidateQueries({ queryKey: ['supabase', 'admin_directory_list'] })
    qc.invalidateQueries({ queryKey: ['supabase', 'admin_org_nodes_list'] })
    qc.invalidateQueries({ queryKey: ['supabase', 'admin_activity_list'] })
  }

  return {
    advance: useMutation({
      mutationFn: async (a: { workId: string; actor: string }): Promise<AdminHandlerResult> => {
        try {
          const res = await adminApi.advance(category, a.workId)
          return {
            ok: res.ok,
            duplicate: res.duplicate,
            item: liveRowToAdminWorkItem(res.item),
            message: res.duplicate
              ? 'Already advanced (idempotent).'
              : `Advanced to stop ${(res.item.current_stop ?? 0) + 1}`,
          }
        } catch {
          return commitAdvance(a.workId, a.actor)
        }
      },
      onSuccess: invalidateWork,
    }),
    grant: useMutation({
      mutationFn: async (a: { workId: string; actor: string }): Promise<AdminHandlerResult> => {
        try {
          const res = await adminApi.grant(category, a.workId, `grant-${a.workId}-v1`)
          return {
            ok: res.ok,
            duplicate: res.duplicate,
            item: liveRowToAdminWorkItem(res.item),
            message: res.duplicate
              ? 'Grant already applied (idempotent) — one assignment only.'
              : 'Access granted · stop completed · history recorded.',
          }
        } catch {
          return commitGrantAccess(a.workId, a.actor)
        }
      },
      onSuccess: invalidateWork,
    }),
    suspend: useMutation({
      mutationFn: async (a: { workId: string; reason: string }): Promise<AdminHandlerResult> => {
        try {
          const res = await adminApi.suspendMembership(category, a.workId, a.reason)
          return {
            ok: res.ok,
            duplicate: res.duplicate,
            item: liveRowToAdminWorkItem(res.item),
            message: res.duplicate ? 'Suspension already recorded.' : 'Membership suspended with reason retained.',
          }
        } catch (e) {
          return { ok: false, message: e instanceof Error ? e.message : 'Suspend failed (demo fallback unavailable).' }
        }
      },
      onSuccess: invalidateWork,
    }),
    transfer: useMutation({
      mutationFn: async (a: { workId: string; effectiveDate: string }): Promise<AdminHandlerResult> => {
        try {
          const res = await adminApi.transferClient(category, a.workId, a.effectiveDate)
          return {
            ok: res.ok,
            duplicate: res.duplicate,
            item: liveRowToAdminWorkItem(res.item),
            message: res.duplicate
              ? 'Transfer already recorded.'
              : `Client transfer effective ${a.effectiveDate}; client ID unchanged.`,
          }
        } catch (e) {
          return { ok: false, message: e instanceof Error ? e.message : 'Transfer failed.' }
        }
      },
      onSuccess: invalidateWork,
    }),
    bulkAssignTeam: useMutation({
      mutationFn: async (a: { ids: string[]; teamLabel: string; actor: string }) => {
        try {
          const uuidIds = a.ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id))
          if (uuidIds.length) {
            const res = await adminApi.bulkWork(category, uuidIds, 'advance', { owner_label: a.teamLabel })
            return {
              ok: res.ok,
              message: `Bulk advance: ${res.ok_count} ok, ${res.fail_count} failed · ${a.teamLabel}`,
              outcomes: res.outcomes,
            } satisfies AdminHandlerResult
          }
        } catch {
          /* demo */
        }
        const local = commitBulkAssignTeam(a.ids, a.teamLabel, a.actor)
        return local
      },
      onSuccess: invalidateWork,
    }),
    bulkWork: useMutation({
      mutationFn: async (a: { ids: string[]; action: string; payload?: Record<string, unknown> }) => {
        try {
          const uuidIds = a.ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id))
          if (uuidIds.length) {
            const res = await adminApi.bulkWork(category, uuidIds, a.action, a.payload)
            return {
              ok: res.ok,
              message: `Bulk ${a.action}: ${res.ok_count} ok, ${res.fail_count} failed`,
              outcomes: res.outcomes,
            } satisfies AdminHandlerResult
          }
        } catch (e) {
          return { ok: false, message: e instanceof Error ? e.message : 'Bulk action failed' }
        }
        // Demo path: advance each
        const outcomes: { id: string; ok: boolean }[] = []
        for (const id of a.ids) {
          const local = commitAdvance(id, 'bulk')
          outcomes.push({ id, ok: local.ok })
        }
        return {
          ok: outcomes.some((o) => o.ok),
          message: `Demo bulk ${a.action}: ${outcomes.filter((o) => o.ok).length}/${a.ids.length}`,
          outcomes,
        } satisfies AdminHandlerResult
      },
      onSuccess: invalidateWork,
    }),
    upsertOrgNode: useMutation({
      mutationFn: (a: Parameters<typeof adminApi.upsertOrgNode>[0]) => adminApi.upsertOrgNode(a),
      onSuccess: invalidateRecords,
    }),
    assignUser: useMutation({
      mutationFn: (a: Parameters<typeof adminApi.assignUser>[0]) => adminApi.assignUser(a),
      onSuccess: invalidateRecords,
    }),
    setAssignmentStatus: useMutation({
      mutationFn: (a: { assignmentId: string; status: string; reason?: string }) =>
        adminApi.setAssignmentStatus(a.assignmentId, a.status, a.reason),
      onSuccess: invalidateRecords,
    }),
    createAuthUser: useMutation({
      mutationFn: (a: Parameters<typeof adminApi.createAuthUser>[0]) => adminApi.createAuthUser(a),
      onSuccess: invalidateRecords,
    }),
  }
}
