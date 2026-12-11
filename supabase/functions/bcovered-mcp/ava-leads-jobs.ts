import { z } from 'zod'
import { type Job, uuid, key, copilot, ALL_LINES, call } from './shared.ts'

/** /ava-leads MCP jobs — owned by Ava. */
export function avaLeadsJobs(): Job[] {
  const job = (j: Omit<Job, 'owner' | 'lines'>): Job => ({ ...j, owner: 'ava', lines: ALL_LINES })
  return [
    job({
      name: 'ava.leads.get_status',
      title: 'Ava Leads status',
      write: false,
      description: 'Retrieve Ava Lead Intelligence engine, strategies, jobs and budgets.',
      input: z.object({}),
      run: (db, category) => call(db, 'ava_leads_get_status', { p_category: category }),
    }),
    job({
      name: 'ava.leads.configure_automation',
      title: 'Configure Ava Leads automation',
      write: true,
      description: 'Update master ON/OFF, modes, industries, regions, limits and budgets.',
      input: z.object({
        patch: z.record(z.string(), z.unknown()),
        idempotency_key: key.optional(),
        copilot,
      }),
      run: (db, category, a) => call(db, 'ava_leads_configure', { p_category: category, p_patch: a.patch }),
    }),
    job({
      name: 'ava.leads.pause_automation',
      title: 'Pause Ava Leads automation',
      write: true,
      description: 'Pause the engine or a named strategy.',
      input: z.object({
        strategy_key: z.string().optional(),
        pause_engine: z.boolean().optional(),
        copilot,
      }),
      run: async (db, category, a) => {
        if (a.pause_engine) {
          return call(db, 'ava_leads_configure', { p_category: category, p_patch: { master_enabled: false } })
        }
        if (a.strategy_key) {
          return call(db, 'ava_leads_set_strategy', {
            p_category: category,
            p_strategy_key: a.strategy_key,
            p_enabled: true,
            p_status: 'paused',
            p_operating_mode: null,
          })
        }
        return call(db, 'ava_leads_configure', { p_category: category, p_patch: { master_enabled: false } })
      },
    }),
    job({
      name: 'ava.leads.run_now',
      title: 'Run Ava Leads job now',
      write: true,
      description: 'On-demand start of market research, Fleet Hunter cycle, enrich or score jobs.',
      input: z.object({
        job_type: z.enum([
          'market_research',
          'fleet_hunter_cycle',
          'discover_businesses',
          'enrich_profiles',
          'score_and_propose',
        ]),
        strategy_key: z.string().optional(),
        idempotency_key: key.optional(),
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: a.job_type,
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.get_morning_briefing',
      title: 'Morning briefing',
      write: false,
      description: 'Daily Ava Leads intelligence briefing for My Day.',
      input: z.object({}),
      run: (db, category) => call(db, 'ava_leads_get_morning_briefing', { p_category: category }),
    }),
    job({
      name: 'ava.leads.get_costs',
      title: 'Ava Leads costs',
      write: false,
      description: 'Research consumption and costs by day, month and strategy.',
      input: z.object({}),
      run: (db, category) => call(db, 'ava_leads_get_costs', { p_category: category }),
    }),
    job({
      name: 'ava.leads.list_prospects',
      title: 'List Ava Leads prospects',
      write: false,
      description: 'List researched prospects in the Prospect Pool.',
      input: z.object({
        strategy_key: z.string().optional(),
        min_score: z.number().optional(),
        limit: z.number().int().min(1).max(200).optional(),
      }),
      run: (db, category, a) =>
        call(db, 'ava_leads_list_prospects', {
          p_category: category,
          p_strategy_key: a.strategy_key ?? null,
          p_min_score: a.min_score ?? null,
          p_limit: a.limit ?? 50,
        }),
    }),
    job({
      name: 'ava.leads.score_prospect',
      title: 'Score prospect',
      write: true,
      description: 'Score opportunity attractiveness with transparent weighted components.',
      input: z.object({
        prospect_id: uuid,
        product_fit: z.number(),
        commercial_potential: z.number(),
        signal_strength: z.number(),
        timing: z.number(),
        evidence_quality: z.number(),
        profile_completeness: z.number(),
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'ava_leads_score_prospect', {
          p_category: category,
          p_prospect_id: a.prospect_id,
          p_components: {
            product_fit: a.product_fit,
            commercial_potential: a.commercial_potential,
            signal_strength: a.signal_strength,
            timing: a.timing,
            evidence_quality: a.evidence_quality,
            profile_completeness: a.profile_completeness,
          },
        }),
    }),
    job({
      name: 'ava.leads.contact_eligible',
      title: 'Contact eligibility check',
      write: false,
      description: 'Mandatory POPIA-aligned gate before any external outreach.',
      input: z.object({ prospect_id: uuid }),
      run: (db, category, a) =>
        call(db, 'ava_leads_contact_eligible', { p_category: category, p_prospect_id: a.prospect_id }),
    }),
    job({
      name: 'ava.leads.get_analytics',
      title: 'Ava Leads analytics',
      write: false,
      description: 'Conversion and cost analytics by strategy.',
      input: z.object({ days: z.number().int().min(1).max(90).optional() }),
      run: (db, category, a) => call(db, 'ava_leads_get_analytics', { p_category: category, p_days: a.days ?? 30 }),
    }),
    job({
      name: 'ava.leads.research_market_trends',
      title: 'Research market trends',
      write: true,
      description: 'Queue a market research job against the Research Source Registry.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'market_research',
          p_strategy_key: a.strategy_key ?? null,
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.identify_opportunities',
      title: 'Identify market opportunities',
      write: true,
      description: 'Queue opportunity identification from recent market signals.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'market_research',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: { phase: 'opportunities' },
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.discover_businesses',
      title: 'Discover businesses',
      write: true,
      description: 'Queue Fleet Hunter / discovery against open opportunities.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'fleet_hunter_cycle',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.research_business',
      title: 'Research a business',
      write: true,
      description: 'Queue enrichment research for a specific prospect.',
      input: z.object({ prospect_id: uuid, idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'enrich_profiles',
          p_strategy_key: 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: { prospect_id: a.prospect_id },
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.enrich_profile',
      title: 'Enrich prospect profile',
      write: true,
      description: 'Queue progressive profile enrichment.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'enrich_profiles',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.prepare_proposition',
      title: 'Prepare proposition',
      write: true,
      description: 'Queue scoring and internal proposition preparation.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'score_and_propose',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.assign_prospect',
      title: 'Assign prospect',
      write: true,
      description: 'Allocate a researched prospect to a broker (marks broker_review stage).',
      input: z.object({ prospect_id: uuid, broker_user_id: uuid.optional(), copilot }),
      run: async (db, category, a) => {
        const { data, error } = await db
          .from('lead_prospects')
          .update({
            assigned_broker_id: a.broker_user_id ?? null,
            intelligence_stage: 'broker_review',
            updated_at: new Date().toISOString(),
          })
          .eq('id', a.prospect_id)
          .eq('data_category', category)
          .select('id, business_name, assigned_broker_id, intelligence_stage')
          .maybeSingle()
        if (error) throw error
        return data
      },
    }),
    job({
      name: 'ava.leads.convert_to_lead',
      title: 'Convert prospect to lead',
      write: true,
      description: 'Promote a qualified prospect into the CRM lead pipeline (customer + leads row). Outreach remains gated separately.',
      input: z.object({
        prospect_id: uuid,
        product_category: z.string().optional(),
        copilot,
      }),
      run: async (db, category, a) => {
        const eligible = await call(db, 'ava_leads_contact_eligible', {
          p_category: category,
          p_prospect_id: a.prospect_id,
        })
        const converted = await call(db, 'ava_leads_convert_to_lead', {
          p_category: category,
          p_prospect_id: a.prospect_id,
          p_product_category: a.product_category ?? 'Commercial motor',
        })
        return {
          ...converted,
          contact_gate: eligible,
          note: 'CRM lead created. External outreach still requires contact eligibility + approval.',
        }
      },
    }),
  ]
}
