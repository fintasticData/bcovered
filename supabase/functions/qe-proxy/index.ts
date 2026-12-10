// QE External Quote API proxy. Partner URL + API key stay in Edge secrets (QE_API_URL, QE_API_KEY).
// Demo/sample UI must never reach generate with environment=live and sample book data.
import { Hono, type Context, type Next } from 'hono'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const QE_API_URL = (Deno.env.get('QE_API_URL') ?? '').replace(/\/+$/, '')
const QE_API_KEY = Deno.env.get('QE_API_KEY') ?? ''
const CONFIGURED = Boolean(QE_API_URL && QE_API_KEY)
/** Live quoting on by default after QE sign-off; set QE_LIVE_ENABLED=false to lock again. */
const LIVE_ENABLED = (Deno.env.get('QE_LIVE_ENABLED') ?? 'true') === 'true'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-data-category',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

// Partner secret is https://orchestrator.ix.co.za/{partner} (no /QE).
// The portal route is /{partner}/QE/api/v1/request/external/generate.
// If QE_API_URL already ends in /QE, do not prefix again.
function portalPath(suffix: string): string {
  const path = suffix.startsWith('/') ? suffix : `/${suffix}`
  try {
    if (/\/qe$/i.test(new URL(QE_API_URL).pathname)) return path
  } catch {
    /* use prefixed path */
  }
  return `/QE${path}`
}

const GENERATE_PATH = Deno.env.get('QE_GENERATE_PATH') || portalPath('/api/v1/request/external/generate')
const RESULT_PATH = Deno.env.get('QE_RESULT_PATH') || portalPath('/api/v1/request/external/result')

type QeEnvironment = 'test' | 'live'

class QeError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[truncated]'
  if (value == null) return value
  if (typeof value === 'string') {
    if (value.length > 400) return `${value.slice(0, 400)}…`
    // Never echo anything that looks like a key
    if (/api[_-]?key|bearer\s/i.test(value)) return '[redacted]'
    return value
  }
  if (typeof value !== 'object') return value
  if (Array.isArray(value)) return value.slice(0, 40).map((v) => sanitizePayload(v, depth + 1))
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (/api[_-]?key|authorization|password|secret/i.test(k)) {
      out[k] = '[redacted]'
      continue
    }
    out[k] = sanitizePayload(v, depth + 1)
  }
  return out
}

