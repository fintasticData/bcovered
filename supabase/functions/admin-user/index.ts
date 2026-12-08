/**
 * System Admin: create a Supabase Auth user (service role) then ensure app_users + optional org assignment.
 * Caller must present a JWT belonging to a platform_admin.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-data-category',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') {
    return json({ error: 'POST required' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const authHeader = req.headers.get('Authorization') ?? ''

  const userClient = createClient(supabaseUrl, anon, {
    global: { headers: { Authorization: authHeader } },
  })
  const admin = createClient(supabaseUrl, service)

  const { data: userData, error: userErr } = await userClient.auth.getUser()
  if (userErr || !userData.user) return json({ error: 'Not authenticated' }, 401)

  const { data: staff } = await admin
    .from('platform_staff')
    .select('role, revoked_at')
    .eq('user_id', userData.user.id)
    .eq('role', 'platform_admin')
    .is('revoked_at', null)
    .maybeSingle()

  if (!staff) return json({ error: 'Platform administrator required' }, 403)

  let body: {
    email?: string
    password?: string
    full_name?: string
    org_node_id?: string
    assignment_kind?: string
    role_label?: string
    grant_authority?: boolean
    temporary_password?: boolean
  }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }

  const email = (body.email ?? '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Valid email required' }, 400)

  const password =
    body.password?.trim() ||
    (body.temporary_password !== false ? cryptoRandomPassword() : '')
  if (password.length < 8) return json({ error: 'Password must be at least 8 characters' }, 400)

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: body.full_name ?? email.split('@')[0] },
  })

  if (createErr || !created.user) {
    // If user already exists, look them up and continue assignment
    if (createErr?.message?.toLowerCase().includes('already')) {
      const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
      const existing = listed?.users?.find((u) => u.email?.toLowerCase() === email)
      if (!existing) return json({ error: createErr.message }, 400)
      return await finishAssign(admin, userClient, {
        user_id: existing.id,
        email,
        full_name: body.full_name,
        org_node_id: body.org_node_id,
        assignment_kind: body.assignment_kind,
        role_label: body.role_label,
        grant_authority: body.grant_authority,
        created: false,
        temporary_password: null,
      })
    }
    return json({ error: createErr?.message ?? 'Create user failed' }, 400)
  }

  return await finishAssign(admin, userClient, {
    user_id: created.user.id,
    email,
    full_name: body.full_name,
    org_node_id: body.org_node_id,
    assignment_kind: body.assignment_kind,
    role_label: body.role_label,
    grant_authority: body.grant_authority,
    created: true,
    temporary_password: body.password ? null : password,
  })
})

async function finishAssign(
  admin: ReturnType<typeof createClient>,
  userClient: ReturnType<typeof createClient>,
  a: {
    user_id: string
    email: string
    full_name?: string
    org_node_id?: string
    assignment_kind?: string
    role_label?: string
    grant_authority?: boolean
    created: boolean
    temporary_password: string | null
  },
) {
  const { error: ensureErr } = await userClient.rpc('admin_ensure_app_user', {
    p_user_id: a.user_id,
    p_email: a.email,
    p_full_name: a.full_name ?? null,
    p_role: 'broker',
  })
  if (ensureErr) {
    // Service-role direct upsert (RPC needs caller JWT for platform_admin check)
    const orgId = 'a0000000-0000-4000-8000-000000000001'
    const { error: upsertErr } = await admin.from('app_users').upsert(
      {
        id: a.user_id,
        email: a.email,
        full_name: a.full_name ?? a.email.split('@')[0],
        role: 'broker',
        tenant_id: orgId,
        active_organisation_id: orgId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    )
    if (upsertErr) return json({ error: upsertErr.message, user_id: a.user_id, created: a.created }, 400)
  }

  let assignment = null
  if (a.org_node_id) {
    const { data, error } = await userClient.rpc('admin_assign_user', {
      p_user_id: a.user_id,
      p_org_node_id: a.org_node_id,
      p_assignment_kind: a.assignment_kind ?? 'membership',
      p_role_label: a.role_label ?? 'representative',
      p_grant_authority: Boolean(a.grant_authority),
      p_notes: 'Created via Admin Trix',
      p_idempotency_key: `create-assign:${a.user_id}:${a.org_node_id}`,
    })
    if (error) return json({ error: error.message, user_id: a.user_id, created: a.created }, 400)
    assignment = data
  }

  return json({
    ok: true,
    created: a.created,
    user_id: a.user_id,
    email: a.email,
    temporary_password: a.temporary_password,
    assignment,
  })
}

function cryptoRandomPassword() {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return `Bc${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}!`
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}
