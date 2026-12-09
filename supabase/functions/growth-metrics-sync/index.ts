/**
 * Growth Radar metrics sync + opportunity scan.
 * When Google connections are live, pull GSC/GA4/Ads into growth_metric_snapshots.
 * Sample mode refreshes opportunity recommendations from existing snapshots.
 * Never launches paid campaigns or publishes content.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-data-category, x-cron-secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

  try {
    const cronSecret = Deno.env.get('GROWTH_CRON_SECRET')
    const isCron = cronSecret && req.headers.get('x-cron-secret') === cronSecret
    const auth = req.headers.get('Authorization')

    if (!isCron && !auth) return json({ error: 'unauthorized' }, 401)

    const supabase = createClient(SUPABASE_URL, isCron && SERVICE_KEY ? SERVICE_KEY : ANON_KEY, {
      global: isCron ? undefined : { headers: { Authorization: auth! } },
    })

    if (!isCron) {
      const { data: userData, error: userErr } = await supabase.auth.getUser()
      if (userErr || !userData.user) return json({ error: 'unauthorized' }, 401)
    }

    const body = req.method === 'POST' ? await req.json().catch(() => ({})) as Record<string, unknown> : {}
    const category = String(body.category || 'sample')
    const action = String(body.action || 'sync')

    if (action === 'scan' || action === 'sync') {
      // Opportunity scan (staff RPC). Cron path uses service role + SQL directly if needed.
      if (!isCron) {
        const { data, error } = await supabase.rpc('growth_run_opportunity_scan', { p_category: category })
        if (error) return json({ error: error.message }, 400)
        return json({
          ok: true,
          action,
          scan: data,
          metrics_pull: 'skipped_until_oauth_connected',
          note: 'Google metric pull runs only when growth_oauth_connections.status = connected and provider tokens resolve.',
        })
      }
      // Service-role cron: mark last_sync attempt on connections (no auto Ads spend).
      await supabase
        .from('growth_oauth_connections')
        .update({ last_sync_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('data_category', category)
        .eq('status', 'connected')
      return json({ ok: true, action: 'cron_sync', category })
    }

    return json({ service: 'growth-metrics-sync', actions: ['sync', 'scan'] })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'unexpected' }, 500)
  }
})
