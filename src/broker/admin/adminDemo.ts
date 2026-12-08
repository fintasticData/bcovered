import type { StopHistoryEntry, StopRelatedItem } from '@/trix'
import type { AdminActivityEvent, AdminDirectoryRecord, AdminWorkItem } from './adminWorkTypes'
import { ADMIN_WORK_TYPE_DEFS } from './adminWorkTypes'

/** Sample authority: platform (Clinton) sees all; Benoni admin sees Benoni + descendants only. */
export const ADMIN_DEMO_USERS = {
  clinton: { id: 'user-clinton', email: 'clinton@fintasticdata.com', label: 'Clinton Reddy', root: 'platform' as const },
  benoniAdmin: { id: 'user-naledi-admin', email: 'naledi.admin@sample.bcovered', label: 'Naledi Khumalo', root: 'benoni' as const },
  shared: { id: 'user-sam', email: 'sam.jacobs@sample.bcovered', label: 'Sam Jacobs' },
}

export const ADMIN_DEMO_OWNERS = {
  clinton: { id: 'owner-clinton', label: 'Clinton Reddy' },
  naledi: { id: 'owner-naledi', label: 'Naledi Khumalo' },
  thabo: { id: 'owner-thabo', label: 'Thabo Dlamini' },
}

function stages(type: keyof typeof ADMIN_WORK_TYPE_DEFS) {
  return ADMIN_WORK_TYPE_DEFS[type].stages.map((s) => ({ ...s }))
}

