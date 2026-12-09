import { getLead, listLeads } from '@/server/api'
import { SEED_IDS } from '@/server/db/seed'
import { POLO_RENEWAL } from '../fixtures/poloRenewal'
import type { ActiveRecordRef } from '../types'
import { getRenewalClient, listRenewalClients } from './multiClientRenewals'

export type ClientOverviewFact = {
  label: string
  value: string
}

export type ClientOverviewResult =
  | {
      ok: true
      subjectId: string
      subjectLabel: string
      recordKind: 'lead' | 'renewal' | 'customer'
      handler: 'records.overview' | 'russ.business.overview'
      dataMode: 'sample' | 'live'
      summary: string
      facts: ClientOverviewFact[]
      openPath?: string
      nextActions: string[]
    }
  | {
      ok: false
      error: 'needs_selection' | 'not_found' | 'permission_denied' | 'query_failed'
      message: string
    }

function authUserId(actorUserId?: string): string {
  return actorUserId && actorUserId.startsWith('a0000000') ? actorUserId : SEED_IDS.users.broker
}

function leadFactsFromId(leadId: string, actorUserId?: string): ClientOverviewResult {
  try {
    const detail = getLead({ userId: authUserId(actorUserId) }, { lead_id: leadId })
    const c = detail.customer
    const lead = detail.lead
    const isBusiness = c.customer_type === 'commercial' || Boolean(detail.business_profile_id)
    const facts: ClientOverviewFact[] = [
      { label: 'Name', value: c.full_name },
      { label: 'Type', value: isBusiness ? 'Business / commercial prospect' : 'Personal' },
      { label: 'Stage', value: lead.status },
      { label: 'Product', value: lead.product_category?.replace(/_/g, ' ') ?? '—' },
      { label: 'Region', value: c.region ?? '—' },
      { label: 'Email', value: c.email ?? '—' },
      { label: 'Phone', value: c.phone ?? '—' },
      { label: 'Status', value: c.status },
    ]
    if (lead.qualification?.summary) {
      facts.push({ label: 'Enquiry', value: lead.qualification.summary })
    }
    if (lead.missing_info.length) {
      facts.push({ label: 'Still needed', value: lead.missing_info.join('; ') })
    }
    if (detail.sibling_opportunities.length > 1) {
      facts.push({
        label: 'Related opportunities',
        value: `${detail.sibling_opportunities.length} on this customer`,
      })
    }
    if (detail.quotes.length) {
      facts.push({ label: 'Quotes on lead', value: String(detail.quotes.length) })
    }
    if (detail.consents.length) {
      facts.push({ label: 'Consents on file', value: String(detail.consents.length) })
    }

    const nextActions = isBusiness
      ? ['Open record in Customer Area', 'Capture turnover / sum insured', 'Prepare commercial follow-up']
      : ['Open record in Customer Area', 'Schedule follow-up', 'Check personal covers']

    return {
      ok: true,
      subjectId: lead.id,
      subjectLabel: c.full_name,
      recordKind: 'lead',
      handler: isBusiness ? 'russ.business.overview' : 'records.overview',
      dataMode: 'sample',
      summary: isBusiness
        ? `From the broker book: ${c.full_name} is a commercial lead (${lead.product_category?.replace(/_/g, ' ') ?? 'cover'}) at stage “${lead.status}”.`
        : `From the broker book: ${c.full_name} is a personal lead at stage “${lead.status}”.`,
      facts,
      openPath: detail.customer_area_path,
      nextActions,
    }
  } catch (e) {
    const msg = (e as Error).message ?? 'query failed'
    if (/forbidden|role|permission/i.test(msg)) {
      return { ok: false, error: 'permission_denied', message: 'Client overview is not available for this role.' }
    }
    if (/not found|missing/i.test(msg)) {
      return { ok: false, error: 'not_found', message: 'That lead is not in the broker book.' }
    }
    return { ok: false, error: 'query_failed', message: 'Could not load client overview from the broker book.' }
  }
}

