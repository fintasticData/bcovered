import type { Json } from '@/server/db/schema'
import { businessKeyOf, registerRoute, type RouteAction } from './definitions'

export const A = {
  select: 'prospect_intelligence.prospect.select',
  signal: 'prospect_intelligence.signal.review',
  discover: 'prospect_intelligence.discover.confirm',
  profile: 'prospect_intelligence.profile.review',
  score: 'prospect_intelligence.score.confirm',
  proposition: 'prospect_intelligence.proposition.prepare',
  allocate: 'prospect_intelligence.broker.allocate',
} as const

const select: RouteAction = {
  id: A.select,
  label: 'Select prospect',
  kind: 'select',
  requires: [],
  russ: 'person',
  handover: 'Select the researched prospect to work in the intelligence journey.',
  check: (_s, input) => {
    if (!(typeof input.prospect_id === 'string' && input.prospect_id.trim())) {
      return { status: 'needs_input', reason: 'Select a prospect.', fields: { prospect_id: 'Prospect is required.' } }
    }
    return { status: 'ok' }
  },
  apply: (_s, input) => ({
    patch: {
      prospect_id: input.prospect_id,
      prospect_label: input.prospect_label ?? input.business_name ?? null,
    },
    summary: `Prospect selected: ${input.prospect_label ?? input.prospect_id}`,
    subject: typeof input.prospect_id === 'string'
      ? { id: String(input.prospect_id), label: String(input.prospect_label ?? input.business_name ?? 'Prospect') }
      : undefined,
    business_key: businessKeyOf('prospect_intelligence', {
      person_id: typeof input.prospect_id === 'string' ? input.prospect_id : undefined,
      intent: 'intelligence',
    }),
  }),
}

const signal: RouteAction = {
  id: A.signal,
  label: 'Review market signal',
  kind: 'review',
  requires: [A.select],
  russ: 'auto',
  handover: 'Confirm the market signal linked to this prospect.',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: { signal_reviewed: true, signal_note: input.note ?? null },
    summary: 'Market signal reviewed',
  }),
}

const discover: RouteAction = {
  id: A.discover,
  label: 'Confirm discovery evidence',
  kind: 'form',
  requires: [A.signal],
  russ: 'person',
  handover: 'Confirm discovery evidence and verification statuses before enrichment.',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: { discovery_confirmed: true, discovery_note: input.note ?? null },
    summary: 'Discovery confirmed',
  }),
}

const profile: RouteAction = {
  id: A.profile,
  label: 'Review structured profile',
  kind: 'review',
  requires: [A.discover],
  russ: 'person',
  handover: 'Review verified vs estimated profile fields. Do not treat inferences as facts.',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: { profile_reviewed: true, profile_note: input.note ?? null },
    summary: 'Profile reviewed',
  }),
}

const score: RouteAction = {
  id: A.score,
  label: 'Confirm opportunity score',
  kind: 'decision',
  requires: [A.profile],
  russ: 'auto',
  handover: 'Accept or adjust the transparent opportunity score band.',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: {
      score_accepted: true,
      score_band: input.band ?? 'queue_review',
      score_value: input.score ?? null,
    },
    summary: 'Score confirmed',
  }),
}

const proposition: RouteAction = {
  id: A.proposition,
  label: 'Prepare proposition',
  kind: 'form',
  requires: [A.score],
  russ: 'auto',
  handover: 'Prepare an internal, business-specific engagement proposition (not external outreach).',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: {
      proposition_ready: true,
      proposition_title: input.title ?? 'Fleet insurance review',
      proposition_body: input.body ?? null,
    },
    summary: 'Proposition prepared',
  }),
}

const allocate: RouteAction = {
  id: A.allocate,
  label: 'Allocate to broker',
  kind: 'decision',
  requires: [A.proposition],
  russ: 'person',
  handover: 'Allocate the researched opportunity to a broker for review. Contact eligibility remains a separate gate.',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: {
      allocated: true,
      broker_id: input.broker_id ?? null,
      intelligence_stage: 'broker_review',
    },
    summary: 'Allocated for broker review',
  }),
}

