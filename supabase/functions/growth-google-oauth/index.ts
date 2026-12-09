/**
 * Growth Radar Google OAuth stub.
 * Stores connection status on growth_oauth_connections; token material must live in
 * Edge secrets (GROWTH_GOOGLE_CLIENT_ID / GROWTH_GOOGLE_CLIENT_SECRET / per-tenant vault refs).
 * Does not launch Ads or publish content.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const CLIENT_ID = Deno.env.get('GROWTH_GOOGLE_CLIENT_ID') ?? ''
const CLIENT_SECRET = Deno.env.get('GROWTH_GOOGLE_CLIENT_SECRET') ?? ''

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-data-category',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const PROVIDERS = ['gsc', 'ga4', 'google_ads', 'keyword_planner', 'gbp'] as const
type Provider = (typeof PROVIDERS)[number]

const SCOPES: Record<Provider, string[]> = {
  gsc: ['https://www.googleapis.com/auth/webmasters.readonly'],
  ga4: ['https://www.googleapis.com/auth/analytics.readonly'],
  google_ads: ['https://www.googleapis.com/auth/adwords'],
  keyword_planner: ['https://www.googleapis.com/auth/adwords'],
  gbp: ['https://www.googleapis.com/auth/business.manage'],
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

  try {
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'unauthorized' }, 401)
    const supabase = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: auth } },
    })
    const { data: userData, error: userErr } = await supabase.auth.getUser()
    if (userErr || !userData.user) return json({ error: 'unauthorized' }, 401)

    const url = new URL(req.url)
    const path = url.pathname.replace(/\/+$/, '')

    if (req.method === 'GET' && path.endsWith('/status')) {
      const category = url.searchParams.get('category') || 'sample'
      const { data, error } = await supabase.rpc('growth_list_oauth_connections', { p_category: category })
      if (error) return json({ error: error.message }, 400)
      return json({
        connections: data,
        oauth_configured: Boolean(CLIENT_ID && CLIENT_SECRET),
        note: 'GBP remains unavailable until Google grants Business Profile API access for the brokerage.',
      })
    }

    if (req.method === 'POST' && path.endsWith('/start')) {
      const body = await req.json().catch(() => ({})) as { provider?: string; category?: string }
      const provider = body.provider as Provider
      if (!PROVIDERS.includes(provider)) return json({ error: 'unknown_provider' }, 400)
      if (provider === 'gbp') {
        return json({
          status: 'unavailable',
          detail: 'Google Business Profile API access is subject to eligibility and is not auto-enabled.',
        })
      }
      if (!CLIENT_ID || !CLIENT_SECRET) {
        return json({
          status: 'pending',
          detail: 'Set GROWTH_GOOGLE_CLIENT_ID and GROWTH_GOOGLE_CLIENT_SECRET on this function, then retry.',
          auth_url: null,
          scopes: SCOPES[provider],
        })
      }
      // Auth URL only — callback exchange is configured per environment.
      const redirect = `${SUPABASE_URL}/functions/v1/growth-google-oauth/callback`
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      authUrl.searchParams.set('client_id', CLIENT_ID)
      authUrl.searchParams.set('redirect_uri', redirect)
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('access_type', 'offline')
      authUrl.searchParams.set('prompt', 'consent')
      authUrl.searchParams.set('scope', SCOPES[provider].join(' '))
      authUrl.searchParams.set('state', JSON.stringify({ provider, category: body.category || 'live', uid: userData.user.id }))
      return json({ status: 'pending', auth_url: authUrl.toString(), scopes: SCOPES[provider] })
    }

    if (req.method === 'POST' && path.endsWith('/revoke')) {
      const body = await req.json().catch(() => ({})) as { provider?: string; category?: string }
      const category = body.category || 'sample'
      const provider = body.provider
      if (!provider || !PROVIDERS.includes(provider as Provider)) return json({ error: 'unknown_provider' }, 400)
      const { error } = await supabase
        .from('growth_oauth_connections')
        .update({ status: 'revoked', revoked_at: new Date().toISOString(), secret_ref: null, updated_at: new Date().toISOString() })
        .eq('provider', provider)
        .eq('data_category', category)
      if (error) return json({ error: error.message }, 400)
      return json({ ok: true, provider, status: 'revoked' })
    }

    return json({
      service: 'growth-google-oauth',
      endpoints: ['GET /status', 'POST /start', 'POST /revoke'],
      providers: PROVIDERS,
    })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'unexpected' }, 500)
  }
})
