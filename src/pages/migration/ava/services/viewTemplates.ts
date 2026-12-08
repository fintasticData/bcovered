import type { DataCategory } from '@/lib/supabase/category'
import type {
  ComparisonRule,
  DeskCaseRef,
  DeskTabUiState,
  PinnedCase,
  WorkspaceDefault,
  WorkspaceTemplate,
  WorkspaceTemplateDefinition,
} from '../types'
import { getActiveLayout, getActiveThemeId } from './renewalJourney'
import {
  loadPinsFromDb,
  loadTemplatesFromDb,
  persistPinnedCase,
  persistWorkspaceDefault,
  persistWorkspaceTemplate,
} from './viewDb'
import { isUuid } from './demoIds'

const TEMPLATE_KEY = 'bcovered_migration_ava_templates_v1'
const DEFAULT_KEY = 'bcovered_migration_ava_defaults_v1'
const PIN_KEY = 'bcovered_migration_ava_pins_v1'
const FAV_KEY = 'bcovered_migration_ava_favourites_v1'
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

function loadList<T>(key: string): T[] {
  try {
    const raw = storeGet(key)
    if (raw) return JSON.parse(raw) as T[]
  } catch {
    /* empty */
  }
  return []
}

function saveList<T>(key: string, list: T[]) {
  storeSet(key, JSON.stringify(list))
}

export const LOWEST_MONTHLY_MEETING_EXCESS: ComparisonRule = {
  id: 'rule-lowest-monthly-meeting-excess',
  ruleKey: 'highlight_lowest_monthly_among_comparable_meeting_requested_basic_excess',
  fieldBindings: {
    monthlyPremium: 'monthly_premium',
    basicExcess: 'basic_excess',
    requestedBasicExcess: 'requested_basic_excess',
    excessType: 'basic',
    frequency: 'monthly',
  },
  qualifyMissingTerms: true,
}

/** Strip case/chat/doc literals when deriving a reusable template. */
export function extractReusableTemplate(args: {
  name: string
  purpose: string
  roleKey: string
  taskKey: string
  ownerUserId: string
  tenantId: string
  ownerScope?: 'personal' | 'brokerage'
  requestAboveQuotes?: boolean
  dataCategory?: DataCategory
}): WorkspaceTemplate {
  const layout = getActiveLayout()
  const definition: WorkspaceTemplateDefinition = {
    componentTypes: ['renewals_call_grid', 'quote_alternatives', 'renewal_call_view', 'broker_task_card'],
    parameterisedSources: [
      { key: 'call_queue', sourceType: 'renewals.needs_call' },
      { key: 'selected_renewal', sourceType: 'renewal.selected' },
      { key: 'requested_basic_excess', sourceType: 'renewal.requested_basic_excess' },
      { key: 'returned_offers', sourceType: 'quotes.alternatives' },
    ],
    layout: {
      panels: layout.panels.map((p) => ({ id: p.id, width: p.width, order: p.order })),
      highlightFields: [...layout.highlightFields],
      requestAboveQuotes: args.requestAboveQuotes ?? true,
    },
    comparisonRules: [{ ...LOWEST_MONTHLY_MEETING_EXCESS }],
    themeRef: getActiveThemeId(),
    allowedActions: ['ava.quotes.alternatives_for_renewal', 'ava.offers.prepare', 'appearance.patch_layout'],
    fieldRules: {
      highlightStrategy: LOWEST_MONTHLY_MEETING_EXCESS.ruleKey,
    },
  }
  const now = new Date().toISOString()
  const template: WorkspaceTemplate = {
    id: crypto.randomUUID(),
    name: args.name,
    purpose: args.purpose,
    roleKey: args.roleKey,
    taskKey: args.taskKey,
    ownerScope: args.ownerScope ?? 'personal',
    ownerUserId: args.ownerUserId,
    tenantId: args.tenantId,
    version: 1,
    publishedAt: null,
    definition,
    dataCategory: args.dataCategory ?? 'sample',
    createdAt: now,
    updatedAt: now,
  }
  const list = loadList<WorkspaceTemplate>(TEMPLATE_KEY)
  list.push(template)
  saveList(TEMPLATE_KEY, list)
  // Demo + live: mirror to Supabase (sample rows allowed for Demo users)
  void persistWorkspaceTemplate(template, args.dataCategory ?? 'sample')
  return template
}

