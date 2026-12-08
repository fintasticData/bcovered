/**
 * Shared Polo renewal case records — tasks, quote offers, drafts, deliveries.
 * Browser demo uses a shared localStorage key so Priya and Lerato threads see the same case.
 * Supabase tables (renewal_*) are the durable target when signed in remotely.
 */

import { ASSIGNED_BROKER, POLO_ALTERNATIVES, POLO_RENEWAL, type QuoteAlternative } from '../fixtures/poloRenewal'

const CASE_KEY = 'bcovered_migration_polo_case_v1'
const memory = new Map<string, string>()

export type TaskStatus = 'awaiting_broker' | 'in_review' | 'responded' | 'cancelled'
export type DeliveryStatus = 'draft' | 'awaiting_approval' | 'sent' | 'failed' | 'awaiting_client_decision'

export interface RenewalBrokerTask {
  id: string
  renewal_id: string
  organisation_id: string
  client_id: string
  client_name: string
  vehicle_label: string
  assigned_broker_id: string
  assigned_broker_name: string
  requested_basic_excess: number
  premium_ceiling: number | null
  status: TaskStatus
  original_request: string
  data_category: 'sample' | 'live'
  fingerprint: string
  correlation_id: string | null
  created_at: string
  updated_at: string
}

export interface RenewalQuoteOffer {
  id: string
  renewal_id: string
  label: string
  monthly_premium: number
  basic_excess: number
  courtesy_car_days: number
  match: QuoteAlternative['match']
  note: string
  status: QuoteAlternative['status']
  version: number
  created_at: string
}

export interface RenewalOfferDraft {
  id: string
  renewal_id: string
  offer_id: string
  offer_version: number
  terms: {
    monthlyPremium: number
    basicExcess: number
    courtesyCarDays: number
    label: string
  }
  recipient_client_id: string
  recipient_name: string
  channel: 'ava_thread'
  status: DeliveryStatus
  prepared_by: string
  correlation_id: string | null
  created_at: string
  updated_at: string
}

export interface RenewalOfferDelivery {
  id: string
  draft_id: string
  renewal_id: string
  offer_id: string
  offer_version: number
  terms: RenewalOfferDraft['terms']
  recipient_client_id: string
  recipient_name: string
  channel: 'ava_thread'
  status: DeliveryStatus
  provider_ref: string | null
  simulated: boolean
  correlation_id: string | null
  dispatched_at: string | null
  created_at: string
}

export interface PoloCaseState {
  organisation_id: string
  renewal_id: string
  case_key: string
  task: RenewalBrokerTask | null
  offers: RenewalQuoteOffer[]
  draft: RenewalOfferDraft | null
  delivery: RenewalOfferDelivery | null
  updated_at: string
}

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

function emptyCase(): PoloCaseState {
  return {
    organisation_id: 'a0000000-0000-4000-8000-000000000001',
    renewal_id: POLO_RENEWAL.renewalId,
    case_key: POLO_RENEWAL.caseKey,
    task: null,
    offers: [],
    draft: null,
    delivery: null,
    updated_at: new Date().toISOString(),
  }
}

export function loadCase(organisationId?: string): PoloCaseState {
  try {
    const raw = storeGet(CASE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as PoloCaseState
      if (organisationId && parsed.organisation_id !== organisationId) {
        return { ...emptyCase(), organisation_id: organisationId }
      }
      return parsed
    }
  } catch {
    /* default */
  }
  return organisationId ? { ...emptyCase(), organisation_id: organisationId } : emptyCase()
}

function saveCase(state: PoloCaseState) {
  state.updated_at = new Date().toISOString()
  storeSet(CASE_KEY, JSON.stringify(state))
  return state
}

export function resetCaseStoreForTests() {
  memory.delete(CASE_KEY)
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(CASE_KEY)
  } catch {
    /* ignore */
  }
}