export const PROSPECT_INTELLIGENCE = registerRoute({
  id: 'prospect_intelligence',
  title: 'Prospect intelligence',
  outcome: 'A researched, scored prospect ready for broker review or monitoring',
  subject: 'client',
  group: 'leads',
  eligible: ['client'],
  category: 'both',
  intents: [
    'prospect intelligence',
    'research this prospect',
    'ava leads journey',
    'fleet hunter prospect',
    'intelligence journey',
  ],
  selectActionId: A.select,
  badge: 'Ava Leads',
  version: '1',
  phases: [
    { id: 'prospect_intelligence.select', title: 'Select prospect', complete: 'all', actions: [select] },
    { id: 'prospect_intelligence.signal', title: 'Signal & discovery', complete: 'all', actions: [signal, discover] },
    { id: 'prospect_intelligence.profile', title: 'Profile & score', complete: 'all', actions: [profile, score] },
    { id: 'prospect_intelligence.engage', title: 'Proposition & allocate', complete: 'all', actions: [proposition, allocate] },
  ],
})

const fhSelect: RouteAction = {
  id: 'fleet_hunter_cycle.start',
  label: 'Start Fleet Hunter cycle',
  kind: 'form',
  requires: [],
  russ: 'auto',
  handover: 'Start or resume a Fleet Hunter research-and-profile cycle (server-side).',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: {
      strategy_key: 'fleet_hunter',
      cycle_started: true,
      mode: input.mode ?? 'research_profile',
    },
    summary: 'Fleet Hunter cycle started',
    subject: { id: 'fleet_hunter', label: 'Fleet Hunter' },
    business_key: businessKeyOf('fleet_hunter_cycle', { intent: 'cycle' }),
  }),
}

const fhResearch: RouteAction = {
  id: 'fleet_hunter_cycle.research',
  label: 'Confirm market research complete',
  kind: 'review',
  requires: ['fleet_hunter_cycle.start'],
  russ: 'auto',
  handover: 'Confirm market research and opportunity identification completed.',
  check: () => ({ status: 'ok' }),
  apply: () => ({ patch: { research_done: true }, summary: 'Research complete' }),
}

const fhDiscover: RouteAction = {
  id: 'fleet_hunter_cycle.discover',
  label: 'Confirm discovery batch',
  kind: 'review',
  requires: ['fleet_hunter_cycle.research'],
  russ: 'auto',
  handover: 'Confirm discovered businesses were deduplicated into the Prospect Pool.',
  check: () => ({ status: 'ok' }),
  apply: () => ({ patch: { discover_done: true }, summary: 'Discovery complete' }),
}

const fhQualify: RouteAction = {
  id: 'fleet_hunter_cycle.qualify',
  label: 'Confirm score & propositions',
  kind: 'decision',
  requires: ['fleet_hunter_cycle.discover'],
  russ: 'person',
  handover: 'Confirm scored prospects and internal propositions are ready for broker review.',
  check: () => ({ status: 'ok' }),
  apply: () => ({ patch: { qualify_done: true }, summary: 'Fleet Hunter cycle qualified' }),
}

export const FLEET_HUNTER_CYCLE = registerRoute({
  id: 'fleet_hunter_cycle',
  title: 'Fleet Hunter cycle',
  outcome: 'A completed Fleet Hunter research-profile cycle with scored prospects',
  subject: 'client',
  group: 'leads',
  eligible: ['client'],
  category: 'both',
  intents: ['fleet hunter', 'run fleet hunter', 'fleet hunter cycle', 'ava leads fleet'],
  selectActionId: 'fleet_hunter_cycle.start',
  badge: 'Ava Leads · Fleet',
  version: '1',
  phases: [
    { id: 'fleet_hunter_cycle.boot', title: 'Start', complete: 'all', actions: [fhSelect] },
    {
      id: 'fleet_hunter_cycle.run',
      title: 'Research → discover → qualify',
      complete: 'all',
      actions: [fhResearch, fhDiscover, fhQualify],
    },
  ],
})