export function saveReusableView(args: {
  name: string
  ownerUserId: string
  tenantId: string
  roleKey?: string
  taskKey?: string
}): WorkspaceTemplate {
  return extractReusableTemplate({
    name: args.name,
    purpose: 'motor_renewal_call',
    roleKey: args.roleKey ?? 'broker',
    taskKey: args.taskKey ?? 'motor_renewal_review',
    ownerUserId: args.ownerUserId,
    tenantId: args.tenantId,
    ownerScope: 'personal',
  })
}

export function listTemplates(tenantId?: string): WorkspaceTemplate[] {
  const list = loadList<WorkspaceTemplate>(TEMPLATE_KEY)
  return tenantId ? list.filter((t) => t.tenantId === tenantId || t.ownerScope === 'personal') : list
}

export function getTemplate(id: string): WorkspaceTemplate | undefined {
  return loadList<WorkspaceTemplate>(TEMPLATE_KEY).find((t) => t.id === id)
}

export function patchTemplate(id: string, patch: Partial<WorkspaceTemplate>): WorkspaceTemplate | null {
  const list = loadList<WorkspaceTemplate>(TEMPLATE_KEY)
  const idx = list.findIndex((t) => t.id === id)
  if (idx < 0) return null
  list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() }
  saveList(TEMPLATE_KEY, list)
  void persistWorkspaceTemplate(list[idx], list[idx].dataCategory)
  return list[idx]
}

/** Apply template against a fresh authorised client — never copies prior case literals. */
export function applyWorkspaceTemplate(template: WorkspaceTemplate, clientId: string) {
  const def = template.definition
  return {
    templateId: template.id,
    version: template.version,
    clientId,
    layout: def.layout,
    comparisonRules: def.comparisonRules,
    componentTypes: def.componentTypes,
    themeRef: def.themeRef,
    /** Bindings resolved at apply time from the live client, not stored literals. */
    bindings: {
      selected_renewal: clientId,
      requested_basic_excess: '{{client.requested_basic_excess}}',
      returned_offers: '{{client.offers}}',
    },
  }
}

export function setWorkspaceDefault(args: {
  roleKey: string
  taskKey: string
  ownerScope: 'personal' | 'brokerage' | 'built_in'
  ownerUserId: string | null
  tenantId: string
  templateId: string
  templateVersion: number
}): WorkspaceDefault {
  const row: WorkspaceDefault = {
    id: crypto.randomUUID(),
    roleKey: args.roleKey,
    taskKey: args.taskKey,
    ownerScope: args.ownerScope,
    ownerUserId: args.ownerUserId,
    tenantId: args.tenantId,
    templateId: args.templateId,
    templateVersion: args.templateVersion,
    createdAt: new Date().toISOString(),
  }
  const list = loadList<WorkspaceDefault>(DEFAULT_KEY).filter(
    (d) =>
      !(
        d.roleKey === args.roleKey &&
        d.taskKey === args.taskKey &&
        d.ownerScope === args.ownerScope &&
        d.tenantId === args.tenantId &&
        (args.ownerScope !== 'personal' || d.ownerUserId === args.ownerUserId)
      ),
  )
  list.push(row)
  saveList(DEFAULT_KEY, list)
  void persistWorkspaceDefault(row)
  return row
}

export function resolveDefaultTemplate(args: {
  roleKey: string
  taskKey: string
  userId: string
  tenantId: string
  explicitTemplateId?: string | null
}): { template: WorkspaceTemplate; source: 'explicit' | 'personal' | 'brokerage' | 'built_in' } | null {
  if (args.explicitTemplateId) {
    const t = getTemplate(args.explicitTemplateId)
    if (t) return { template: t, source: 'explicit' }
  }
  const defaults = loadList<WorkspaceDefault>(DEFAULT_KEY)
  const personal = defaults.find(
    (d) =>
      d.ownerScope === 'personal' &&
      d.ownerUserId === args.userId &&
      d.roleKey === args.roleKey &&
      d.taskKey === args.taskKey &&
      d.tenantId === args.tenantId,
  )
  if (personal) {
    const t = getTemplate(personal.templateId)
    if (t) return { template: t, source: 'personal' }
  }
  const brokerage = defaults.find(
    (d) =>
      d.ownerScope === 'brokerage' &&
      d.roleKey === args.roleKey &&
      d.taskKey === args.taskKey &&
      d.tenantId === args.tenantId,
  )
  if (brokerage) {
    const t = getTemplate(brokerage.templateId)
    if (t) return { template: t, source: 'brokerage' }
  }
  const builtIn = listTemplates(args.tenantId).find((t) => t.taskKey === args.taskKey && t.publishedAt)
  if (builtIn) return { template: builtIn, source: 'built_in' }
  return null
}

