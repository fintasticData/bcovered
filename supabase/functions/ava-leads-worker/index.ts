/**
 * Ava Leads automation worker (/ava-leads).
 * Cron (x-cron-secret) or staff JWT can tick queued jobs without a browser session.
 * Fleet Hunter uses live web research (fal / Perplexity + page verify) — no invented companies.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import { FAL_KEY } from './fal.ts'
import { discover, enrichProspectBrief, researchArea, verifyCandidate, type Spend } from './pipeline.ts'
import type { Filters } from './schema.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-data-category, x-cron-secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

type Job = {
  id: string
  tenant_id: string
  data_category: string
  job_type: string
  strategy_key: string | null
  inputs: Record<string, unknown>
  cancel_requested: boolean
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

  try {
    const headerSecret = req.headers.get('x-cron-secret')
    let isCron = false
    if (headerSecret && SERVICE_KEY) {
      const envSecret = Deno.env.get('AVA_LEADS_CRON_SECRET') || Deno.env.get('GROWTH_CRON_SECRET')
      if (envSecret && headerSecret === envSecret) {
        isCron = true
      } else {
        // Platform secret stored in DB (service_role only) when Edge env secret is not set.
        const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
        const { data: row } = await admin
          .from('ava_leads_platform_secrets')
          .select('secret_value')
          .eq('secret_key', 'AVA_LEADS_CRON_SECRET')
          .maybeSingle()
        if (row?.secret_value && headerSecret === row.secret_value) isCron = true
      }
    }
    const auth = req.headers.get('Authorization')
    if (!isCron && !auth) return json({ error: 'unauthorized' }, 401)

    const body = (req.method === 'POST' ? await req.json().catch(() => ({})) : {}) as Record<string, unknown>
    const category = String(
      body.category || req.headers.get('x-data-category') || 'sample',
    )
    const action = String(body.action || 'tick')
    const worker = `ava-leads-worker:${crypto.randomUUID().slice(0, 8)}`

    // PostgREST/app.active_category() reads x-data-category — must match p_category or claim/upsert 400.
    const supabase = createClient(SUPABASE_URL, isCron && SERVICE_KEY ? SERVICE_KEY : ANON_KEY, {
      global: {
        headers: {
          ...(isCron ? {} : { Authorization: auth! }),
          'x-data-category': category,
        },
      },
      auth: { persistSession: false, autoRefreshToken: false },
    })

    if (!isCron) {
      const { data: userData, error: userErr } = await supabase.auth.getUser()
      if (userErr || !userData.user) return json({ error: 'unauthorized' }, 401)
    }

    if (action === 'health') {
      return json({ ok: true, service: 'ava-leads-worker', actions: ['tick', 'run_job', 'health'] })
    }

    // Ensure engine rows exist for staff-triggered ticks.
    if (!isCron) {
      await supabase.rpc('ava_leads_ensure_engine', { p_category: category })
      await supabase.rpc('ava_leads_seed_strategies', { p_category: category })
    }

    let jobId = typeof body.job_id === 'string' ? body.job_id : null

    if (!jobId && action === 'tick') {
      // Pick oldest queued job for this category (service role or RLS).
      const { data: queued } = await supabase
        .from('automation_jobs')
        .select('id')
        .eq('data_category', category)
        .eq('status', 'queued')
        .order('created_at', { ascending: true })
        .limit(1)
      jobId = queued?.[0]?.id ?? null

      // Schedule path: if engine on and Fleet Hunter enabled, enqueue a cycle when idle.
      if (!jobId && isCron) {
        const { data: engines } = await supabase
          .from('ava_leads_engine')
          .select('tenant_id, data_category, master_enabled')
          .eq('master_enabled', true)
          .eq('data_category', category)
          .limit(20)
        for (const e of engines ?? []) {
          const { data: strat } = await supabase
            .from('research_strategies')
            .select('strategy_key, enabled, status')
            .eq('tenant_id', e.tenant_id)
            .eq('data_category', category)
            .eq('strategy_key', 'fleet_hunter')
            .eq('enabled', true)
            .neq('status', 'paused')
            .maybeSingle()
          if (!strat) continue
          const key = `schedule:fleet_hunter_cycle:${category}:${new Date().toISOString().slice(0, 13)}`
          const { data: created } = await supabase.rpc('ava_leads_create_job', {
            p_category: category,
            p_job_type: 'fleet_hunter_cycle',
            p_strategy_key: 'fleet_hunter',
            p_trigger_source: 'schedule',
            p_inputs: { scheduled_hour: new Date().toISOString() },
            p_idempotency_key: key,
          })
          if (created?.id) {
            jobId = created.id
            break
          }
        }
      }
    }

    if (!jobId) return json({ ok: true, action, processed: false, reason: 'no_queued_jobs' })

    const claim = await supabase.rpc('ava_leads_claim_job', {
      p_category: category,
      p_job_id: jobId,
      p_worker: worker,
      p_lease_seconds: 600,
    })
    if (claim.error) {
      return json(
        {
          error: claim.error.message,
          details: claim.error.details ?? claim.error.hint ?? null,
          category,
        },
        400,
      )
    }
    if (!claim.data?.claimed) return json({ ok: true, action, processed: false, reason: 'not_claimed' })

    const job = claim.data.job as Job
    if (job.cancel_requested) {
      await supabase.rpc('ava_leads_update_job', {
        p_category: category,
        p_job_id: job.id,
        p_worker: worker,
        p_status: 'cancelled',
        p_step_key: 'prepare',
        p_step_status: 'cancelled',
      })
      return json({ ok: true, processed: true, status: 'cancelled', job_id: job.id })
    }

    await supabase.rpc('ava_leads_update_job', {
      p_category: category,
      p_job_id: job.id,
      p_worker: worker,
      p_step_key: 'prepare',
      p_step_status: 'completed',
      p_progress: { phase: 'execute', step: 'Executing' },
    })
    await supabase.rpc('ava_leads_update_job', {
      p_category: category,
      p_job_id: job.id,
      p_worker: worker,
      p_step_key: 'execute',
      p_step_status: 'running',
    })

    const report = async (phase: string, step: string, extra: Record<string, unknown> = {}) => {
      await supabase.rpc('ava_leads_update_job', {
        p_category: category,
        p_job_id: job.id,
        p_worker: worker,
        p_progress: { phase, step, pipeline: true, ...extra, updated_at: new Date().toISOString() },
      })
    }

    const result = await executeJob(supabase, job, category, report)

    await supabase.rpc('ava_leads_update_job', {
      p_category: category,
      p_job_id: job.id,
      p_worker: worker,
      p_status: result.ok ? 'completed' : 'failed',
      p_outputs: result.outputs,
      p_progress: {
        phase: 'done',
        step: result.ok ? 'Completed — results stored and accessible' : 'Failed',
        pipeline: true,
        stages_done: result.ok ? ['news', 'opportunities', 'discover', 'enrich', 'store'] : [],
      },
      p_cost_zar: result.cost_zar,
      p_cost_usd: result.cost_usd,
      p_error: result.ok ? null : { message: result.error },
      p_step_key: 'execute',
      p_step_status: result.ok ? 'completed' : 'failed',
    })
    await supabase.rpc('ava_leads_update_job', {
      p_category: category,
      p_job_id: job.id,
      p_worker: worker,
      p_step_key: 'finalise',
      p_step_status: result.ok ? 'completed' : 'skipped',
    })

    return json({ ok: result.ok, processed: true, job_id: job.id, result })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'unexpected' }, 500)
  }
})

type ProgressFn = (phase: string, step: string, extra?: Record<string, unknown>) => Promise<void>

async function executeJob(
  supabase: ReturnType<typeof createClient>,
  job: Job,
  category: string,
  report: ProgressFn,
): Promise<{ ok: boolean; outputs: Record<string, unknown>; cost_zar: number; cost_usd: number; error?: string }> {
  const strategy = job.strategy_key ?? 'fleet_hunter'
  try {
    switch (job.job_type) {
      case 'market_research': {
        const spend: Spend = { cost_usd: 0, searches: 0, pages: 0 }
        const market = await runMarketResearch(supabase, job, category, strategy, report, spend)
        if (!market.ok) {
          return { ok: false, outputs: market.outputs, cost_zar: 0, cost_usd: spend.cost_usd, error: market.error }
        }
        return {
          ok: true,
          outputs: market.outputs,
          cost_zar: market.cost_zar,
          cost_usd: market.cost_usd,
        }
      }
      case 'discover_businesses':
      case 'fleet_hunter_cycle':
        return await runFleetHunterCycle(supabase, job, category, strategy, report)
      case 'enrich_profiles':
        await report('enrich', '4. Deep company briefs via fal (insurance + market)…')
        return await runEnrich(supabase, job, category, report)
      case 'score_and_propose':
        await report('store', '5. Scoring and storing propositions…')
        return await runScorePropose(supabase, job, category)
      default:
        return {
          ok: true,
          outputs: { note: `No specialised handler for ${job.job_type}; marked complete.` },
          cost_zar: 0,
          cost_usd: 0,
        }
    }
  } catch (e) {
    return {
      ok: false,
      outputs: {},
      cost_zar: 0,
      cost_usd: 0,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}

function fleetFilters(job: Job, region: string): Filters {
  const inputs = job.inputs ?? {}
  const area = String(inputs.area ?? region ?? 'Gauteng').trim() || 'Gauteng'
  const want = Math.min(10, Math.max(5, Number(inputs.requested_count ?? 5)))
  return {
    area,
    radius_km: Number(inputs.radius_km ?? 35) || 35,
    business_function: String(inputs.business_function ?? 'courier, last-mile delivery, distribution, logistics fleet'),
    category: String(inputs.category ?? 'Courier / distribution'),
    industry: String(inputs.industry ?? 'logistics'),
    cover_type: String(inputs.cover_type ?? 'Commercial motor'),
    requested_count: want,
  }
}

async function resolveTargetRegion(
  supabase: ReturnType<typeof createClient>,
  job: Job,
): Promise<string> {
  if (typeof job.inputs?.area === 'string' && job.inputs.area.trim()) return job.inputs.area.trim()
  const { data: engine } = await supabase
    .from('ava_leads_engine')
    .select('target_regions')
    .eq('tenant_id', job.tenant_id)
    .eq('data_category', job.data_category)
    .maybeSingle()
  const regions = (engine?.target_regions as string[] | undefined) ?? []
  return regions[0] || 'Gauteng'
}

async function runMarketResearch(
  supabase: ReturnType<typeof createClient>,
  job: Job,
  category: string,
  strategy: string,
  report: ProgressFn = async () => {},
  spend: Spend = { cost_usd: 0, searches: 0, pages: 0 },
  filters?: Filters,
) {
  if (!FAL_KEY) {
    return {
      ok: false as const,
      outputs: {} as Record<string, unknown>,
      cost_zar: 0,
      cost_usd: 0,
      error: 'Live research is not configured: set BCOVERED_FAL_API_KEY (or FAL_KEY) on the Ava Leads worker.',
    }
  }

  const region = filters?.area ?? (await resolveTargetRegion(supabase, job))
  const f = filters ?? fleetFilters(job, region)

  await report('news', `1. Researching fleet / logistics market news in ${f.area}…`, { stage: 'news', area: f.area })
  const areaRes = await researchArea(f, spend)

  const { data: run } = await supabase
    .from('research_runs')
    .insert({
      tenant_id: job.tenant_id,
      data_category: category,
      automation_job_id: job.id,
      strategy_key: strategy,
      status: 'completed',
      summary: areaRes.summary ?? `Live web research for ${f.area} (${f.business_function}).`,
      cost_zar: Math.round(spend.cost_usd * 18 * 100) / 100,
      evidence_count: areaRes.findings.length + areaRes.citations.length,
    })
    .select('id')
    .single()

  await report('news', `1. Storing ${areaRes.findings.length} findings and ${areaRes.citations.length} citations…`, {
    stage: 'news',
    findings: areaRes.findings.length,
  })

  const evidenceRows = [
    ...areaRes.findings.map((finding) => ({
      tenant_id: job.tenant_id,
      data_category: category,
      research_run_id: run?.id,
      url: finding.source_url,
      title: finding.finding.slice(0, 160),
      excerpt: finding.relevance_to_cover,
      reliability: 0.75,
      raw: { published_on: finding.published_on, kind: 'area_finding' },
    })),
    ...areaRes.citations.slice(0, 12).map((url) => ({
      tenant_id: job.tenant_id,
      data_category: category,
      research_run_id: run?.id,
      url,
      title: 'Cited web source',
      excerpt: `Citation from live market research in ${f.area}.`,
      reliability: 0.7,
      raw: { kind: 'citation' },
    })),
  ]
  if (evidenceRows.length) await supabase.from('research_evidence').insert(evidenceRows)

  await report('opportunities', '2. Mapping signal from live findings…', { stage: 'opportunities' })

  const signalKey = `fleet_trend:logistics:${f.area.toLowerCase().replace(/\s+/g, '_')}:${strategy}`
  const signalTitle = `Fleet / logistics activity — ${f.area}`
  const signalSummary =
    areaRes.summary ??
    `Live web research in ${f.area} for ${f.business_function}. Findings are citation-backed.`

  let signalId: string | null = null
  const { data: existingSignal } = await supabase
    .from('market_signals')
    .select('id')
    .eq('tenant_id', job.tenant_id)
    .eq('data_category', category)
    .eq('signal_key', signalKey)
    .maybeSingle()

  if (existingSignal?.id) {
    signalId = existingSignal.id
    await supabase
      .from('market_signals')
      .update({
        title: signalTitle,
        summary: signalSummary,
        strength: Math.min(0.95, 0.55 + areaRes.findings.length * 0.04),
        research_run_id: run?.id,
        status: 'active',
        region: f.area,
        detected_at: new Date().toISOString(),
      })
      .eq('id', existingSignal.id)
  } else {
    const { data: signal } = await supabase
      .from('market_signals')
      .insert({
        tenant_id: job.tenant_id,
        data_category: category,
        signal_key: signalKey,
        title: signalTitle,
        summary: signalSummary,
        signal_type: 'fleet_trend',
        industry: f.industry,
        region: f.area,
        strength: Math.min(0.95, 0.55 + areaRes.findings.length * 0.04),
        research_run_id: run?.id,
        status: 'active',
      })
      .select('id')
      .single()
    signalId = signal?.id ?? null
  }

  if (signalId) {
    const oppTitle = `Commercial motor + fleet cover — ${f.area}`
    const { data: existingOpp } = await supabase
      .from('market_opportunities')
      .select('id')
      .eq('tenant_id', job.tenant_id)
      .eq('data_category', category)
      .eq('strategy_key', strategy)
      .eq('title', oppTitle)
      .maybeSingle()

    const oppBody = {
      signal_id: signalId,
      summary: `Identify real ${f.business_function} businesses in ${f.area} with fleet exposure for commercial motor / tracking cover.`,
      products: ['commercial_motor', 'cartrack', 'goods_in_transit'],
      target_industries: ['logistics', 'courier', 'distribution'],
      target_regions: [f.area],
      status: 'open',
    }

    if (existingOpp?.id) {
      await supabase.from('market_opportunities').update(oppBody).eq('id', existingOpp.id)
    } else {
      await supabase.from('market_opportunities').insert({
        tenant_id: job.tenant_id,
        data_category: category,
        strategy_key: strategy,
        title: oppTitle,
        ...oppBody,
      })
    }
  }

  return {
    ok: true as const,
    outputs: {
      signal_id: signalId,
      research_run_id: run?.id,
      area: f.area,
      localities: areaRes.localities,
      findings: areaRes.findings.length,
      citations: areaRes.citations.length,
      filters: f,
    },
    cost_zar: Math.round(spend.cost_usd * 18 * 100) / 100,
    cost_usd: spend.cost_usd,
    filters: f,
    localities: areaRes.localities,
    spend,
  }
}

async function runFleetHunterCycle(
  supabase: ReturnType<typeof createClient>,
  job: Job,
  category: string,
  strategy: string,
  report: ProgressFn = async () => {},
) {
  if (!FAL_KEY) {
    return {
      ok: false,
      outputs: {},
      cost_zar: 0,
      cost_usd: 0,
      error: 'Live research is not configured: set BCOVERED_FAL_API_KEY (or FAL_KEY) on the Ava Leads worker.',
    }
  }

  const spend: Spend = { cost_usd: 0, searches: 0, pages: 0 }
  const region = await resolveTargetRegion(supabase, job)
  const filters = fleetFilters(job, region)
  const market = await runMarketResearch(supabase, job, category, strategy, report, spend, filters)
  if (!market.ok) {
    return { ok: false, outputs: market.outputs, cost_zar: 0, cost_usd: spend.cost_usd, error: market.error }
  }

  const localities = market.localities?.length ? market.localities : [filters.area]
  const want = filters.requested_count ?? 5

  await report('discover', `3. Finding real companies in ${filters.area} (web search)…`, {
    stage: 'discover',
    signal_id: market.outputs.signal_id,
    want,
  })

  // Ask the search model for extra candidates — verification drops many.
  const candidates = await discover(filters, localities, [], Math.max(want * 2, 8), spend, 0)
  await report('discover', `3. Found ${candidates.length} candidates — verifying public pages…`, {
    stage: 'discover',
    candidates: candidates.length,
  })

  const created: string[] = []
  const rejected: Array<{ name: string; reason: string }> = []
  const targetLeads = want
  // Verify more candidates than target — many fail page grounding.
  const maxVerify = Math.min(candidates.length, Math.max(targetLeads * 3, 10))

  await report('enrich', `4. Verifying company websites until ${targetLeads} leads…`, {
    stage: 'enrich',
    companies_planned: maxVerify,
    target: targetLeads,
  })

  for (let i = 0; i < maxVerify && created.length < targetLeads; i++) {
    const c = candidates[i]!
    await report('enrich', `4. Checking ${c.business_name} (${created.length}/${targetLeads} saved, ${i + 1}/${maxVerify})…`, {
      stage: 'enrich',
      company: c.business_name,
      index: i + 1,
      total: maxVerify,
      saved: created.length,
    })
    const pagesLeft = Math.max(2, 40 - spend.pages)
    if (pagesLeft <= 0) break
    const verified = await verifyCandidate(c, filters, localities, pagesLeft, spend)
    if (!verified.lead) {
      rejected.push({ name: c.business_name, reason: verified.reason ?? 'Did not pass page checks' })
      continue
    }
    const lead = verified.lead
    const { data: prospect } = await supabase.rpc('ava_leads_upsert_prospect', {
      p_category: category,
      p_business_name: lead.business_name,
      p_area: lead.area,
      p_email: lead.email,
      p_website: lead.website,
      p_industry: lead.industry,
      p_business_function: lead.business_function,
      p_profile: {
        business_activity: { value: lead.business_function, status: 'reported' },
        address: { value: lead.address, status: 'reported' },
        cover_fit: { value: lead.cover_fit, status: 'inferred' },
        phone: { value: lead.phone, status: lead.phone ? 'reported' : 'unknown' },
      },
      p_evidence: [
        {
          source: 'company_website',
          url: lead.website,
          retrieved_at: lead.retrieved_at,
          note: lead.email
            ? 'Verified against public pages (email + location + activity).'
            : 'Verified against public pages (location + activity; email not published).',
        },
        ...(lead.email_source_url
          ? [{ source: 'email_page', url: lead.email_source_url, retrieved_at: lead.retrieved_at }]
          : []),
        {
          source: 'activity_page',
          url: lead.activity_source_url,
          quote: lead.activity_quote,
          retrieved_at: lead.retrieved_at,
        },
      ],
      p_strategy_key: strategy,
      p_signal_id: market.outputs.signal_id,
      p_is_sample: false,
    })
    if (prospect?.id) {
      created.push(prospect.id)
      const observations = [
        {
          tenant_id: job.tenant_id,
          data_category: category,
          prospect_id: prospect.id,
          field_key: 'business_activity',
          field_area: 'operations',
          value: { value: lead.business_function, quote: lead.activity_quote },
          verification_status: 'reported',
          confidence: 0.85,
          source_url: lead.activity_source_url,
        },
      ]
      if (lead.email) {
        observations.push({
          tenant_id: job.tenant_id,
          data_category: category,
          prospect_id: prospect.id,
          field_key: 'published_email',
          field_area: 'contact',
          value: { email: lead.email },
          verification_status: 'verified',
          confidence: 0.9,
          source_url: lead.email_source_url,
        })
      }
      await supabase.from('prospect_observations').insert(observations)
      await supabase
        .from('lead_prospects')
        .update({
          phone: lead.phone,
          address: lead.address,
          profile_completeness: lead.email ? 70 : 55,
          intelligence_stage: 'profile',
          contact_eligible: false,
          verification_summary: {
            verified: lead.email ? 2 : 1,
            reported: 2,
            inferred: 1,
            estimated: 0,
            unknown: lead.email ? 1 : 2,
          },
          research: lead.research ?? {},
          updated_at: new Date().toISOString(),
        })
        .eq('id', prospect.id)
    }
  }

  await report('store', `5. Stored ${created.length} verified companies (${rejected.length} rejected)`, {
    stage: 'store',
    prospects_upserted: created.length,
    rejected: rejected.length,
  })

  return {
    ok: true,
    outputs: {
      ...market.outputs,
      prospects_upserted: created,
      rejected,
      candidates_found: candidates.length,
      spend,
    },
    cost_zar: Math.round(spend.cost_usd * 18 * 100) / 100,
    cost_usd: spend.cost_usd,
  }
}

async function runEnrich(
  supabase: ReturnType<typeof createClient>,
  job: Job,
  category: string,
  report: (phase: string, step: string, extra?: Record<string, unknown>) => Promise<void>,
) {
  if (!FAL_KEY) {
    return {
      ok: false,
      outputs: {},
      cost_zar: 0,
      cost_usd: 0,
      error: 'fal is not configured: set BCOVERED_FAL_API_KEY as an Edge Function secret.',
    }
  }

  const ids = Array.isArray(job.inputs?.prospect_ids)
    ? (job.inputs.prospect_ids as unknown[]).map(String).filter(Boolean)
    : []
  const limit = Math.min(8, Math.max(1, Number(job.inputs?.limit ?? (ids.length || 5))))

  let query = supabase
    .from('lead_prospects')
    .select('id, business_name, website, area, industry, business_function, address, profile, research, profile_completeness')
    .eq('tenant_id', job.tenant_id)
    .eq('data_category', category)
    .order('updated_at', { ascending: true })
    .limit(limit)

  if (ids.length) {
    query = query.in('id', ids.slice(0, limit))
  } else {
    query = query.eq('source_strategy_key', job.strategy_key ?? 'fleet_hunter')
  }

  const { data: prospects, error } = await query
  if (error) {
    return { ok: false, outputs: {}, cost_zar: 0, cost_usd: 0, error: error.message }
  }

  const spend: Spend = { cost_usd: 0, searches: 0, pages: 0 }
  const enriched: Array<{ id: string; name: string; confidence: number }> = []
  const failed: Array<{ id: string; name: string; reason: string }> = []

  for (let i = 0; i < (prospects ?? []).length; i++) {
    const p = prospects![i]!
    await report('enrich', `4. Deep brief ${i + 1}/${prospects!.length}: ${p.business_name}`, {
      stage: 'enrich',
      prospect_id: p.id,
      index: i + 1,
      total: prospects!.length,
    })
    try {
      const brief = await enrichProspectBrief(
        {
          business_name: String(p.business_name),
          website: p.website,
          area: p.area,
          industry: p.industry,
          business_function: p.business_function,
          address: p.address,
        },
        spend,
      )
      const prevProfile = p.profile && typeof p.profile === 'object' && !Array.isArray(p.profile) ? (p.profile as Record<string, unknown>) : {}
      const prevResearch = p.research && typeof p.research === 'object' && !Array.isArray(p.research) ? (p.research as Record<string, unknown>) : {}
      const field = (value: string, status: 'inferred' | 'reported' = 'inferred') => ({ value, status })
      const profile = {
        ...prevProfile,
        company_overview: field(brief.company_overview),
        what_they_do: field(brief.what_they_do),
        fleet_or_assets: field(brief.fleet_or_assets),
        locations: field(brief.locations),
        size_signals: field(brief.size_signals),
        insurance_outlook: field(brief.insurance_outlook),
        recommended_covers: {
          value: brief.recommended_covers.join(', ') || '—',
          status: 'inferred',
        },
        market_summary: field(brief.market_summary),
        competitors: {
          value: brief.competitors.length
            ? brief.competitors.map((c) => `${c.name}${c.note ? ` — ${c.note}` : ''}`).join('; ')
            : 'Not confirmed from public sources',
          status: brief.competitors.length ? 'inferred' : 'unknown',
        },
        broker_talking_points: {
          value: brief.broker_talking_points.join(' · ') || '—',
          status: 'inferred',
        },
      }
      const completeness = Math.min(
        100,
        Math.max(Number(p.profile_completeness ?? 0), Math.round(55 + brief.confidence * 40)),
      )
      await supabase
        .from('lead_prospects')
        .update({
          profile,
          research: {
            ...prevResearch,
            broker_brief: brief,
            enriched_at: new Date().toISOString(),
            enrich_model: brief.model,
            enrich_citations: brief.citations,
          },
          profile_completeness: completeness,
          intelligence_stage: 'enrich',
          next_review_at: new Date(Date.now() + 7 * 86400000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', p.id)

      await supabase.from('prospect_observations').insert([
        {
          tenant_id: job.tenant_id,
          data_category: category,
          prospect_id: p.id,
          field_key: 'insurance_outlook',
          field_area: 'insurance',
          value: { outlook: brief.insurance_outlook, covers: brief.recommended_covers },
          verification_status: 'inferred',
          confidence: brief.confidence,
          source_url: p.website,
        },
        {
          tenant_id: job.tenant_id,
          data_category: category,
          prospect_id: p.id,
          field_key: 'market_competitors',
          field_area: 'market',
          value: { market_summary: brief.market_summary, competitors: brief.competitors },
          verification_status: 'inferred',
          confidence: brief.confidence,
          source_url: brief.citations[0] ?? p.website,
        },
      ])
      enriched.push({ id: p.id, name: String(p.business_name), confidence: brief.confidence })
    } catch (e) {
      failed.push({
        id: p.id,
        name: String(p.business_name),
        reason: e instanceof Error ? e.message : String(e),
      })
    }
  }

  await report('store', `5. Deep-enriched ${enriched.length} companies (${failed.length} failed)`, {
    stage: 'store',
    enriched: enriched.length,
    failed: failed.length,
  })

  return {
    ok: true,
    outputs: { enriched, failed, spend },
    cost_zar: Math.round(spend.cost_usd * 18 * 100) / 100,
    cost_usd: spend.cost_usd,
  }
}

async function runScorePropose(supabase: ReturnType<typeof createClient>, job: Job, category: string) {
  const { data: prospects } = await supabase
    .from('lead_prospects')
    .select('id, business_name, profile_completeness, industry')
    .eq('tenant_id', job.tenant_id)
    .eq('data_category', category)
    .eq('source_strategy_key', job.strategy_key ?? 'fleet_hunter')
    .limit(15)

  const scored: unknown[] = []
  for (const p of prospects ?? []) {
    const completeness = Number(p.profile_completeness ?? 0)
    const components = {
      product_fit: p.industry && /logistics|courier|transport|field/i.test(String(p.industry)) ? 90 : 70,
      commercial_potential: 75,
      signal_strength: 80,
      timing: 70,
      evidence_quality: Math.min(90, 40 + completeness / 2),
      profile_completeness: completeness,
    }
    const { data: score } = await supabase.rpc('ava_leads_score_prospect', {
      p_category: category,
      p_prospect_id: p.id,
      p_components: components,
    })
    if (score && Number(score.total_score) >= 60) {
      await supabase.from('prospect_propositions').insert({
        tenant_id: job.tenant_id,
        data_category: category,
        prospect_id: p.id,
        title: `Fleet insurance review for ${p.business_name}`,
        body:
          'Focus the initial engagement on fleet expansion and reducing the administrative burden of vehicle schedules, tracking compliance and insurance policies. Offer a fleet insurance review rather than a generic quotation. Research assumptions must be verified before underwriting.',
        products: ['commercial_motor', 'cartrack', 'goods_in_transit'],
        status: 'ready',
        created_by: 'ava',
      })
      await supabase
        .from('lead_prospects')
        .update({ intelligence_stage: 'proposition', updated_at: new Date().toISOString() })
        .eq('id', p.id)
    }
    scored.push(score)
  }
  return { ok: true, outputs: { scored }, cost_zar: (prospects ?? []).length * 0.1, cost_usd: 0 }
}
