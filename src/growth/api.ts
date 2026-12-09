import { CopilotError } from '@/copilot/api'
import { supabase } from '@/lib/supabase/client'

export type GrowthCategory = 'sample' | 'live'

export type GrowthEnquiryInput = {
  first_names: string
  surname: string
  phone: string
  email: string
  interest: string
  message?: string
  consent: boolean
  category?: GrowthCategory
  growth_source: 'growth_microsite' | 'growth_landing' | 'growth_tool'
  page_path?: string
  tool_slug?: string
  microsite_slug?: string
  campaign?: string
  keyword?: string
  utm?: Record<string, string>
  referral_code?: string
}

export type GrowthEnquiryResult = {
  ok: true
  reference: string
  enquiry_id?: string
  referrer_name: string
  brokerage: string
  category: GrowthCategory
  growth_source: string
  person_id?: string | null
  customer_id?: string | null
  assigned_member_id?: string
  open_path?: string
}

function clientKey(source: string) {
  return `growth:${source}:${crypto.randomUUID()}`
}

export async function growthGetMicrosite(slug: string, category: GrowthCategory = 'sample') {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_get_published_microsite', {
    p_slug: slug,
    p_category: category,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  return data as Record<string, unknown> | null
}

export async function growthGetLanding(slug: string, category: GrowthCategory = 'sample') {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_get_published_landing', {
    p_slug: slug,
    p_category: category,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  return data as Record<string, unknown> | null
}

export async function growthGetTool(slug: string, category: GrowthCategory = 'sample') {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_get_published_tool', {
    p_slug: slug,
    p_category: category,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  return data as Record<string, unknown> | null
}

export async function growthListPublishedPaths(category: GrowthCategory = 'sample') {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_list_published_paths', { p_category: category })
  if (error) throw new CopilotError(400, error.details || error.message)
  return (data ?? []) as Array<{ path: string; type: string; meta_title?: string; meta_description?: string }>
}

export async function growthSubmitEnquiry(input: GrowthEnquiryInput): Promise<GrowthEnquiryResult> {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const category = input.category ?? 'sample'
  const { data, error } = await supabase.rpc('growth_submit_enquiry', {
    p_first_names: input.first_names.trim(),
    p_surname: input.surname.trim(),
    p_phone: input.phone.trim() || null,
    p_email: input.email.trim() || null,
    p_interest: input.interest.trim() || null,
    p_message: input.message?.trim() || null,
    p_consent: input.consent,
    p_client_key: clientKey(input.growth_source),
    p_category: category,
    p_growth_source: input.growth_source,
    p_page_path: input.page_path ?? null,
    p_tool_slug: input.tool_slug ?? null,
    p_microsite_slug: input.microsite_slug ?? null,
    p_campaign: input.campaign ?? null,
    p_keyword: input.keyword ?? null,
    p_utm: input.utm ?? {},
    p_referral_code: input.referral_code ?? null,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  if (!data || typeof data !== 'object' || !(data as { ok?: boolean }).ok) {
    throw new CopilotError(400, 'Enquiry could not be saved.')
  }
  return data as GrowthEnquiryResult
}

export async function growthListInbound(category: GrowthCategory = 'sample', limit = 50) {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_list_inbound_enquiries', {
    p_category: category,
    p_limit: limit,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  return (data ?? []) as Array<Record<string, unknown>>
}

export async function growthRadarMetrics(filters: {
  category?: GrowthCategory
  broker_id?: string | null
  geo?: string | null
  campaign?: string | null
  product?: string | null
  keyword?: string | null
} = {}) {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_radar_metrics', {
    p_category: filters.category ?? 'sample',
    p_broker_id: filters.broker_id ?? null,
    p_geo: filters.geo ?? null,
    p_campaign: filters.campaign ?? null,
    p_product: filters.product ?? null,
    p_keyword: filters.keyword ?? null,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  return data as { rows: Array<Record<string, unknown>>; totals: Record<string, number> }
}

export async function growthListRecommendations(category: GrowthCategory = 'sample', status?: string | null) {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_list_recommendations', {
    p_category: category,
    p_status: status ?? null,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  return (data ?? []) as Array<Record<string, unknown>>
}

export async function growthSetRecommendationStatus(id: string, status: string, category: GrowthCategory = 'sample') {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_set_recommendation_status', {
    p_id: id,
    p_status: status,
    p_category: category,
  })
  if (error) throw new CopilotError(400, error.details || error.message)
  return data as { ok: boolean; id: string; status: string }
}

export async function growthListOauth(category: GrowthCategory = 'sample') {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc('growth_list_oauth_connections', { p_category: category })
  if (error) throw new CopilotError(400, error.details || error.message)
  return (data ?? []) as Array<Record<string, unknown>>
}

export async function growthSaveToolRun(input: {
  tenant_id: string
  tool_id: string
  session_key: string
  inputs: Record<string, unknown>
  outputs: Record<string, unknown>
  category?: GrowthCategory
}) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('growth_tool_runs')
    .insert({
      tenant_id: input.tenant_id,
      data_category: input.category ?? 'sample',
      tool_id: input.tool_id,
      session_key: input.session_key,
      inputs: input.inputs,
      outputs: input.outputs,
    })
    .select('id')
    .maybeSingle()
  if (error) return null
  return data?.id as string | undefined
}

export function growthEnquiryError(err: unknown): string {
  if (err instanceof CopilotError) return err.message
  if (err instanceof Error) return err.message
  return 'Something went wrong sending your enquiry. Please try again.'
}

export function readUtm(search: string): Record<string, string> {
  const p = new URLSearchParams(search)
  const out: Record<string, string> = {}
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) {
    const v = p.get(k)
    if (v) out[k] = v
  }
  return out
}
