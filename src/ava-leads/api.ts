import { CopilotError } from '@/copilot/api'
import { SUPABASE_KEY, SUPABASE_URL, supabase } from '@/lib/supabase/client'

export type AvaLeadsCategory = 'sample' | 'live'

function requireClient() {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const client = requireClient()
  const category = String(args.p_category ?? 'sample') as AvaLeadsCategory
  const { data, error } = await client.rpc(fn, args).setHeader('x-data-category', category)
  if (error) throw new CopilotError(400, error.details || error.message)
  return data as T
}

export type AvaLeadsStatus = {
  master_enabled: boolean
  engine: Record<string, unknown> | null
  strategies: Array<Record<string, unknown>>
  rules: Array<Record<string, unknown>>
  recent_jobs: Array<Record<string, unknown>>
  budgets: Record<string, unknown>
  sources: Array<Record<string, unknown>>
}

export type IntelligenceBundle = {
  signals: Array<Record<string, unknown>>
  opportunities: Array<Record<string, unknown>>
  evidence: Array<Record<string, unknown>>
  propositions: Array<Record<string, unknown>>
}

export type TickResult = {
  ok?: boolean
  processed?: boolean
  job_id?: string
  status?: string
  result?: Record<string, unknown>
  reason?: string
  error?: string
}

/** Deterministic pipeline stages shown in the Control Centre. */
export const PIPELINE_STAGES = [
  { key: 'news', label: '1. Get market news & signals', phase: 'news' },
  { key: 'opportunities', label: '2. Map affected company types', phase: 'opportunities' },
  { key: 'discover', label: '3. Discover matching companies', phase: 'discover' },
  { key: 'enrich', label: '4. Collect company information', phase: 'enrich' },
  { key: 'store', label: '5. Store, score & make accessible', phase: 'store' },
] as const

async function createJob(
  category: AvaLeadsCategory,
  jobType: string,
  strategyKey?: string | null,
  inputs: Record<string, unknown> = {},
) {
  return rpc<Record<string, unknown>>('ava_leads_create_job', {
    p_category: category,
    p_job_type: jobType,
    p_strategy_key: strategyKey ?? null,
    p_trigger_source: 'on_demand',
    p_inputs: inputs,
    p_idempotency_key: `on-demand:${jobType}:${strategyKey ?? 'all'}:${Date.now()}`,
  })
}

async function tickWorker(category: AvaLeadsCategory, jobId?: string | null): Promise<TickResult> {
  const client = requireClient()
  const { data: sessionData } = await client.auth.getSession()
  const token = sessionData.session?.access_token
  if (!token || !SUPABASE_URL) throw new CopilotError(401, 'Sign in required to run Ava Leads jobs.')

  const res = await fetch(`${SUPABASE_URL}/functions/v1/ava-leads-worker`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_KEY ?? '',
      'Content-Type': 'application/json',
      'x-data-category': category,
    },
    body: JSON.stringify({
      action: 'tick',
      category,
      job_id: jobId ?? null,
    }),
  })
  const body = (await res.json().catch(() => ({}))) as TickResult
  if (!res.ok) throw new CopilotError(res.status, body.error || `Worker tick failed (${res.status})`)
  return body
}

export const avaLeadsApi = {
  getStatus: (category: AvaLeadsCategory) => rpc<AvaLeadsStatus>('ava_leads_get_status', { p_category: category }),

  configure: (category: AvaLeadsCategory, patch: Record<string, unknown>) =>
    rpc<AvaLeadsStatus>('ava_leads_configure', { p_category: category, p_patch: patch }),

  setStrategy: (
    category: AvaLeadsCategory,
    strategyKey: string,
    opts: { enabled?: boolean; status?: string; operating_mode?: string } = {},
  ) =>
    rpc<Record<string, unknown>>('ava_leads_set_strategy', {
      p_category: category,
      p_strategy_key: strategyKey,
      p_enabled: opts.enabled ?? null,
      p_status: opts.status ?? null,
      p_operating_mode: opts.operating_mode ?? null,
    }),

  createJob,

  tickWorker,

  /** Queue a job and immediately tick the server worker so it does not sit in queued. */
  runNow: async (
    category: AvaLeadsCategory,
    jobType: string,
    strategyKey?: string | null,
    inputs: Record<string, unknown> = {},
  ) => {
    const job = await createJob(category, jobType, strategyKey, inputs)
    const tick = await tickWorker(category, String(job.id))
    return { job, tick }
  },

  /** Drain queued jobs (up to maxTicks) so the UI does not leave work sitting. */
  drainQueue: async (category: AvaLeadsCategory, maxTicks = 8) => {
    const results: TickResult[] = []
    for (let i = 0; i < maxTicks; i++) {
      const tick = await tickWorker(category, null)
      results.push(tick)
      if (!tick.processed) break
    }
    return results
  },

  cancelJob: (category: AvaLeadsCategory, jobId: string) =>
    rpc<Record<string, unknown>>('ava_leads_cancel_job', { p_category: category, p_job_id: jobId }),

  pauseJob: (category: AvaLeadsCategory, jobId: string) =>
    rpc<Record<string, unknown>>('ava_leads_pause_job', { p_category: category, p_job_id: jobId }),

  getJob: (category: AvaLeadsCategory, jobId: string) =>
    rpc<{ job: Record<string, unknown>; steps: Array<Record<string, unknown>> }>('ava_leads_get_job', {
      p_category: category,
      p_job_id: jobId,
    }),

  briefing: (category: AvaLeadsCategory) =>
    rpc<Record<string, unknown>>('ava_leads_get_morning_briefing', { p_category: category }),

  costs: (category: AvaLeadsCategory) => rpc<Record<string, unknown>>('ava_leads_get_costs', { p_category: category }),

  listProspects: (category: AvaLeadsCategory, opts: { strategyKey?: string; minScore?: number; limit?: number } = {}) =>
    rpc<Array<Record<string, unknown>>>('ava_leads_list_prospects', {
      p_category: category,
      p_strategy_key: opts.strategyKey ?? null,
      p_min_score: opts.minScore ?? null,
      p_limit: opts.limit ?? 50,
    }),

  listIntelligence: (category: AvaLeadsCategory, limit = 40) =>
    rpc<IntelligenceBundle>('ava_leads_list_intelligence', { p_category: category, p_limit: limit }),

  contactEligible: (category: AvaLeadsCategory, prospectId: string) =>
    rpc<Record<string, unknown>>('ava_leads_contact_eligible', {
      p_category: category,
      p_prospect_id: prospectId,
    }),

  analytics: (category: AvaLeadsCategory, days = 30) =>
    rpc<Record<string, unknown>>('ava_leads_get_analytics', { p_category: category, p_days: days }),

  scoreProspect: (category: AvaLeadsCategory, prospectId: string, components: Record<string, number>) =>
    rpc<Record<string, unknown>>('ava_leads_score_prospect', {
      p_category: category,
      p_prospect_id: prospectId,
      p_components: components,
    }),

  convertToLead: (category: AvaLeadsCategory, prospectId: string, productCategory = 'Commercial motor') =>
    rpc<Record<string, unknown>>('ava_leads_convert_to_lead', {
      p_category: category,
      p_prospect_id: prospectId,
      p_product_category: productCategory,
    }),
}
