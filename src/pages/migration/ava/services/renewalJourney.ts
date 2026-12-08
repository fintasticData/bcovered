import {
  NEEDS_CALL_ROWS,
  POLO_ALTERNATIVES,
  POLO_RENEWAL,
  comparePolo,
  zar,
  type PoloRenewalFixture,
  type QuoteAlternative,
} from '../fixtures/poloRenewal'
import {
  dismissOfferApproval,
  dispatchOffer,
  loadCase,
  prepareOfferDraft,
  resetCaseStoreForTests,
  seedQuoteOffers,
  upsertBrokerTask,
  type RenewalOfferDraft,
  type RenewalOfferDelivery,
} from './caseStore'

const FIXTURE_KEY = 'bcovered_migration_polo_fixture_v1'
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

function loadFixture(): PoloRenewalFixture {
  const c = loadCase()
  const base = (() => {
    try {
      const raw = storeGet(FIXTURE_KEY)
      if (raw) return JSON.parse(raw) as PoloRenewalFixture
    } catch {
      /* default */
    }
    return { ...POLO_RENEWAL }
  })()
  return {
    ...base,
    requestedExcess: c.task?.requested_basic_excess ?? base.requestedExcess,
    taskId: c.task?.id ?? base.taskId,
    customerRequestText: c.task?.original_request ?? base.customerRequestText,
    assignedBrokerName: c.task?.assigned_broker_name ?? base.assignedBrokerName,
    assignedBrokerId: c.task?.assigned_broker_id ?? base.assignedBrokerId,
  }
}

function saveFixture(f: PoloRenewalFixture) {
  storeSet(FIXTURE_KEY, JSON.stringify(f))
}

export function resetPoloJourneyForTests() {
  resetCaseStoreForTests()
  ;[FIXTURE_KEY, 'bcovered_migration_renewal_views_v1', 'bcovered_migration_active_theme_v1', 'bcovered_migration_active_layout_v1'].forEach((k) => {
    memory.delete(k)
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
  })
}

export function compareMotorRenewal(vehicleHint?: string) {
  const fixture = loadFixture()
  if (vehicleHint && !/polo/i.test(vehicleHint) && !/polo/i.test(fixture.vehicleLabel)) {
    return { ok: false as const, error: 'No matching vehicle for that description in the sample book.' }
  }
  const cmp = comparePolo(fixture)
  return {
    ok: true as const,
    ...cmp,
    mode: 'current_vs_renewal' as const,
    columns: [
      { id: 'current', label: 'Current', terms: fixture.current },
      { id: 'renewal', label: 'Renewal', terms: fixture.offer },
    ],
    documentLinks: [
      { id: 'current_schedule', label: 'Current schedule', href: '#demo-current-schedule' },
      { id: 'renewal_offer', label: 'Renewal offer', href: '#demo-renewal-offer' },
    ],
    narrative: [
      `Your renewal costs ${zar(cmp.premiumDelta)} more each month.`,
      `Your basic excess also goes up by ${zar(cmp.excessDelta)}.`,
      cmp.insurerReasonAbsent ? 'The insurer hasn’t given a reason for the increase.' : `Insurer reason: ${fixture.offer.insurerReason}`,
    ].join(' '),
  }
}

function premiumLabel(delta: number) {
  if (delta === 0) return 'unchanged'
  const sign = delta > 0 ? '+' : ''
  return `${sign}${zar(delta)}`
}

/** Idempotent: same logical request reuses the same task id. */
export function requestBrokerOption(args: {
  renewalId: string
  requestedExcess: number
  premiumCeiling?: number | null
  originalRequest: string
  organisationId?: string
  correlationId?: string | null
}): { ok: true; taskId: string; reused: boolean; fixture: PoloRenewalFixture; status: string; assignedBroker: string } | { ok: false; error: string } {
  const fixture = loadFixture()
  if (args.renewalId !== fixture.renewalId && args.renewalId !== 'this' && args.renewalId !== fixture.id) {
    return { ok: false, error: 'Renewal not in scope for this sample journey.' }
  }
  const result = upsertBrokerTask({
    renewalId: fixture.renewalId,
    requestedExcess: args.requestedExcess,
    premiumCeiling: args.premiumCeiling,
    originalRequest: args.originalRequest,
    organisationId: args.organisationId,
    correlationId: args.correlationId,
  })
  if (!result.ok) return result
  const next: PoloRenewalFixture = {
    ...fixture,
    requestedExcess: args.requestedExcess,
    taskId: result.task.id,
    customerRequestText: args.originalRequest,
    assignedBrokerName: result.task.assigned_broker_name,
    assignedBrokerId: result.task.assigned_broker_id,
  }
  saveFixture(next)
  return {
    ok: true,
    taskId: result.task.id,
    reused: result.reused,
    fixture: next,
    status: result.task.status,
    assignedBroker: result.task.assigned_broker_name,
  }
}

export function listNeedsCallToday() {
  const fixture = loadFixture()
  const c = loadCase()
  const rows = NEEDS_CALL_ROWS.map((r) =>
    r.isPolo
      ? {
          ...r,
          reason: c.task ? 'Basic excess increased' : r.reason,
          nextAction: c.task ? 'Find alternatives' : r.nextAction,
          customerRequestText: c.task
            ? c.task.original_request.includes('Keep')
              ? c.task.original_request
              : `Keep my basic excess at R${c.task.requested_basic_excess.toLocaleString('en-ZA')}.`
            : fixture.customerRequestText,
        }
      : r,
  )
  return { rows, label: 'Demo sample — broker renewals needing a call', fixture, task: c.task }
}