/** Cross-brokerage deny: foreign org cannot read this sample case by ID. */
export function assertCaseAccess(args: {
  organisationId: string
  renewalId: string
}): { ok: true; state: PoloCaseState } | { ok: false; error: string } {
  const state = loadCase()
  if (args.renewalId !== state.renewal_id && args.renewalId !== POLO_RENEWAL.id) {
    return { ok: false, error: 'Renewal not found.' }
  }
  if (args.organisationId && args.organisationId !== state.organisation_id && args.organisationId !== 'sample-tenant') {
    return { ok: false, error: 'Not authorised for this brokerage case.' }
  }
  return { ok: true, state }
}

export function upsertBrokerTask(args: {
  renewalId: string
  requestedExcess: number
  premiumCeiling?: number | null
  originalRequest: string
  organisationId?: string
  correlationId?: string | null
}): { ok: true; task: RenewalBrokerTask; reused: boolean } | { ok: false; error: string } {
  const access = assertCaseAccess({
    organisationId: args.organisationId ?? 'sample-tenant',
    renewalId: args.renewalId,
  })
  if (!access.ok) return access
  const state = access.state
  const fingerprint = `${state.renewal_id}|excess:${args.requestedExcess}|ceiling:${args.premiumCeiling ?? 'none'}`
  if (state.task && state.task.fingerprint === fingerprint) {
    state.task = { ...state.task, updated_at: new Date().toISOString(), original_request: args.originalRequest }
    saveCase(state)
    return { ok: true, task: state.task, reused: true }
  }
  const now = new Date().toISOString()
  const task: RenewalBrokerTask = {
    id: `task-polo-excess-${args.requestedExcess}`,
    renewal_id: state.renewal_id,
    organisation_id: state.organisation_id,
    client_id: POLO_RENEWAL.clientId,
    client_name: POLO_RENEWAL.clientName,
    vehicle_label: POLO_RENEWAL.shortVehicleLabel,
    assigned_broker_id: ASSIGNED_BROKER.id,
    assigned_broker_name: ASSIGNED_BROKER.name,
    requested_basic_excess: args.requestedExcess,
    premium_ceiling: args.premiumCeiling ?? null,
    status: 'awaiting_broker',
    original_request: args.originalRequest,
    data_category: 'sample',
    fingerprint,
    correlation_id: args.correlationId ?? null,
    created_at: now,
    updated_at: now,
  }
  state.task = task
  saveCase(state)
  return { ok: true, task, reused: false }
}

export function seedQuoteOffers(renewalId: string, correlationId?: string | null): RenewalQuoteOffer[] {
  const access = assertCaseAccess({ organisationId: 'sample-tenant', renewalId })
  if (!access.ok) return []
  const state = access.state
  const now = new Date().toISOString()
  const offers: RenewalQuoteOffer[] = POLO_ALTERNATIVES.map((a, i) => ({
    id: a.id,
    renewal_id: state.renewal_id,
    label: a.label,
    monthly_premium: a.monthlyPremium,
    basic_excess: a.basicExcess,
    courtesy_car_days: a.courtesyCarDays,
    match: a.match,
    note: a.note,
    status: a.status,
    version: 1,
    created_at: now,
  }))
  state.offers = offers
  if (state.task) {
    state.task = { ...state.task, status: 'in_review', updated_at: now, correlation_id: correlationId ?? state.task.correlation_id }
  }
  saveCase(state)
  return offers
}

