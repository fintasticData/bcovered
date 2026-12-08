import type { DataCategory } from '@/lib/supabase/category'
import type { WorkspaceTemplate, WorkspaceTemplateDefinition } from '../types'
import {
  LOWEST_MONTHLY_MEETING_EXCESS,
  extractReusableTemplate,
  listTemplates,
  patchTemplate,
  setWorkspaceDefault,
} from './viewTemplates'

const PACK_KEY = 'bcovered_migration_ava_packs_v1'
const DEMO_KEY = 'bcovered_migration_ava_demos_v1'
const memory = new Map<string, string>()

function storeGet(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(key)
  } catch {
    /* memory */
  }
  return memory.get(key) ?? null
}

function storeSet(key: string, value: string) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value)
      return
    }
  } catch {
    /* memory */
  }
  memory.set(key, value)
}

export interface DemoDataset {
  id: string
  version: number
  seed: string
  scenario: string
  label: string
  startingState: Record<string, unknown>
  expectedDecision: string
  progress: string[]
  createdAt: string
}

export interface StarterPackDraft {
  id: string
  tenantId: string
  ownerUserId: string
  status: 'draft' | 'published'
  version: number
  publishKey: string
  suggestedDefaultTaskKey: string
  templates: WorkspaceTemplate[]
  demos: DemoDataset[]
  createdAt: string
  updatedAt: string
  publishedAt: string | null
  dataCategory: DataCategory
}

function loadPacks(): StarterPackDraft[] {
  try {
    const raw = storeGet(PACK_KEY)
    if (raw) return JSON.parse(raw) as StarterPackDraft[]
  } catch {
    /* empty */
  }
  return []
}

function savePacks(list: StarterPackDraft[]) {
  storeSet(PACK_KEY, JSON.stringify(list))
}

function baseDefinition(extra?: Partial<WorkspaceTemplateDefinition>): WorkspaceTemplateDefinition {
  return {
    componentTypes: ['renewals_call_grid', 'quote_alternatives', 'renewal_call_view'],
    parameterisedSources: [
      { key: 'call_queue', sourceType: 'renewals.needs_call' },
      { key: 'selected_renewal', sourceType: 'renewal.selected' },
    ],
    layout: {
      panels: [
        { id: 'request', width: 'medium', order: 0 },
        { id: 'renewal_offer', width: 'wide', order: 1 },
      ],
      highlightFields: ['basicExcess'],
      requestAboveQuotes: true,
    },
    comparisonRules: [{ ...LOWEST_MONTHLY_MEETING_EXCESS }],
    themeRef: null,
    allowedActions: ['ava.renewals.needs_call', 'ava.quotes.alternatives_for_renewal'],
    ...extra,
  }
}

function makeDemo(scenario: string, seed: string, expectedDecision: string): DemoDataset {
  return {
    id: crypto.randomUUID(),
    version: 1,
    seed,
    scenario,
    label: `Demo · ${scenario}`,
    startingState: { seed, scenario },
    expectedDecision,
    progress: ['open', 'decide', 'act'],
    createdAt: new Date().toISOString(),
  }
}

