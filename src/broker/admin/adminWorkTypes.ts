import type { TrixTypeDef, TrixWorkItem } from '@/trix'

export type AdminWorkType =
  | 'broker_onboarding'
  | 'admin_delegation'
  | 'client_transfer'
  | 'team_setup'
  | 'membership_suspension'
  | 'deletion'
  | 'ownership_assignment'

export const ADMIN_WORK_TYPE_DEFS: Record<AdminWorkType, TrixTypeDef> = {
  broker_onboarding: {
    type: 'broker_onboarding',
    label: 'Broker onboarding',
    chipClass: 'bg-sky-100 text-sky-900',
    stages: [
      { id: 'invited', label: 'Invited' },
      { id: 'verified', label: 'Verified' },
      { id: 'assign_team', label: 'Assign team' },
      { id: 'active', label: 'Active' },
    ],
    outcomes: ['withdrawn', null],
    defaultActions: ['Assign team', 'Verify documents'],
  },
  admin_delegation: {
    type: 'admin_delegation',
    label: 'Admin delegation',
    chipClass: 'bg-violet-100 text-violet-900',
    stages: [
      { id: 'nominated', label: 'Nominated' },
      { id: 'confirm_scope', label: 'Confirm scope' },
      { id: 'granted', label: 'Granted' },
    ],
    outcomes: ['withdrawn', null],
    defaultActions: ['Review scope', 'Grant access'],
  },
  client_transfer: {
    type: 'client_transfer',
    label: 'Client transfer',
    chipClass: 'bg-indigo-100 text-indigo-900',
    stages: [
      { id: 'requested', label: 'Requested' },
      { id: 'review', label: 'Review' },
      { id: 'handover', label: 'Handover' },
      { id: 'transferred', label: 'Transferred' },
    ],
    outcomes: ['withdrawn', null],
    defaultActions: ['Review handover', 'Confirm transfer'],
  },
  team_setup: {
    type: 'team_setup',
    label: 'Team setup',
    chipClass: 'bg-emerald-100 text-emerald-900',
    stages: [
      { id: 'created', label: 'Created' },
      { id: 'appoint_lead', label: 'Appoint lead' },
      { id: 'ready', label: 'Ready' },
    ],
    outcomes: [null],
    defaultActions: ['Appoint lead'],
  },
  membership_suspension: {
    type: 'membership_suspension',
    label: 'Membership suspension',
    chipClass: 'bg-amber-100 text-amber-900',
    stages: [
      { id: 'requested', label: 'Requested' },
      { id: 'review_impact', label: 'Review impact' },
      { id: 'suspended', label: 'Suspended' },
    ],
    outcomes: ['withdrawn', null],
    defaultActions: ['Review impact', 'Suspend membership'],
  },
  deletion: {
    type: 'deletion',
    label: 'Deletion',
    chipClass: 'bg-rose-100 text-rose-900',
    stages: [
      { id: 'requested', label: 'Requested' },
      { id: 'check_links', label: 'Check links' },
      { id: 'deleted', label: 'Deleted' },
    ],
    outcomes: ['withdrawn', null],
    defaultActions: ['Check links', 'Confirm delete'],
  },
  ownership_assignment: {
    type: 'ownership_assignment',
    label: 'Ownership assignment',
    chipClass: 'bg-fuchsia-100 text-fuchsia-900',
    stages: [
      { id: 'unassigned', label: 'Unassigned' },
      { id: 'propose_branch', label: 'Propose branch' },
      { id: 'assigned', label: 'Assigned' },
    ],
    outcomes: [null],
    defaultActions: ['Assign owning branch'],
  },
}

export type AdminWorkItem = TrixWorkItem & { type: AdminWorkType }

export type AdminRecordKind =
  | 'platform'
  | 'brokerage'
  | 'branch'
  | 'broker'
  | 'team'
  | 'client_individual'
  | 'client_business'
  | 'user'
  | 'membership'
  | 'assignment'

export type AdminDirectoryRecord = {
  id: string
  kind: AdminRecordKind
  label: string
  branch?: string
  brokerage?: string
  status: 'active' | 'suspended' | 'invited' | 'unassigned' | 'archived' | 'ended'
  ownerLabel?: string
  sample?: boolean
  /** Missing owning branch — platform admin must assign before delegated access. */
  needsOwnership?: boolean
  userId?: string
  orgNodeId?: string
  assignmentKind?: string
  roleLabel?: string
  email?: string
}

export type AdminActivityEvent = {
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