export function alternativesForRenewal(args: {
  renewalId: string
  basicExcess: number
  organisationId?: string
  correlationId?: string | null
  themeId?: string | null
  highlightExcess?: boolean
}):
  | {
      ok: true
      matches: QuoteAlternative[]
      alternatives: QuoteAlternative[]
      unknown: QuoteAlternative[]
      all: QuoteAlternative[]
      mode: 'multi_offer'
      highlightExcess: boolean
      themeId: string | null
      renewalTerms: typeof POLO_RENEWAL.offer
      fixture: PoloRenewalFixture
    }
  | { ok: false; error: string } {
  const fixture = loadFixture()
  if (args.renewalId !== fixture.id && args.renewalId !== fixture.renewalId) {
    return { ok: false, error: 'Selected renewal is not available.' }
  }
  seedQuoteOffers(fixture.renewalId, args.correlationId)
  const all = POLO_ALTERNATIVES.map((a) => ({
    ...a,
    match: a.basicExcess === args.basicExcess && a.status === 'ready' ? ('match' as const) : a.match,
  }))
  return {
    ok: true,
    matches: all.filter((a) => a.match === 'match' && a.status === 'ready'),
    alternatives: all.filter((a) => a.match === 'alternative'),
    unknown: all.filter((a) => a.match === 'unknown' || a.status !== 'ready'),
    all,
    mode: 'multi_offer',
    highlightExcess: args.highlightExcess ?? true,
    themeId: args.themeId ?? null,
    renewalTerms: fixture.offer,
    fixture,
  }
}

export function prepareOptionForClient(args: {
  renewalId: string
  offerId: string
  preparedBy: string
  organisationId?: string
  correlationId?: string | null
}): { ok: true; draft: RenewalOfferDraft } | { ok: false; error: string } {
  return prepareOfferDraft(args)
}

export function dismissPreparedOffer() {
  return dismissOfferApproval()
}

export function sendOptionForDecision(args: {
  renewalId: string
  organisationId?: string
  correlationId?: string | null
  actorBrokerageOk?: boolean
}): { ok: true; delivery: RenewalOfferDelivery; draft: RenewalOfferDraft } | { ok: false; error: string } {
  return dispatchOffer(args)
}

export function getPoloFixture() {
  return loadFixture()
}

export function getCaseSnapshot() {
  return loadCase()
}

const VIEW_KEY = 'bcovered_migration_renewal_views_v1'
const ACTIVE_THEME_KEY = 'bcovered_migration_active_theme_v1'
const ACTIVE_LAYOUT_KEY = 'bcovered_migration_active_layout_v1'

export type PanelWidth = 'narrow' | 'medium' | 'wide'

export interface ActiveLayout {
  themeId: string | null
  panels: Array<{ id: 'current_cover' | 'renewal_offer' | 'option_a' | 'option_b'; width: PanelWidth; order: number }>
  highlightFields: string[]
}

export function getActiveLayout(): ActiveLayout {
  try {
    const raw = storeGet(ACTIVE_LAYOUT_KEY)
    if (raw) return JSON.parse(raw) as ActiveLayout
  } catch {
    /* default */
  }
  return {
    themeId: null,
    panels: [
      { id: 'current_cover', width: 'medium', order: 0 },
      { id: 'renewal_offer', width: 'medium', order: 1 },
    ],
    highlightFields: [],
  }
}

export function setActiveTheme(themeId: string) {
  storeSet(ACTIVE_THEME_KEY, themeId)
  const layout = getActiveLayout()
  layout.themeId = themeId
  storeSet(ACTIVE_LAYOUT_KEY, JSON.stringify(layout))
  return layout
}

export function getActiveThemeId(): string | null {
  return storeGet(ACTIVE_THEME_KEY) || getActiveLayout().themeId
}

export function prepareRenewalCallView(args: { themeId: string; highlightExcess: boolean; multiOffer?: boolean }) {
  const layout: ActiveLayout = {
    themeId: args.themeId,
    panels: args.multiOffer
      ? [
          { id: 'renewal_offer', width: 'medium', order: 0 },
          { id: 'option_a', width: 'medium', order: 1 },
          { id: 'option_b', width: 'medium', order: 2 },
        ]
      : [
          { id: 'current_cover', width: 'medium', order: 0 },
          { id: 'renewal_offer', width: 'medium', order: 1 },
        ],
    highlightFields: args.highlightExcess ? ['basicExcess'] : [],
  }
  storeSet(ACTIVE_THEME_KEY, args.themeId)
  storeSet(ACTIVE_LAYOUT_KEY, JSON.stringify(layout))
  return { layout, fixture: loadFixture() }
}

export function patchPanelWidth(panelId: ActiveLayout['panels'][number]['id'], width: PanelWidth) {
  const layout = getActiveLayout()
  layout.panels = layout.panels.map((p) => (p.id === panelId ? { ...p, width } : p))
  storeSet(ACTIVE_LAYOUT_KEY, JSON.stringify(layout))
  return layout
}

export function saveActiveLayout(layout: ActiveLayout) {
  storeSet(ACTIVE_LAYOUT_KEY, JSON.stringify(layout))
  if (layout.themeId) storeSet(ACTIVE_THEME_KEY, layout.themeId)
  return layout
}

export function saveRenewalCallView(name: string, ownerUserId: string) {
  const layout = getActiveLayout()
  const preset = {
    id: crypto.randomUUID(),
    name,
    theme_id: layout.themeId ?? 'theme-starter-neutral',
    layout: { panels: layout.panels, highlightFields: layout.highlightFields },
    owner_user_id: ownerUserId,
    created_at: new Date().toISOString(),
  }
  const raw = storeGet(VIEW_KEY)
  const list = raw ? (JSON.parse(raw) as typeof preset[]) : []
  list.push(preset)
  storeSet(VIEW_KEY, JSON.stringify(list))
  return preset
}

export { premiumLabel, zar }