async function qeFetch(path: string, init?: RequestInit) {
  if (!CONFIGURED) throw new QeError(503, 'QE is not configured: set QE_API_URL and QE_API_KEY as Edge Function secrets.')
  const url = `${QE_API_URL}${path.startsWith('/') ? path : `/${path}`}`
  // Partner External Quote docs use X-Api-Key; some IX portals expect Bearer. Send both (same secret value).
  const res = await fetch(url, {
    ...init,
    headers: {
      'X-Api-Key': QE_API_KEY,
      Authorization: `Bearer ${QE_API_KEY}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  const text = await res.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = { raw: text.slice(0, 500) }
  }
  if (!res.ok) {
    const detail =
      (body as { message?: string; error?: string; title?: string; Message?: string } | null)?.message ??
      (body as { Message?: string } | null)?.Message ??
      (body as { error?: string } | null)?.error ??
      (body as { title?: string } | null)?.title ??
      (typeof body === 'string' ? body : null) ??
      `QE request failed (${res.status})`
    const pathHint = path.split('?')[0]
    const msg = typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 400)
    throw new QeError(
      res.status >= 500 ? 502 : res.status,
      `${msg} (upstream ${res.status} ${pathHint})`,
    )
  }
  return body
}

/** Keep only fields proven to work on POST …/external/generate (extra keys → ASP.NET 400). */
function thinExternalRequest(r: Record<string, unknown>): Record<string, unknown> {
  const ph = (r.policyholder ?? {}) as Record<string, unknown>
  const addr = (ph.address ?? {}) as Record<string, unknown>
  const licence = ph.licence && typeof ph.licence === 'object' ? (ph.licence as Record<string, unknown>) : null
  const noClaim = ph.noClaim && typeof ph.noClaim === 'object' ? (ph.noClaim as Record<string, unknown>) : null
  const vehiclesIn = Array.isArray(r.vehicles) ? r.vehicles : []
  const vehicles = vehiclesIn.map((raw) => {
    const v = (raw ?? {}) as Record<string, unknown>
    const out: Record<string, unknown> = { meadCode: v.meadCode, year: v.year }
    if (typeof v.colour === 'string' && v.colour) out.colour = v.colour
    if (v.cover != null && v.cover !== '') out.cover = v.cover
    return out
  })
  const policyholder: Record<string, unknown> = {
    name: ph.name,
    surname: ph.surname,
    idNumber: ph.idNumber,
    address: {
      suburb: addr.suburb,
      postalCode: addr.postalCode,
      ...(typeof addr.street === 'string' && addr.street ? { street: addr.street } : {}),
    },
  }
  if (typeof ph.mobile === 'string' && ph.mobile) policyholder.mobile = ph.mobile
  if (typeof ph.email === 'string' && ph.email) policyholder.email = ph.email
  if (licence) {
    const lic: Record<string, unknown> = {}
    if (typeof licence.code === 'string' && licence.code) lic.code = licence.code
    if (typeof licence.issueDate === 'string' && licence.issueDate) lic.issueDate = licence.issueDate
    if (Object.keys(lic).length) policyholder.licence = lic
  }
  if (noClaim) {
    const nc: Record<string, unknown> = {}
    if (typeof noClaim.noClaimYears === 'number') nc.noClaimYears = noClaim.noClaimYears
    if (typeof noClaim.insuredYears === 'number') nc.insuredYears = noClaim.insuredYears
    if (Object.keys(nc).length) policyholder.noClaim = nc
  }
  return {
    hasITCConsent: r.hasITCConsent === true,
    source: typeof r.source === 'string' && r.source ? r.source : 'ExternalAPI',
    policyholder,
    vehicles,
  }
}

function validateMotorRequest(request: unknown): { ok: true; request: Record<string, unknown> } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (!request || typeof request !== 'object') return { ok: false, errors: ['Request body must be a JSON object.'] }
  const r = thinExternalRequest(request as Record<string, unknown>)
  const ph = r.policyholder as Record<string, unknown> | undefined
  if (!ph || typeof ph !== 'object') errors.push('policyholder is required.')
  else {
    if (typeof ph.name !== 'string' || ph.name.trim().length < 2) errors.push('policyholder.name is required.')
    if (typeof ph.surname !== 'string' || ph.surname.trim().length < 2) errors.push('policyholder.surname is required.')
    if (typeof ph.idNumber !== 'string' || !ph.idNumber.trim()) errors.push('policyholder.idNumber is required.')
    const addr = ph.address as Record<string, unknown> | undefined
    if (!addr || typeof addr !== 'object') errors.push('policyholder.address is required.')
    else {
      if (typeof addr.suburb !== 'string' || !addr.suburb.trim()) errors.push('policyholder.address.suburb is required.')
      if (typeof addr.postalCode !== 'string' || !/^\d{4}$/.test(addr.postalCode)) errors.push('policyholder.address.postalCode must be 4 digits.')
    }
  }
  if (r.hasITCConsent !== true) errors.push('hasITCConsent must be true before submitting to QE.')
  const vehicles = r.vehicles
  if (!Array.isArray(vehicles) || vehicles.length < 1) errors.push('At least one vehicle is required.')
  else {
    const v0 = vehicles[0] as Record<string, unknown>
    if (typeof v0?.meadCode !== 'string' || !/^\d{8}$/.test(v0.meadCode)) errors.push('vehicles[0].meadCode must be an 8-digit M&M code.')
    if (typeof v0?.year !== 'number' || v0.year < 1950 || v0.year > new Date().getFullYear() + 1) {
      errors.push('vehicles[0].year must be a valid model year.')
    }
  }
  if (errors.length) return { ok: false, errors }
  return { ok: true, request: r }
}

const PUBLIC_PATHS = ['/qe-proxy/health']

const app = new Hono().basePath('/qe-proxy')
app.options('*', () => new Response(null, { headers: CORS }))

app.get('/health', (c) =>
  c.json(
    {
      configured: CONFIGURED,
      live_enabled: LIVE_ENABLED,
      secrets: {
        QE_API_URL: Boolean(QE_API_URL),
        QE_API_KEY: Boolean(QE_API_KEY),
        QE_LIVE_ENABLED: LIVE_ENABLED,
      },
      // Host only — never the full partner path with partner id if avoidable; still useful for ops
      api_host: QE_API_URL ? (() => {
        try {
          return new URL(QE_API_URL).host
        } catch {
          return null
        }
      })() : null,
      endpoints: {
        generate: `POST ${GENERATE_PATH}`,
        result: `GET ${RESULT_PATH}/{requestID}`,
      },
      note: 'API key is never returned. Generate is /QE/api/v1/request/external/generate when the partner URL has no /QE suffix. Live quoting is unlocked unless QE_LIVE_ENABLED=false.',
    },
    200,
    CORS,
  ),
)

app.use('*', async (c: Context, next: Next) => {
  if (c.req.method === 'OPTIONS') return next()
  if (PUBLIC_PATHS.includes(c.req.path)) return next()
  if (!CONFIGURED) {
    return c.json({ error: 'QE is not configured: set QE_API_URL and QE_API_KEY as Edge Function secrets.' }, 503, CORS)
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: c.req.header('Authorization') ?? '', apikey: ANON_KEY },
  })
  const user = res.ok ? await res.json().catch(() => null) : null
  if (typeof user?.id !== 'string') return c.json({ error: 'Sign in to use the Quote Engine proxy.' }, 401, CORS)
  await next()
})

app.onError((e, c) => {
  const status = e instanceof QeError ? e.status : 500
  return c.json({ error: e.message }, status as 400, CORS)
})

app.post('/validate', async (c) => {
  const body = (await c.req.json().catch(() => null)) as { request?: unknown } | null
  const check = validateMotorRequest(body?.request)
  if (!check.ok) return c.json({ valid: false, errors: check.errors }, 200, CORS)
  return c.json({ valid: true, errors: [], sanitised_request: sanitizePayload(check.request) }, 200, CORS)
})

app.post('/generate', async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    environment?: unknown
    data_category?: unknown
    request?: unknown
    idempotency_key?: unknown
    customer_quote_request_id?: unknown
  } | null

  const environment = body?.environment === 'live' || body?.environment === 'test' ? (body.environment as QeEnvironment) : null
  if (!environment) return c.json({ error: 'environment must be "test" or "live". Demo never calls QE.' }, 400, CORS)

  const dataCategory = body?.data_category === 'live' || body?.data_category === 'sample' ? body.data_category : null
  if (!dataCategory) return c.json({ error: 'data_category must be "sample" or "live".' }, 400, CORS)

  // Hard gate: sample book cannot send live insurer requests
  if (environment === 'live' && dataCategory === 'sample') {
    return c.json({ error: 'Live QE is blocked for the sample book. Switch to Live category or use Test.' }, 403, CORS)
  }

  // Live quoting unlocked by default; set Edge secret QE_LIVE_ENABLED=false to re-lock
  if (environment === 'live' && !LIVE_ENABLED) {
    return c.json({
      error: 'Live QE quoting is locked. Set Edge secret QE_LIVE_ENABLED=true (or remove =false) after QE sign-off.',
    }, 403, CORS)
  }

  const check = validateMotorRequest(body?.request)
  if (!check.ok) return c.json({ error: 'Quote request failed validation.', errors: check.errors }, 400, CORS)

  const upstream = await qeFetch(GENERATE_PATH, {
    method: 'POST',
    body: JSON.stringify(check.request),
  })

  const u = upstream as Record<string, unknown> | null
  const nested = u?.result && typeof u.result === 'object' ? (u.result as Record<string, unknown>) : null
  const candidates = [u?.requestID, u?.requestId, u?.identity, u?.Identity, nested?.requestID, nested?.requestId, nested?.identity]
  let requestID: number | null = null
  for (const c of candidates) {
    if (typeof c === 'number' && Number.isFinite(c)) {
      requestID = c
      break
    }
    if (typeof c === 'string' && /^\d+$/.test(c)) {
      requestID = Number(c)
      break
    }
  }

  if (requestID == null) {
    throw new QeError(502, `QE generate succeeded but returned no requestID. Body keys: ${u ? Object.keys(u).join(',') : 'empty'}`)
  }

  return c.json(
    {
      environment,
      data_category: dataCategory,
      requestID,
      idempotency_key: typeof body?.idempotency_key === 'string' ? body.idempotency_key : null,
      customer_quote_request_id: typeof body?.customer_quote_request_id === 'string' ? body.customer_quote_request_id : null,
      result: sanitizePayload(upstream),
      sanitised_request: sanitizePayload(check.request),
    },
    200,
    CORS,
  )
})

app.get('/result/:requestID', async (c) => {
  const raw = c.req.param('requestID')
  const requestID = Number(raw)
  if (!Number.isFinite(requestID) || requestID <= 0) {
    return c.json({ error: 'requestID must be a positive number.' }, 400, CORS)
  }
  const upstream = await qeFetch(`${RESULT_PATH}/${requestID}`, { method: 'GET' })
  return c.json({ requestID, result: sanitizePayload(upstream), raw_complete: Boolean((upstream as { isComplete?: boolean })?.isComplete) }, 200, CORS)
})

Deno.serve(app.fetch)