const cvSelect: RouteAction = {
  id: 'convert_prospect_to_lead.select',
  label: 'Select prospect to convert',
  kind: 'select',
  requires: [],
  russ: 'person',
  handover: 'Select a qualified prospect to promote into the CRM lead pipeline.',
  check: (_s, input) => {
    if (!(typeof input.prospect_id === 'string' && input.prospect_id.trim())) {
      return { status: 'needs_input', reason: 'Select a prospect.', fields: { prospect_id: 'Prospect is required.' } }
    }
    return { status: 'ok' }
  },
  apply: (_s, input) => ({
    patch: { prospect_id: input.prospect_id, prospect_label: input.prospect_label ?? null },
    summary: `Convert ${input.prospect_label ?? input.prospect_id}`,
    subject: { id: String(input.prospect_id), label: String(input.prospect_label ?? 'Prospect') },
    business_key: businessKeyOf('convert_prospect_to_lead', {
      person_id: String(input.prospect_id),
      intent: 'convert',
    }),
  }),
}

const cvGate: RouteAction = {
  id: 'convert_prospect_to_lead.gate',
  label: 'Confirm convert readiness',
  kind: 'decision',
  requires: ['convert_prospect_to_lead.select'],
  russ: 'person',
  handover:
    'Confirm this prospect should become a CRM lead. Contact eligibility still gates outreach — convert only creates the lead record.',
  check: () => ({ status: 'ok' }),
  apply: (_s, input) => ({
    patch: {
      eligibility_checked: true,
      eligible: input.eligible === undefined ? true : Boolean(input.eligible),
      convert_confirmed: true,
    },
    summary: 'Convert readiness confirmed',
  }),
}

const cvConvert: RouteAction = {
  id: 'convert_prospect_to_lead.convert',
  label: 'Convert into CRM lead',
  kind: 'run',
  requires: ['convert_prospect_to_lead.gate'],
  russ: 'person',
  handover: 'Promote into existing leads / Customer Area — do not create a second CRM.',
  check: (s) => {
    if (!(typeof s.prospect_id === 'string' && s.prospect_id.trim())) {
      return { status: 'needs_input', reason: 'Select a prospect first.', fields: { prospect_id: 'Prospect is required.' } }
    }
    return { status: 'ok' }
  },
  async effect({ state }) {
    const { dataCategory } = await import('@/lib/supabase/category')
    const { supabase } = await import('@/lib/supabase/client')
    if (!supabase) throw new Error('Supabase is not configured for this build.')
    const cat = dataCategory.get()
    const { data, error } = await supabase.rpc('ava_leads_convert_to_lead', {
      p_category: cat,
      p_prospect_id: String(state.prospect_id),
      p_product_category: 'Commercial motor',
    })
    if (error) throw new Error(error.message)
    return (data ?? null) as Json
  },
  apply: (_s, _input, result) => {
    const openPath = result && typeof result === 'object' && 'open_path' in result ? String((result as { open_path?: string }).open_path ?? '') : ''
    return {
      patch: {
        converted: true,
        lead_id: result && typeof result === 'object' && 'lead_id' in result ? (result as { lead_id?: string }).lead_id ?? null : null,
        open_path: openPath || null,
      },
      summary: openPath ? `Converted — open ${openPath}` : 'Converted into CRM lead',
      result: result ?? null,
    }
  },
}

export const CONVERT_PROSPECT_TO_LEAD = registerRoute({
  id: 'convert_prospect_to_lead',
  title: 'Convert prospect to lead',
  outcome: 'Prospect promoted into the existing CRM lead / Customer Area path',
  subject: 'client',
  group: 'leads',
  eligible: ['client'],
  category: 'both',
  intents: ['convert prospect', 'promote prospect to lead', 'convert to lead'],
  selectActionId: 'convert_prospect_to_lead.select',
  badge: 'Ava Leads',
  version: '1',
  phases: [
    { id: 'convert_prospect_to_lead.pick', title: 'Select', complete: 'all', actions: [cvSelect] },
    { id: 'convert_prospect_to_lead.check', title: 'Eligibility & convert', complete: 'all', actions: [cvGate, cvConvert] },
  ],
})
