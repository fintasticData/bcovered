/** Shared WorkItem contract for brokerage Workboard, customer boards, and Russ context. */

export type WorkType =
  | 'lead'
  | 'quote'
  | 'policy_change'
  | 'renewal'
  | 'claim'
  | 'provider_request'
  | 'commission_exception'

export type WorkOutcome = 'declined' | 'withdrawn' | 'lost' | 'settled' | 'renewed' | 'closed' | 'won' | null

export type StopVisual = 'done' | 'current' | 'upcoming' | 'blocked'

export type AmountMeaning =
  | 'premium'
  | 'quote_premium'
  | 'claim_estimate'
  | 'claim_payment'
  | 'commission_expected'
  | 'commission_received'
  | 'commission_difference'
  | 'queue'
  | 'none'

export type WorkStageDef = {
  id: string
  label: string
}

export type WorkTypeDef = {
  type: WorkType
  label: string
  chipClass: string
  stages: WorkStageDef[]
  outcomes: WorkOutcome[]
  defaultActions: string[]
}

export type WorkSourceRef = {
  leadId?: string
  quoteId?: string
  quoteRequestId?: string
  policyId?: string
  claimId?: string
  serviceJobId?: string
  renewalId?: string
  commissionTxnId?: string
  personId?: string
  businessProfileId?: string
  itemIds?: string[]
}

export type WorkItem = {
  id: string
  type: WorkType
  title: string
  customerLabel: string
  customerCategory: 'individual' | 'business'
  ownerId: string
  ownerLabel: string
  branch?: string
  dueAt?: string | null
  amount?: number | null
  amountMeaning: AmountMeaning
  stages: WorkStageDef[]
  /** Index into stages for the current stop (0-based). */
  currentStop: number
  /** Stage ids that are blocked (warning). */
  blockedStops?: string[]
  outcome?: WorkOutcome
  sample?: boolean
  sourceRef: WorkSourceRef
  /** Extra facts for in-row hub / drawer. */
  facts?: Record<string, string | number | null | undefined>
  /** Mine vs team demo ownership. */
  bookScope: 'mine' | 'team'
}

export type WorkKpiId =
  | 'leads_to_contact'
  | 'quotes_awaiting_decision'
  | 'renewals_due'
  | 'claims_needing_action'
  | 'commission_differences'

export type WorkKpiDef = {
  id: WorkKpiId
  label: string
  match: (item: WorkItem) => boolean
}

export type WorkboardFilters = {
  search: string
  type: 'all' | WorkType
  owner: 'all' | string
  status: 'all' | 'open' | 'blocked' | 'done'
  branch: 'all' | string
  dueFrom: string
  dueTo: string
  kpi: WorkKpiId | null
}

export const EMPTY_WORKBOARD_FILTERS: WorkboardFilters = {
  search: '',
  type: 'all',
  owner: 'all',
  status: 'all',
  branch: 'all',
  dueFrom: '',
  dueTo: '',
  kpi: null,
}