export function buildStarterPackDraft(args: {
  tenantId: string
  ownerUserId: string
  instruction?: string
  demoMode?: 'default' | 'surprise' | 'free_text'
  freeText?: string
  dataCategory?: DataCategory
}): StarterPackDraft {
  const seed =
    args.demoMode === 'default' || !args.demoMode
      ? 'sa-brokerage-5-default-v1'
      : args.demoMode === 'surprise'
        ? `surprise-${crypto.randomUUID().slice(0, 8)}`
        : `free-${(args.freeText ?? 'custom').slice(0, 24)}`
  const now = new Date().toISOString()
  const morning = extractReusableTemplate({
    name: 'Morning call list',
    purpose: 'Choose whom to call first',
    roleKey: 'broker',
    taskKey: 'morning_call_list',
    ownerUserId: args.ownerUserId,
    tenantId: args.tenantId,
    ownerScope: 'brokerage',
  })
  morning.definition = baseDefinition({
    componentTypes: ['renewals_call_grid', 'broker_task_card'],
    allowedActions: ['ava.renewals.needs_call', 'desk.open_case', 'desk.split'],
  })

  const renewal = extractReusableTemplate({
    name: 'Motor renewal review',
    purpose: 'Find cheapest comparable offer meeting requested excess',
    roleKey: 'broker',
    taskKey: 'motor_renewal_review',
    ownerUserId: args.ownerUserId,
    tenantId: args.tenantId,
    ownerScope: 'brokerage',
    requestAboveQuotes: true,
  })
  renewal.definition = baseDefinition({
    componentTypes: ['renewal_comparison', 'quote_alternatives', 'offer_approval', 'offer_receipt'],
    allowedActions: ['ava.quotes.alternatives_for_renewal', 'ava.offers.prepare', 'ava.offers.send_for_decision'],
  })

  const claims = extractReusableTemplate({
    name: 'Claims follow-up',
    purpose: 'Distinguish evidence wait vs insurer wait',
    roleKey: 'broker',
    taskKey: 'claims_followup',
    ownerUserId: args.ownerUserId,
    tenantId: args.tenantId,
    ownerScope: 'brokerage',
  })
  claims.definition = {
    componentTypes: ['claims_followup_grid'],
    parameterisedSources: [{ key: 'claims_queue', sourceType: 'claims.followups' }],
    layout: { panels: [{ id: 'claims', width: 'wide', order: 0 }], highlightFields: ['missingItem'] },
    comparisonRules: [],
    themeRef: null,
    allowedActions: ['ava.claims.followup_list', 'tasks.create'],
  }

  const demos = [
    makeDemo('morning_call_list', seed, 'Choose whom to call first from excess change, expiring offer, missing info'),
    makeDemo('motor_renewal_review', seed, 'Highlight lowest monthly meeting requested excess or show gap'),
    makeDemo('claims_followup', seed, 'Show missing item and responsible party'),
  ]

  const pack: StarterPackDraft = {
    id: crypto.randomUUID(),
    tenantId: args.tenantId,
    ownerUserId: args.ownerUserId,
    status: 'draft',
    version: 1,
    publishKey: `pack:${args.tenantId}:sa-5-person`,
    suggestedDefaultTaskKey: 'morning_call_list',
    templates: [morning, renewal, claims],
    demos,
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
    dataCategory: args.dataCategory ?? 'sample',
  }
  const list = loadPacks()
  list.push(pack)
  savePacks(list)
  storeSet(DEMO_KEY, JSON.stringify(demos))
  return pack
}

export function patchStarterPack(packId: string, patch: { requestAboveQuotes?: boolean; addNoMatchCase?: boolean }) {
  const list = loadPacks()
  const idx = list.findIndex((p) => p.id === packId)
  if (idx < 0) return null
  const pack = list[idx]
  if (patch.requestAboveQuotes != null) {
    pack.templates = pack.templates.map((t) =>
      t.taskKey === 'motor_renewal_review'
        ? {
            ...t,
            definition: {
              ...t.definition,
              layout: { ...t.definition.layout, requestAboveQuotes: patch.requestAboveQuotes },
            },
            updatedAt: new Date().toISOString(),
          }
        : t,
    )
  }
  if (patch.addNoMatchCase) {
    pack.demos = pack.demos.map((d) =>
      d.scenario === 'motor_renewal_review'
        ? { ...d, startingState: { ...d.startingState, includeNoMatchCase: true } }
        : d,
    )
  }
  pack.updatedAt = new Date().toISOString()
  list[idx] = pack
  savePacks(list)
  return pack
}

/** Idempotent publish by publishKey + version intent. */
export function publishStarterPack(packId: string, actorUserId: string): StarterPackDraft | { error: string } {
  const list = loadPacks()
  const pack = list.find((p) => p.id === packId)
  if (!pack) return { error: 'Pack not found' }
  if (pack.ownerUserId !== actorUserId && pack.status === 'draft') {
    /* allow same publish retry */
  }
  const existing = list.find((p) => p.publishKey === pack.publishKey && p.status === 'published' && p.version === pack.version)
  if (existing && existing.id !== pack.id) return existing
  if (pack.status === 'published') return pack
  pack.status = 'published'
  pack.publishedAt = new Date().toISOString()
  pack.templates = pack.templates.map((t) => ({ ...t, publishedAt: pack.publishedAt, version: pack.version }))
  pack.updatedAt = pack.publishedAt
  savePacks(list)
  return pack
}

