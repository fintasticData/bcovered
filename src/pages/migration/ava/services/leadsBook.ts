import { listLeads, type LeadRow } from '@/server/api'
import { LEAD_PIPELINE_STAGES } from '@/server/db/schema'
import { SEED_IDS } from '@/server/db/seed'

export type LeadFollowupRow = {
  id: string
  customerName: string
  stage: string
  ownerLabel: string
  nextContact: string | null
  dueDate: string | null
  productCategory: string | null
  openTasks: number
  overdue: boolean
  customerAreaPath: string
}

export type LeadsQueryResult =
  | {
      ok: true
      rows: LeadFollowupRow[]
      refreshedAt: string
      dataMode: 'sample' | 'live'
      groupByStage: boolean
      filter: 'all' | 'due_today' | 'overdue'
      emptyReason?: 'zero_rows'
    }
  | {
      ok: false
      error: 'permission_denied' | 'query_failed'
      message: string
      refreshedAt: string
    }

function isDueToday(iso: string | null | undefined): boolean {
  if (!iso) return false
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

function isOverdue(iso: string | null | undefined): boolean {
  if (!iso) return false
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return false
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return d.getTime() < start.getTime()
}

function mapRow(l: LeadRow): LeadFollowupRow {
  const due = l.next_action_due_at ?? null
  return {
    id: l.id,
    customerName: l.customer_name,
    stage: l.status,
    ownerLabel: l.assigned_member_id ? 'Assigned broker' : 'Unassigned',
    nextContact: l.next_action ?? due,
    dueDate: due,
    productCategory: l.product_category,
    openTasks: l.open_tasks,
    overdue: isOverdue(due),
    customerAreaPath: l.customer_area_path,
  }
}

/** Broker-scoped leads from the shared book (same stages as /broker/leads). */
export function queryBrokerLeads(args?: {
  filter?: 'all' | 'due_today' | 'overdue'
  groupByStage?: boolean
  actorUserId?: string
  dataMode?: 'sample' | 'live'
}): LeadsQueryResult {
  const refreshedAt = new Date().toISOString()
  const filter = args?.filter ?? 'all'
  const groupByStage = args?.groupByStage ?? false
  const dataMode = args?.dataMode ?? 'sample'
  try {
    const authUserId = args?.actorUserId && args.actorUserId.startsWith('a0000000')
      ? args.actorUserId
      : SEED_IDS.users.broker
    const all = listLeads({ userId: authUserId })
    const open = all.filter((l) =>
      LEAD_PIPELINE_STAGES.includes(l.status as (typeof LEAD_PIPELINE_STAGES)[number]) || l.status === 'lead',
    )
    let rows = open.map(mapRow)
    if (filter === 'due_today') rows = rows.filter((r) => isDueToday(r.dueDate) || r.overdue)
    if (filter === 'overdue') rows = rows.filter((r) => r.overdue)
    if (groupByStage) {
      rows = [...rows].sort((a, b) => {
        const ai = LEAD_PIPELINE_STAGES.indexOf(a.stage as (typeof LEAD_PIPELINE_STAGES)[number])
        const bi = LEAD_PIPELINE_STAGES.indexOf(b.stage as (typeof LEAD_PIPELINE_STAGES)[number])
        return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi) || a.customerName.localeCompare(b.customerName)
      })
    }
    return {
      ok: true,
      rows,
      refreshedAt,
      dataMode,
      groupByStage,
      filter,
      emptyReason: rows.length === 0 ? 'zero_rows' : undefined,
    }
  } catch (e) {
    const msg = (e as Error).message ?? 'query failed'
    const denied = /forbidden|role|permission/i.test(msg)
    return {
      ok: false,
      error: denied ? 'permission_denied' : 'query_failed',
      message: denied ? 'Leads are not available for this role.' : 'Could not load the broker lead book.',
      refreshedAt,
    }
  }
}

export const VIEW_CATALOGUE = [
  { id: 'leads', label: 'Leads', taskKey: 'lead_followups', component: 'leads_followup_grid' },
  { id: 'renewals', label: 'Renewals', taskKey: 'morning_call_list', component: 'renewals_call_grid' },
  { id: 'claims', label: 'Claims', taskKey: 'claims_followup', component: 'claims_followup_grid' },
  { id: 'quotes', label: 'Quotes', taskKey: 'quote_comparison', component: 'quote_alternatives' },
  { id: 'endorsements', label: 'Endorsements', taskKey: 'policy_endorsements', component: 'endorsements_grid' },
  { id: 'documents', label: 'Documents', taskKey: 'documents_proof', component: 'documents_grid' },
  { id: 'valuations', label: 'Valuations', taskKey: 'item_valuations', component: 'valuations_grid' },
] as const

export type ViewDomain = (typeof VIEW_CATALOGUE)[number]['id']

/** Deterministic local interpret for chips, tests, and Flash fallback. */
export function classifyViewIntent(text: string, pendingBuildView: boolean): ViewDomain | 'build_view' | null {
  const lower = text.trim().toLowerCase()
  if (/^build my own view$|compose a (first )?draft/i.test(lower)) return 'build_view'
  if (
    pendingBuildView &&
    (/lead[- ]?oriented|my prospects|who should i follow up|follow[- ]?ups?|open leads|leads\b/i.test(lower) ||
      lower === 'leads')
  ) {
    return 'leads'
  }
  if (/^(leads|open leads|lead follow-?ups?|my prospects)$/i.test(lower) || /lead[- ]?oriented view/i.test(lower)) {
    return 'leads'
  }
  if (pendingBuildView && /renewals?|call list|morning list/i.test(lower)) return 'renewals'
  if (pendingBuildView && /claims?/i.test(lower)) return 'claims'
  if (pendingBuildView && /quotes?|comparisons?/i.test(lower)) return 'quotes'
  if (/^renewals?$/i.test(lower)) return 'renewals'
  if (/^claims?$/i.test(lower)) return 'claims'
  if (/^quotes?$/i.test(lower)) return 'quotes'
  return null
}