export function prepareOfferDraft(args: {
  renewalId: string
  offerId: string
  preparedBy: string
  organisationId?: string
  correlationId?: string | null
}): { ok: true; draft: RenewalOfferDraft } | { ok: false; error: string } {
  const access = assertCaseAccess({
    organisationId: args.organisationId ?? 'sample-tenant',
    renewalId: args.renewalId,
  })
  if (!access.ok) return access
  const state = access.state
  let offer = state.offers.find((o) => o.id === args.offerId)
  if (!offer) {
    seedQuoteOffers(args.renewalId, args.correlationId)
    offer = loadCase().offers.find((o) => o.id === args.offerId)
  }
  if (!offer || offer.status !== 'ready') {
    return { ok: false, error: 'Offer is not ready to prepare.' }
  }
  const now = new Date().toISOString()
  const draft: RenewalOfferDraft = {
    id: `draft-${offer.id}-v${offer.version}`,
    renewal_id: state.renewal_id,
    offer_id: offer.id,
    offer_version: offer.version,
    terms: {
      monthlyPremium: offer.monthly_premium,
      basicExcess: offer.basic_excess,
      courtesyCarDays: offer.courtesy_car_days,
      label: offer.label,
    },
    recipient_client_id: POLO_RENEWAL.clientId,
    recipient_name: POLO_RENEWAL.clientName,
    channel: 'ava_thread',
    status: 'awaiting_approval',
    prepared_by: args.preparedBy,
    correlation_id: args.correlationId ?? null,
    created_at: now,
    updated_at: now,
  }
  state.draft = draft
  saveCase(state)
  return { ok: true, draft }
}

export function dismissOfferApproval(): RenewalOfferDraft | null {
  const state = loadCase()
  if (!state.draft || state.draft.status !== 'awaiting_approval') return state.draft
  state.draft = { ...state.draft, status: 'draft', updated_at: new Date().toISOString() }
  saveCase(state)
  return state.draft
}

export function dispatchOffer(args: {
  renewalId: string
  organisationId?: string
  correlationId?: string | null
  actorBrokerageOk?: boolean
}): { ok: true; delivery: RenewalOfferDelivery; draft: RenewalOfferDraft } | { ok: false; error: string } {
  if (args.actorBrokerageOk === false) {
    return { ok: false, error: 'Not authorised for this brokerage case.' }
  }
  const access = assertCaseAccess({
    organisationId: args.organisationId ?? 'sample-tenant',
    renewalId: args.renewalId,
  })
  if (!access.ok) return access
  const state = access.state
  if (!state.draft) return { ok: false, error: 'No prepared offer draft.' }
  if (state.delivery?.status === 'awaiting_client_decision' || state.delivery?.status === 'sent') {
    return { ok: true, delivery: state.delivery, draft: state.draft }
  }
  if (state.draft.status !== 'awaiting_approval' && state.draft.status !== 'draft') {
    return { ok: false, error: `Draft is ${state.draft.status}; prepare again before dispatch.` }
  }
  let offer = state.offers.find((o) => o.id === state.draft!.offer_id)
  if (!offer) {
    seedQuoteOffers(state.renewal_id, args.correlationId)
    offer = loadCase().offers.find((o) => o.id === state.draft!.offer_id)
  }
  if (!offer) {
    return { ok: false, error: 'Offer not found for prepared draft.' }
  }
  if (offer.version !== state.draft.offer_version) {
    return { ok: false, error: 'Quote changed since preparation — refresh review before dispatch.' }
  }
  const now = new Date().toISOString()
  const delivery: RenewalOfferDelivery = {
    id: `delivery-${state.draft.offer_id}-${Date.now()}`,
    draft_id: state.draft.id,
    renewal_id: state.renewal_id,
    offer_id: state.draft.offer_id,
    offer_version: state.draft.offer_version,
    terms: state.draft.terms,
    recipient_client_id: state.draft.recipient_client_id,
    recipient_name: state.draft.recipient_name,
    channel: 'ava_thread',
    status: 'awaiting_client_decision',
    provider_ref: `sim-send-${state.draft.offer_id}`,
    simulated: true,
    correlation_id: args.correlationId ?? state.draft.correlation_id,
    dispatched_at: now,
    created_at: now,
  }
  state.draft = { ...state.draft, status: 'awaiting_client_decision', updated_at: now }
  state.delivery = delivery
  if (state.task) state.task = { ...state.task, status: 'responded', updated_at: now }
  saveCase(state)
  return { ok: true, delivery, draft: state.draft }
}

export function getClientVisibleOffer(clientId: string): RenewalOfferDelivery | null {
  const state = loadCase()
  if (!state.delivery) return null
  if (state.delivery.recipient_client_id !== clientId && clientId !== POLO_RENEWAL.clientId) return null
  return state.delivery
}