export const WORK_TYPE_DEFS: Record<WorkType, WorkTypeDef> = {
  lead: {
    type: 'lead',
    label: 'Lead',
    chipClass: 'bg-sky-100 text-sky-900',
    stages: [
      { id: 'enquiry', label: 'Enquiry' },
      { id: 'contacted', label: 'Contacted' },
      { id: 'needs', label: 'Needs confirmed' },
      { id: 'quote_requested', label: 'Quote requested' },
    ],
    outcomes: ['lost', 'withdrawn', 'won'],
    defaultActions: ['Record contact', 'Start quote'],
  },
  quote: {
    type: 'quote',
    label: 'Quote',
    chipClass: 'bg-violet-100 text-violet-900',
    stages: [
      { id: 'requirements', label: 'Requirements' },
      { id: 'submitted', label: 'Submitted' },
      { id: 'offers', label: 'Offers received' },
      { id: 'presented', label: 'Presented' },
      { id: 'decision', label: 'Decision' },
    ],
    outcomes: ['declined', 'withdrawn', 'won', 'lost'],
    defaultActions: ['Compare offers', 'Record decision'],
  },
  policy_change: {
    type: 'policy_change',
    label: 'Policy change',
    chipClass: 'bg-indigo-100 text-indigo-900',
    stages: [
      { id: 'requested', label: 'Requested' },
      { id: 'evidence', label: 'Evidence received' },
      { id: 'submitted', label: 'Submitted' },
      { id: 'issued', label: 'Endorsement issued' },
    ],
    outcomes: ['withdrawn', 'closed'],
    defaultActions: ['Review evidence', 'Open endorsement'],
  },
  renewal: {
    type: 'renewal',
    label: 'Renewal',
    chipClass: 'bg-emerald-100 text-emerald-900',
    stages: [
      { id: 'due', label: 'Due' },
      { id: 'terms', label: 'Terms received' },
      { id: 'reviewed', label: 'Reviewed' },
      { id: 'client_decision', label: 'Client decision' },
      { id: 'renewed', label: 'Renewed' },
    ],
    outcomes: ['declined', 'withdrawn', 'renewed', 'lost'],
    defaultActions: ['Compare terms', 'Record instructions'],
  },
  claim: {
    type: 'claim',
    label: 'Claim',
    chipClass: 'bg-rose-100 text-rose-900',
    stages: [
      { id: 'reported', label: 'Reported' },
      { id: 'assessed', label: 'Assessed' },
      { id: 'authorised', label: 'Authorised' },
      { id: 'repair', label: 'Repair' },
      { id: 'collection', label: 'Collection' },
      { id: 'closed', label: 'Closed' },
    ],
    outcomes: ['settled', 'declined', 'withdrawn', 'closed'],
    defaultActions: ['Inspect assessment', 'Confirm collection'],
  },
  provider_request: {
    type: 'provider_request',
    label: 'Provider',
    chipClass: 'bg-cyan-100 text-cyan-900',
    stages: [
      { id: 'requested', label: 'Requested' },
      { id: 'assigned', label: 'Assigned' },
      { id: 'booked', label: 'Booked' },
      { id: 'completed', label: 'Completed' },
    ],
    outcomes: ['withdrawn', 'closed'],
    defaultActions: ['Assign provider', 'Confirm attendance'],
  },
  commission_exception: {
    type: 'commission_exception',
    label: 'Commission',
    chipClass: 'bg-fuchsia-100 text-fuchsia-900',
    stages: [
      { id: 'expected', label: 'Expected' },
      { id: 'statement', label: 'Statement received' },
      { id: 'matched', label: 'Matched' },
      { id: 'resolved', label: 'Resolved' },
    ],
    outcomes: ['closed'],
    defaultActions: ['Compare amounts', 'Review difference'],
  },
}

export const WORK_KPIS: WorkKpiDef[] = [
  {
    id: 'leads_to_contact',
    label: 'Leads to contact',
    match: (i) => i.type === 'lead' && i.currentStop <= 1 && !i.outcome,
  },
  {
    id: 'quotes_awaiting_decision',
    label: 'Quotes awaiting decision',
    match: (i) => i.type === 'quote' && i.currentStop >= 3 && !i.outcome,
  },
  {
    id: 'renewals_due',
    label: 'Renewals due',
    match: (i) => i.type === 'renewal' && !i.outcome && i.currentStop < 4,
  },
  {
    id: 'claims_needing_action',
    label: 'Claims needing action',
    match: (i) =>
      i.type === 'claim' &&
      !i.outcome &&
      (Boolean(i.blockedStops?.length) || i.currentStop < i.stages.length - 1),
  },
  {
    id: 'commission_differences',
    label: 'Commission differences',
    match: (i) => i.type === 'commission_exception' && !i.outcome && i.currentStop < 3,
  },
]

export function workTypeDef(type: WorkType): WorkTypeDef {
  return WORK_TYPE_DEFS[type]
}