function renewalFacts(renewalId: string): ClientOverviewResult {
  const client = getRenewalClient(renewalId) ?? listRenewalClients().find((c) => c.clientId === renewalId || c.id === renewalId)
  const row =
    client ??
    (renewalId === POLO_RENEWAL.id || /priya|polo/i.test(renewalId)
      ? listRenewalClients().find((c) => c.id === POLO_RENEWAL.id)
      : null)
  if (!row) {
    return { ok: false, error: 'not_found', message: 'No renewal case matched the current selection.' }
  }
  const facts: ClientOverviewFact[] = [
    { label: 'Client', value: row.clientName },
    { label: 'Vehicle', value: row.vehicleLabel },
    { label: 'Current premium', value: `R${row.current.monthlyPremium.toLocaleString('en-ZA')}` },
    { label: 'Renewal premium', value: `R${row.renewal.monthlyPremium.toLocaleString('en-ZA')}` },
    { label: 'Current basic excess', value: `R${row.current.basicExcess.toLocaleString('en-ZA')}` },
    { label: 'Renewal basic excess', value: `R${row.renewal.basicExcess.toLocaleString('en-ZA')}` },
    { label: 'Requested excess', value: `R${row.requestedBasicExcess.toLocaleString('en-ZA')}` },
    { label: 'Scenario', value: row.scenario.replace(/_/g, ' ') },
  ]
  if (row.nextStep) facts.push({ label: 'Next step', value: row.nextStep })

  return {
    ok: true,
    subjectId: row.id,
    subjectLabel: row.clientName,
    recordKind: 'renewal',
    handler: 'records.overview',
    dataMode: 'sample',
    summary: `${row.clientName} — ${row.shortVehicleLabel} renewal is on the board (${row.scenario.replace(/_/g, ' ')}).`,
    facts,
    nextActions: ['Compare renewal', 'Get alternatives', 'Prepare Option A'],
  }
}

function resolveLeadIdFromLabel(label: string, actorUserId?: string): string | null {
  const needle = label.toLowerCase()
  const rows = listLeads({ userId: authUserId(actorUserId) })
  const hit = rows.find(
    (r) =>
      r.id === label ||
      r.customer_name.toLowerCase() === needle ||
      needle.includes(r.customer_name.toLowerCase()) ||
      r.customer_name.toLowerCase().includes(needle.replace(/\s*·.*$/, '').trim()),
  )
  return hit?.id ?? null
}

/** Query what Ava already has for Working on (lead book, renewal fixture, or name match). */
export function queryClientOverview(args: {
  selected: ActiveRecordRef | null
  actorUserId?: string
  text?: string
}): ClientOverviewResult {
  const selected = args.selected
  if (selected?.kind === 'lead') {
    return leadFactsFromId(selected.id, args.actorUserId)
  }
  if (selected?.kind === 'renewal') {
    return renewalFacts(selected.id)
  }
  if (selected?.label) {
    const leadId = resolveLeadIdFromLabel(selected.label, args.actorUserId)
    if (leadId) return leadFactsFromId(leadId, args.actorUserId)
    const renewal = listRenewalClients().find((c) => selected.label.toLowerCase().includes(c.clientName.toLowerCase()))
    if (renewal) return renewalFacts(renewal.id)
  }

  const named = args.text?.match(
    /(?:about|for|on)\s+([A-Z][\w'’.-]+(?:\s+[A-Z][\w'’.-]+){0,4}|Priya(?:'s)?(?:\s+Spice(?:\s+Café)?)?)/i,
  )?.[1]
  if (named) {
    const leadId = resolveLeadIdFromLabel(named, args.actorUserId)
    if (leadId) return leadFactsFromId(leadId, args.actorUserId)
    const renewal = listRenewalClients().find((c) => c.clientName.toLowerCase().includes(named.toLowerCase()))
    if (renewal) return renewalFacts(renewal.id)
  }

  return {
    ok: false,
    error: 'needs_selection',
    message: 'Select a client on the board (Working on), then ask again — or name the client.',
  }
}

export function isClientOverviewIntent(text: string): boolean {
  const lower = text.trim().toLowerCase()
  if (/who is priya|who.?s priya|priya naidoo/i.test(lower) && !/prepare|send|find alternatives/i.test(lower)) {
    // Keep the dedicated Priya motor-demo path unless they ask about "this client" / Spice Café.
    if (!/this client|spice|café|cafe|overview|what do we know/i.test(lower)) return false
  }
  return (
    /what do we know about/.test(lower) ||
    /what do you know about/.test(lower) ||
    /tell me about (this |the )?(client|customer|lead|business|account)/.test(lower) ||
    /who is this(\s+client|\s+customer)?\??$/.test(lower) ||
    /client overview|customer overview|account overview/.test(lower) ||
    /overview of (this |the )?(client|customer|lead|business)/.test(lower) ||
    /what.?s on (this |the )?(client|file|record)/.test(lower) ||
    /show (me )?(the )?(client|customer) (profile|summary|overview)/.test(lower)
  )
}