/** ~12 labelled SAMPLE journeys for compact Admin Trix. */
export const ADMIN_WORK_DEMO: AdminWorkItem[] = [
  {
    id: 'admin-w-yusuf',
    type: 'broker_onboarding',
    title: 'Broker onboarding',
    customerLabel: 'Yusuf Khan',
    customerCategory: 'user',
    ownerId: ADMIN_DEMO_OWNERS.naledi.id,
    ownerLabel: ADMIN_DEMO_OWNERS.naledi.label,
    branch: 'Benoni',
    stages: stages('broker_onboarding'),
    currentStop: 2,
    nextAction: 'Assign team',
    sample: true,
    sourceRef: { personId: 'sample-yusuf', membershipId: 'mem-yusuf-benoni' },
    facts: { brokerage: 'East Rand Cover', team: 'East Rand Team', stop: 'Assign team' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-naledi-deleg',
    type: 'admin_delegation',
    title: 'Admin delegation',
    customerLabel: 'Naledi Khumalo',
    customerCategory: 'user',
    ownerId: ADMIN_DEMO_OWNERS.clinton.id,
    ownerLabel: ADMIN_DEMO_OWNERS.clinton.label,
    branch: 'Benoni',
    stages: stages('admin_delegation'),
    currentStop: 1,
    nextAction: 'Review scope',
    sample: true,
    sourceRef: { userId: ADMIN_DEMO_USERS.benoniAdmin.id, authorityRoot: 'node-benoni' },
    facts: { authorityRoot: 'Benoni branch', includeDescendants: 'yes', grantor: 'Clinton Reddy' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-mokoena',
    type: 'client_transfer',
    title: 'Client transfer',
    customerLabel: 'Mokoena Logistics',
    customerCategory: 'business',
    ownerId: ADMIN_DEMO_OWNERS.thabo.id,
    ownerLabel: ADMIN_DEMO_OWNERS.thabo.label,
    branch: 'Benoni',
    stages: stages('client_transfer'),
    currentStop: 2,
    nextAction: 'Review handover',
    sample: true,
    sourceRef: { businessProfileId: 'sample-mokoena', fromBroker: 'broker-ayanda', toBroker: 'broker-thabo' },
    facts: { fromBroker: 'Ayanda Nkosi', toBroker: 'Thabo Dlamini', effectiveDate: '2026-12-01' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-east-rand-team',
    type: 'team_setup',
    title: 'Team setup',
    customerLabel: 'East Rand Team',
    customerCategory: 'team',
    ownerId: ADMIN_DEMO_OWNERS.naledi.id,
    ownerLabel: ADMIN_DEMO_OWNERS.naledi.label,
    branch: 'Benoni',
    stages: stages('team_setup'),
    currentStop: 1,
    nextAction: 'Appoint lead',
    sample: true,
    sourceRef: { teamId: 'team-east-rand' },
    facts: { brokerage: 'East Rand Cover', proposedLead: 'Yusuf Khan' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-sam-suspend',
    type: 'membership_suspension',
    title: 'Membership suspension',
    customerLabel: 'Sam Jacobs',
    customerCategory: 'user',
    ownerId: ADMIN_DEMO_OWNERS.naledi.id,
    ownerLabel: ADMIN_DEMO_OWNERS.naledi.label,
    branch: 'Benoni',
    stages: stages('membership_suspension'),
    currentStop: 1,
    nextAction: 'Review impact',
    sample: true,
    sourceRef: { userId: ADMIN_DEMO_USERS.shared.id, membershipId: 'mem-sam-benoni' },
    facts: {
      target: 'Benoni membership only',
      otherMembership: 'Sandton membership remains active',
      reason: 'Pending FAIS attestation',
    },
    bookScope: 'team',
  },
  {
    id: 'admin-w-unused-invite',
    type: 'deletion',
    title: 'Deletion',
    customerLabel: 'Unused invitation',
    customerCategory: 'user',
    ownerId: ADMIN_DEMO_OWNERS.clinton.id,
    ownerLabel: ADMIN_DEMO_OWNERS.clinton.label,
    branch: 'Sandton',
    stages: stages('deletion'),
    currentStop: 1,
    nextAction: 'Check links',
    sample: true,
    sourceRef: { invitationId: 'inv-unused-01' },
    facts: { inboundRefs: '0', status: 'eligible unused' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-lerato',
    type: 'broker_onboarding',
    title: 'Broker onboarding',
    customerLabel: 'Lerato Molefe',
    customerCategory: 'user',
    ownerId: ADMIN_DEMO_OWNERS.thabo.id,
    ownerLabel: ADMIN_DEMO_OWNERS.thabo.label,
    branch: 'Sandton',
    stages: stages('broker_onboarding'),
    currentStop: 1,
    nextAction: 'Verify documents',
    sample: true,
    sourceRef: { personId: 'sample-lerato' },
    facts: { brokerage: 'Highveld Brokers', docs: 'Proof of appointment outstanding' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-pieter-deleg',
    type: 'admin_delegation',
    title: 'Admin delegation',
    customerLabel: 'Pieter Botha',
    customerCategory: 'user',
    ownerId: ADMIN_DEMO_OWNERS.clinton.id,
    ownerLabel: ADMIN_DEMO_OWNERS.clinton.label,
    branch: 'Sandton',
    stages: stages('admin_delegation'),
    currentStop: 0,
    nextAction: 'Confirm nomination',
    sample: true,
    sourceRef: { userId: 'user-pieter', authorityRoot: 'node-sandton' },
    facts: { authorityRoot: 'Sandton branch' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-ubuntu-transfer',
    type: 'client_transfer',
    title: 'Client transfer',
    customerLabel: 'Ubuntu Foods',
    customerCategory: 'business',
    ownerId: ADMIN_DEMO_OWNERS.thabo.id,
    ownerLabel: ADMIN_DEMO_OWNERS.thabo.label,
    branch: 'Sandton',
    stages: stages('client_transfer'),
    currentStop: 1,
    nextAction: 'Review',
    sample: true,
    sourceRef: { businessProfileId: 'sample-ubuntu' },
    facts: { fromBroker: 'Thabo Dlamini', toBroker: 'Ayanda Nkosi' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-sandton-team',
    type: 'team_setup',
    title: 'Team setup',
    customerLabel: 'Sandton Retail Team',
    customerCategory: 'team',
    ownerId: ADMIN_DEMO_OWNERS.clinton.id,
    ownerLabel: ADMIN_DEMO_OWNERS.clinton.label,
    branch: 'Sandton',
    stages: stages('team_setup'),
    currentStop: 0,
    nextAction: 'Appoint lead',
    sample: true,
    sourceRef: { teamId: 'team-sandton-retail' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-orphan-client',
    type: 'ownership_assignment',
    title: 'Ownership assignment',
    customerLabel: 'Unassigned person · Zanele Dube',
    customerCategory: 'individual',
    ownerId: ADMIN_DEMO_OWNERS.clinton.id,
    ownerLabel: ADMIN_DEMO_OWNERS.clinton.label,
    branch: undefined,
    stages: stages('ownership_assignment'),
    currentStop: 0,
    nextAction: 'Assign owning branch',
    sample: true,
    sourceRef: { personId: 'sample-zanele' },
    facts: { note: 'No owning branch — delegated access restricted until assigned' },
    bookScope: 'team',
  },
  {
    id: 'admin-w-yusuf-evidence',
    type: 'broker_onboarding',
    title: 'Evidence follow-up',
    customerLabel: 'Yusuf Khan · proof of appointment',
    customerCategory: 'user',
    ownerId: ADMIN_DEMO_OWNERS.naledi.id,
    ownerLabel: ADMIN_DEMO_OWNERS.naledi.label,
    branch: 'Benoni',
    stages: [
      { id: 'requested', label: 'Requested' },
      { id: 'received', label: 'Received' },
      { id: 'accepted', label: 'Accepted' },
    ],
    currentStop: 0,
    nextAction: 'Request documents',
    sample: true,
    parentWorkId: 'admin-w-yusuf',
    sourceRef: { personId: 'sample-yusuf', parentWorkId: 'admin-w-yusuf', docRequestId: 'docreq-yusuf-01' },
    facts: { required: 'yes', parentStop: 'Verified' },
    bookScope: 'team',
  },
]

/** In-memory store so Admin actions can mutate sample journeys without touching live data. */
let adminWorkStore: AdminWorkItem[] = ADMIN_WORK_DEMO.map((w) => ({ ...w, stages: w.stages.map((s) => ({ ...s })) }))

export function listAdminWork(scopeRoot: 'platform' | 'benoni' = 'platform'): AdminWorkItem[] {
  if (scopeRoot === 'platform') return adminWorkStore.map((w) => ({ ...w }))
  return adminWorkStore.filter((w) => !w.branch || w.branch === 'Benoni').map((w) => ({ ...w }))
}

export function getAdminWork(id: string): AdminWorkItem | undefined {
  return adminWorkStore.find((w) => w.id === id)
}

export function advanceAdminWork(id: string, opts?: { actor?: string }): AdminWorkItem | null {
  const idx = adminWorkStore.findIndex((w) => w.id === id)
  if (idx < 0) return null
  const item = { ...adminWorkStore[idx], stages: adminWorkStore[idx].stages.map((s) => ({ ...s })) }
  if (item.outcome) return item
  if (item.currentStop < item.stages.length - 1) {
    item.currentStop += 1
    if (item.currentStop === item.stages.length - 1) {
      item.nextAction = '—'
    } else {
      const def = ADMIN_WORK_TYPE_DEFS[item.type]
      item.nextAction = def?.defaultActions[0] ?? item.stages[item.currentStop]?.label
    }
  }
  item.facts = {
    ...item.facts,
    lastActor: opts?.actor ?? 'System Admin',
    lastTransitionAt: new Date().toISOString(),
  }
  adminWorkStore[idx] = item
  pushActivity({
    id: `act-${Date.now()}`,
    at: new Date().toISOString(),
    actor: opts?.actor ?? 'Clinton Reddy',
    action: `Advanced ${item.title} to ${item.stages[item.currentStop]?.label}`,
    recordLabel: item.customerLabel,
    workId: item.id,
    scope: item.branch ?? 'platform',
    sample: true,
  })
  return item
}

export function assignTeamBulk(ids: string[], teamLabel: string, actor: string): { ok: string[]; failed: string[] } {
  const ok: string[] = []
  const failed: string[] = []
  for (const id of ids) {
    const item = getAdminWork(id)
    if (!item || item.type !== 'broker_onboarding' || item.outcome || item.currentStop !== 2) {
      failed.push(id)
      continue
    }
    const advanced = advanceAdminWork(id, { actor })
    if (advanced) {
      const i = adminWorkStore.findIndex((w) => w.id === id)
      adminWorkStore[i] = {
        ...advanced,
        facts: { ...advanced.facts, team: teamLabel },
        nextAction: '—',
      }
      ok.push(id)
    } else failed.push(id)
  }
  return { ok, failed }
}

export function relatedForStop(item: AdminWorkItem, stageIndex: number): StopRelatedItem[] {
  const out: StopRelatedItem[] = []
  if (item.id === 'admin-w-yusuf' && stageIndex === 1) {
    out.push({
      id: 'docreq-yusuf-01',
      kind: 'evidence_request',
      label: 'Proof of appointment',
      required: true,
      status: 'open',
    })
    out.push({
      id: 'admin-w-yusuf-evidence',
      kind: 'child_work',
      label: 'Evidence follow-up (optional)',
      required: false,
      status: 'open',
      href: '/broker/admin?focus=c0000000-0000-4000-8000-00000000b00c',
    })
  }
  if (item.id === 'admin-w-naledi-deleg' && stageIndex === 1) {
    out.push({
      id: 'grant-preview-benoni',
      kind: 'authority_preview',
      label: 'Benoni + descendants (East Rand Team)',
      status: 'pending grant',
    })
  }
  if (item.parentWorkId) {
    out.push({
      id: item.parentWorkId,
      kind: 'parent_work',
      label: 'Parent work',
      href: `/broker/admin?focus=${item.parentWorkId}`,
    })
  }
  return out
}

export function historyForStop(item: AdminWorkItem, stageIndex: number): StopHistoryEntry[] {
  const entries: StopHistoryEntry[] = []
  for (let i = 0; i < Math.min(stageIndex, item.currentStop); i++) {
    entries.push({
      id: `${item.id}-h-${i}`,
      at: `2026-11-${10 + i}T09:00:00Z`,
      actor: item.ownerLabel,
      summary: `Completed ${item.stages[i]?.label}`,
      evidence: i === 1 && item.id === 'admin-w-yusuf' ? 'doc-version-1' : undefined,
    })
  }
  if (item.facts?.lastTransitionAt) {
    entries.push({
      id: `${item.id}-h-latest`,
      at: String(item.facts.lastTransitionAt),
      actor: String(item.facts.lastActor ?? item.ownerLabel),
      summary: `Moved to ${item.stages[item.currentStop]?.label}`,
    })
  }
  return entries
}

export const ADMIN_DIRECTORY_DEMO: AdminDirectoryRecord[] = [
  { id: 'org-east-rand', kind: 'brokerage', label: 'East Rand Cover', status: 'active', sample: true },
  { id: 'org-highveld', kind: 'brokerage', label: 'Highveld Brokers', status: 'active', sample: true },
  { id: 'branch-benoni', kind: 'branch', label: 'Benoni', brokerage: 'East Rand Cover', status: 'active', sample: true },
  { id: 'branch-sandton', kind: 'branch', label: 'Sandton', brokerage: 'Highveld Brokers', status: 'active', sample: true },
  {
    id: 'team-east-rand',
    kind: 'team',
    label: 'East Rand Team',
    branch: 'Benoni',
    brokerage: 'East Rand Cover',
    status: 'active',
    sample: true,
  },
  {
    id: 'user-yusuf',
    kind: 'broker',
    label: 'Yusuf Khan',
    branch: 'Benoni',
    status: 'invited',
    sample: true,
  },
  {
    id: 'user-sam',
    kind: 'user',
    label: 'Sam Jacobs (shared)',
    branch: 'Benoni',
    status: 'active',
    sample: true,
  },
  {
    id: 'mem-sam-benoni',
    kind: 'membership',
    label: 'Sam Jacobs · Benoni membership',
    branch: 'Benoni',
    status: 'active',
    sample: true,
  },
  {
    id: 'mem-sam-sandton',
    kind: 'membership',
    label: 'Sam Jacobs · Sandton membership',
    branch: 'Sandton',
    status: 'active',
    sample: true,
  },
  {
    id: 'client-mokoena',
    kind: 'client_business',
    label: 'Mokoena Logistics',
    branch: 'Benoni',
    status: 'active',
    ownerLabel: 'Ayanda Nkosi',
    sample: true,
  },
  {
    id: 'client-zanele',
    kind: 'client_individual',
    label: 'Zanele Dube',
    status: 'unassigned',
    needsOwnership: true,
    sample: true,
  },
]

export function listAdminDirectory(scopeRoot: 'platform' | 'benoni'): AdminDirectoryRecord[] {
  if (scopeRoot === 'platform') return ADMIN_DIRECTORY_DEMO
  return ADMIN_DIRECTORY_DEMO.filter((r) => !r.branch || r.branch === 'Benoni' || r.kind === 'brokerage')
}

let activityStore: AdminActivityEvent[] = [
  {
    id: 'act-1',
    at: '2026-11-20T08:15:00Z',
    actor: 'Clinton Reddy',
    action: 'Nominated Naledi Khumalo as Benoni System Admin',
    recordLabel: 'Naledi Khumalo',
    workId: 'admin-w-naledi-deleg',
    scope: 'Benoni',
    sample: true,
  },
  {
    id: 'act-2',
    at: '2026-11-21T10:00:00Z',
    actor: 'Naledi Khumalo',
    action: 'Invited Yusuf Khan to East Rand Team',
    recordLabel: 'Yusuf Khan',
    workId: 'admin-w-yusuf',
    scope: 'Benoni',
    sample: true,
  },
  {
    id: 'act-3',
    at: '2026-11-22T14:30:00Z',
    actor: 'Thabo Dlamini',
    action: 'Requested client transfer for Mokoena Logistics',
    recordLabel: 'Mokoena Logistics',
    workId: 'admin-w-mokoena',
    scope: 'Benoni',
    sample: true,
  },
]

function pushActivity(e: AdminActivityEvent) {
  activityStore = [e, ...activityStore]
}

export function listAdminActivity(scopeRoot: 'platform' | 'benoni'): AdminActivityEvent[] {
  if (scopeRoot === 'platform') return activityStore
  return activityStore.filter((e) => e.scope === 'Benoni' || e.scope === 'platform')
}

/** Idempotent grant for Naledi’s Confirm scope walkthrough. */
const grantedKeys = new Set<string>()

export function grantDelegation(workId: string, idempotencyKey: string, actor: string): { ok: boolean; duplicate: boolean; item?: AdminWorkItem } {
  if (grantedKeys.has(idempotencyKey)) {
    return { ok: true, duplicate: true, item: getAdminWork(workId) }
  }
  const item = getAdminWork(workId)
  if (!item || item.type !== 'admin_delegation') return { ok: false, duplicate: false }
  grantedKeys.add(idempotencyKey)
  const advanced = advanceAdminWork(workId, { actor })
  if (advanced) {
    const i = adminWorkStore.findIndex((w) => w.id === workId)
    adminWorkStore[i] = {
      ...advanced,
      currentStop: advanced.stages.length - 1,
      nextAction: '—',
      facts: { ...advanced.facts, grantId: `grant-${idempotencyKey}`, grantor: actor },
    }
  }
  return { ok: true, duplicate: false, item: getAdminWork(workId) }
}

export function resetAdminDemo() {
  adminWorkStore = ADMIN_WORK_DEMO.map((w) => ({ ...w, stages: w.stages.map((s) => ({ ...s })) }))
  grantedKeys.clear()
}