export function stopVisualFor(item: WorkItem, stageIndex: number): StopVisual {
  const stage = item.stages[stageIndex]
  if (stage && item.blockedStops?.includes(stage.id)) return 'blocked'
  if (item.outcome && stageIndex >= item.currentStop) {
    return stageIndex < item.stages.length - 1 && stageIndex < item.currentStop ? 'done' : stageIndex === item.stages.length - 1 ? 'done' : 'upcoming'
  }
  if (stageIndex < item.currentStop) return 'done'
  if (stageIndex === item.currentStop) return 'current'
  return 'upcoming'
}

export function currentStageLabel(item: WorkItem): string {
  return item.stages[item.currentStop]?.label ?? '—'
}

export function isWorkItemOpen(item: WorkItem): boolean {
  return !item.outcome
}

export function filterWorkItems(
  items: WorkItem[],
  filters: WorkboardFilters,
  scope: 'mine' | 'team',
  ownerId?: string | null,
): WorkItem[] {
  const q = filters.search.trim().toLowerCase()
  const kpi = filters.kpi ? WORK_KPIS.find((k) => k.id === filters.kpi) : null

  return items.filter((item) => {
    if (scope === 'mine') {
      if (ownerId) {
        if (item.ownerId !== ownerId) return false
      } else if (item.bookScope !== 'mine') {
        return false
      }
    }
    if (filters.type !== 'all' && item.type !== filters.type) return false
    if (filters.owner !== 'all' && item.ownerId !== filters.owner) return false
    if (filters.branch !== 'all' && (item.branch ?? '') !== filters.branch) return false
    if (filters.status === 'open' && !isWorkItemOpen(item)) return false
    if (filters.status === 'blocked' && !item.blockedStops?.length) return false
    if (filters.status === 'done' && isWorkItemOpen(item)) return false
    if (filters.dueFrom && item.dueAt && item.dueAt < filters.dueFrom) return false
    if (filters.dueTo && item.dueAt && item.dueAt > filters.dueTo) return false
    if (kpi && !kpi.match(item)) return false
    if (!q) return true
    return (
      item.customerLabel.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.ownerLabel.toLowerCase().includes(q) ||
      String(item.sourceRef.policyId ?? '').toLowerCase().includes(q)
    )
  })
}

export function countWorkKpis(items: WorkItem[], scope: 'mine' | 'team', ownerId?: string | null) {
  const scoped = filterWorkItems(items, EMPTY_WORKBOARD_FILTERS, scope, ownerId)
  return Object.fromEntries(WORK_KPIS.map((k) => [k.id, scoped.filter(k.match).length])) as Record<
    WorkKpiId,
    number
  >
}

export function deepLinkForWorkItem(item: WorkItem): string {
  const ref = item.sourceRef
  if (item.type === 'claim' && ref.claimId) return `/broker/claims/${ref.claimId}?view=fintastic`
  if (item.type === 'quote' && ref.quoteRequestId) {
    const q = new URLSearchParams()
    if (ref.personId) q.set('person', ref.personId)
    q.set('quoteRequestId', ref.quoteRequestId)
    return `/broker/quotes/sample-motor?${q.toString()}`
  }
  if (item.type === 'renewal' && (ref.renewalId || ref.policyId)) {
    return `/broker/renewals?view=fintastic&focus=${encodeURIComponent(ref.renewalId ?? ref.policyId!)}`
  }
  if (item.type === 'lead' && ref.leadId) return `/broker/leads/${ref.leadId}`
  if (item.type === 'provider_request') return `/broker/concierge`
  if (item.type === 'commission_exception') {
    return `/broker/financials?tab=statements&focus=${encodeURIComponent(ref.commissionTxnId ?? item.id)}`
  }
  if (ref.personId) return `/broker/customers/people/${ref.personId}`
  if (ref.businessProfileId) return `/broker/customers/businesses/${ref.businessProfileId}`
  return '/broker/workboard'
}

export function bulkAssignable(items: WorkItem[]): boolean {
  if (items.length < 2) return false
  const type = items[0]?.type
  return items.every((i) => i.type === type && !i.outcome)
}