export function pinCase(args: {
  userId: string
  tenantId: string
  environment: string
  caseRef: DeskCaseRef
  queueRef?: string | null
  uiState?: DeskTabUiState
}): PinnedCase {
  const pin: PinnedCase = {
    id: crypto.randomUUID(),
    userId: args.userId,
    tenantId: args.tenantId,
    environment: args.environment,
    caseRef: args.caseRef,
    queueRef: args.queueRef ?? null,
    uiState: args.uiState ?? {},
    createdAt: new Date().toISOString(),
  }
  const list = loadList<PinnedCase>(PIN_KEY).filter((p) => !(p.userId === args.userId && p.caseRef.id === args.caseRef.id))
  list.unshift(pin)
  saveList(PIN_KEY, list.slice(0, 30))
  void persistPinnedCase(pin, 'sample')
  return pin
}

export function listPins(userId: string): PinnedCase[] {
  return loadList<PinnedCase>(PIN_KEY).filter((p) => p.userId === userId)
}

export function addFavourite(templateId: string, userId: string) {
  const list = loadList<{ templateId: string; userId: string }>(FAV_KEY)
  if (!list.some((f) => f.templateId === templateId && f.userId === userId)) {
    list.push({ templateId, userId })
    saveList(FAV_KEY, list)
  }
}

export function listFavourites(userId: string): WorkspaceTemplate[] {
  const favs = loadList<{ templateId: string; userId: string }>(FAV_KEY).filter((f) => f.userId === userId)
  return favs.map((f) => getTemplate(f.templateId)).filter(Boolean) as WorkspaceTemplate[]
}

export function useSessionArrangement(templateId: string) {
  return { sessionTemplateId: templateId, advanceQueue: true }
}

/** Guard: template definition must not contain case literals. */
export function assertTemplateClean(definition: WorkspaceTemplateDefinition): string[] {
  const blob = JSON.stringify(definition)
  const leaks: string[] = []
  for (const needle of ['renewal-polo-naidoo', 'client-priya', 'option-a', 'POL-MOT', 'Keep my basic']) {
    if (blob.includes(needle)) leaks.push(needle)
  }
  return leaks
}

/** Pull Demo/DB templates + pins into local mirrors so Ava can resolve offline after hydrate. */
export async function hydrateViewsFromDatabase(args: { tenantId: string; userId: string; category?: DataCategory }) {
  if (!isUuid(args.tenantId) || !isUuid(args.userId)) return { templates: 0, pins: 0 }
  const [remoteTemplates, remotePins] = await Promise.all([
    loadTemplatesFromDb(args.tenantId, args.category ?? 'sample'),
    loadPinsFromDb(args.userId),
  ])
  if (remoteTemplates.length) {
    const local = loadList<WorkspaceTemplate>(TEMPLATE_KEY)
    const byId = new Map(local.map((t) => [t.id, t]))
    for (const t of remoteTemplates) byId.set(t.id, t)
    saveList(TEMPLATE_KEY, [...byId.values()])
  }
  if (remotePins.length) {
    const local = loadList<PinnedCase>(PIN_KEY)
    const byId = new Map(local.map((p) => [p.id, p]))
    for (const p of remotePins) byId.set(p.id, p)
    saveList(PIN_KEY, [...byId.values()])
  }
  return { templates: remoteTemplates.length, pins: remotePins.length }
}

export function resetViewTemplatesForTests() {
  ;[TEMPLATE_KEY, DEFAULT_KEY, PIN_KEY, FAV_KEY].forEach((k) => {
    memory.delete(k)
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
  })
}