export function listPublishedStarterPacks(tenantId: string): StarterPackDraft[] {
  return loadPacks().filter((p) => p.status === 'published' && p.tenantId === tenantId)
}

export function listDraftStarterPacks(tenantId: string): StarterPackDraft[] {
  return loadPacks()
    .filter((p) => p.status === 'draft' && p.tenantId === tenantId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function getStarterPack(id: string, tenantId?: string): StarterPackDraft | null {
  const pack = loadPacks().find((p) => p.id === id)
  if (!pack) return null
  if (tenantId && pack.tenantId !== tenantId) return null
  return pack
}

export function setPackAsBrokerageDefault(packId: string, tenantId: string, actorUserId: string) {
  const pack = getStarterPack(packId, tenantId)
  if (!pack || pack.status !== 'published') return { ok: false as const, error: 'Published pack required' }
  const morning = pack.templates.find((t) => t.taskKey === 'morning_call_list')
  if (!morning) return { ok: false as const, error: 'Morning call list missing' }
  const def = setWorkspaceDefault({
    roleKey: 'broker',
    taskKey: 'morning_call_list',
    ownerScope: 'brokerage',
    ownerUserId: actorUserId,
    tenantId,
    templateId: morning.id,
    templateVersion: morning.version,
  })
  return { ok: true as const, default: def, template: morning }
}

export function startDemoRun(datasetId: string) {
  const demos = (() => {
    try {
      const raw = storeGet(DEMO_KEY)
      if (raw) return JSON.parse(raw) as DemoDataset[]
    } catch {
      /* empty */
    }
    return [] as DemoDataset[]
  })()
  const dataset = demos.find((d) => d.id === datasetId) ?? demos[0]
  if (!dataset) return { ok: false as const, error: 'Demo dataset missing' }
  return {
    ok: true as const,
    runId: crypto.randomUUID(),
    dataset,
    adapter: 'simulated' as const,
    label: 'Simulated demo adapter',
  }
}

export function claimsFollowupFixture() {
  return {
    rows: [
      {
        id: 'claim-awaiting-client',
        clientName: 'Nomsa Dube',
        status: 'awaiting_client_evidence',
        missingItem: 'Photos of damage',
        responsibleParty: 'Client',
        nextAction: 'Request evidence',
      },
      {
        id: 'claim-awaiting-insurer',
        clientName: 'Pieter Botha',
        status: 'awaiting_insurer',
        missingItem: 'Assessor report',
        responsibleParty: 'Insurer',
        nextAction: 'Follow up with insurer',
      },
    ],
    capabilityAvailable: false,
    unavailableAction: 'tasks.create',
    label: 'Demo sample — claims follow-up',
  }
}

export function resetStarterPacksForTests() {
  ;[PACK_KEY, DEMO_KEY].forEach((k) => {
    memory.delete(k)
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
  })
}

/** Seven short-term insurance catalogue entries — idempotent by taskKey. */
export const STI_TEMPLATE_CATALOGUE = [
  {
    taskKey: 'lead_followups',
    name: 'Lead follow-ups',
    purpose: 'Stage, owner, next contact, due date',
    componentTypes: ['leads_followup_grid'] as const,
    allowedActions: ['ava.workspace.open_view', 'ava.leads.followup_list'],
    exampleIntent: 'I want a lead oriented view',
    firstAction: 'Select Due today and inspect the next task',
    emptyState: 'No leads in this scope — Clear filters or Change scope',
  },
  {
    taskKey: 'motor_renewals',
    name: 'Motor renewals',
    purpose: 'Due queue plus current and proposed terms',
    componentTypes: ['renewals_call_grid', 'quote_alternatives'] as const,
    allowedActions: ['ava.renewals.needs_call', 'ava.quotes.alternatives_for_renewal'],
    exampleIntent: 'Which renewals need a call today?',
    firstAction: 'Find an option meeting Priya’s basic excess',
    emptyState: 'No renewals due — change due window',
  },
  {
    taskKey: 'quote_comparison',
    name: 'Quote comparison',
    purpose: 'Comparable premium, basic excess, benefits and conditions',
    componentTypes: ['quote_alternatives', 'renewal_comparison'] as const,
    allowedActions: ['ava.quotes.alternatives_for_renewal', 'ava.offers.prepare'],
    exampleIntent: 'Compare eligible offers',
    firstAction: 'Compare eligible offers and prepare one for the client',
    emptyState: 'Select a renewal or lead with terms available',
  },
  {
    taskKey: 'claims_followup',
    name: 'Claims follow-up',
    purpose: 'Stage, missing evidence, responsible party and age',
    componentTypes: ['claims_followup_grid'] as const,
    allowedActions: ['ava.claims.followup_list'],
    exampleIntent: 'Claims awaiting evidence',
    firstAction: 'Distinguish client evidence from insurer response',
    emptyState: 'No claims waiting — check filters',
  },
  {
    taskKey: 'policy_endorsements',
    name: 'Policy changes / endorsements',
    purpose: 'Requested change, affected item, effective date and approval state',
    componentTypes: ['endorsements_grid'] as const,
    allowedActions: ['ava.workspace.open_view'],
    exampleIntent: 'Review a laptop addition',
    firstAction: 'Review a laptop addition and prepare a change draft',
    emptyState: 'No endorsement requests — write action labelled unavailable until connected',
  },
  {
    taskKey: 'documents_proof',
    name: 'Documents / proof of cover',
    purpose: 'Relevant policy, document type, validity and status',
    componentTypes: ['documents_grid'] as const,
    allowedActions: ['ava.workspace.open_view'],
    exampleIntent: 'Retrieve an authorised schedule',
    firstAction: 'Retrieve an authorised schedule or prepare a document request',
    emptyState: 'No documents in scope',
  },
  {
    taskKey: 'item_valuations',
    name: 'Item valuations',
    purpose: 'Insured amount, evidence date and review status',
    componentTypes: ['valuations_grid'] as const,
    allowedActions: ['ava.workspace.open_view'],
    exampleIntent: 'Items needing valuation evidence',
    firstAction: 'Select items needing evidence and prepare a review',
    emptyState: 'No valuations awaiting review',
  },
] as const

export function seedSevenStiTemplates(args: { tenantId: string; ownerUserId: string; dataCategory?: DataCategory }): WorkspaceTemplate[] {
  const existing = listTemplates(args.tenantId)
  const out: WorkspaceTemplate[] = []
  for (const entry of STI_TEMPLATE_CATALOGUE) {
    const found = existing.find((t) => t.taskKey === entry.taskKey && t.ownerScope === 'brokerage')
    if (found) {
      out.push(found)
      continue
    }
    const created = extractReusableTemplate({
      name: entry.name,
      purpose: entry.purpose,
      roleKey: 'broker',
      taskKey: entry.taskKey,
      ownerUserId: args.ownerUserId,
      tenantId: args.tenantId,
      ownerScope: 'brokerage',
      dataCategory: args.dataCategory ?? 'sample',
    })
    const patched = patchTemplate(created.id, {
      definition: {
        ...created.definition,
        componentTypes: [...entry.componentTypes],
        allowedActions: [...entry.allowedActions],
        parameterisedSources: [{ key: entry.taskKey, sourceType: entry.taskKey }],
      },
    })
    out.push(patched ?? created)
  }
  return out
}

export function endorsementsFixture() {
  return {
    rows: [
      {
        id: 'end-laptop',
        title: 'Laptop addition — Priya Naidoo',
        detail: 'Effective on approval · household contents',
        status: 'pending_review',
      },
    ],
    emptyMessage: 'No endorsement requests',
    writeAvailable: false,
    unavailableAction: 'endorsement.prepare_draft',
  }
}

export function documentsFixture() {
  return {
    rows: [
      {
        id: 'doc-schedule',
        title: 'Motor schedule — VW Polo',
        detail: 'Proof of cover · valid',
        status: 'available',
      },
    ],
    emptyMessage: 'No documents in scope',
  }
}

export function valuationsFixture() {
  return {
    rows: [
      {
        id: 'val-jewellery',
        title: 'Jewellery set',
        detail: 'Evidence date overdue · review status open',
        status: 'needs_evidence',
      },
    ],
    emptyMessage: 'No valuations awaiting review',
  }
}
