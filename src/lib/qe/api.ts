// Quote Engine from the browser: every call goes through qe-proxy. Secrets never leave Edge Functions.
import { SUPABASE_KEY, SUPABASE_URL, supabase, supabaseAuth } from '@/lib/supabase/client'
import type { DataCategory } from '@/lib/supabase/category'
import type { QeMotorRequest, QeResult } from './types'

export type QeCallEnvironment = 'test' | 'live'

export class QeApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

export interface QeHealth {
  configured: boolean
  /** True when Edge allows environment=live (default on; false only if QE_LIVE_ENABLED=false). */
  live_enabled?: boolean
  secrets: { QE_API_URL: boolean; QE_API_KEY: boolean; QE_LIVE_ENABLED?: boolean }
  api_host: string | null
  endpoints: { generate: string; result: string }
  note?: string
}

export interface QeValidateResponse {
  valid: boolean
  errors: string[]
  sanitised_request?: unknown
}

export interface QeGenerateResponse {
  environment: QeCallEnvironment
  data_category: DataCategory
  requestID: number
  idempotency_key: string | null
  customer_quote_request_id: string | null
  result: unknown
  sanitised_request: unknown
}

export interface QeResultResponse {
  requestID: number
  result: QeResult
  raw_complete: boolean
}

async function call<T>(path: string, init?: RequestInit, opts: { public?: boolean } = {}): Promise<T> {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new QeApiError(503, 'Supabase is not configured for this build.')
  const token = await supabaseAuth.accessToken()
  if (!token && !opts.public) throw new QeApiError(401, 'Sign in to use the Quote Engine.')
  const res = await fetch(`${SUPABASE_URL}/functions/v1/qe-proxy${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const errors = Array.isArray(body?.errors) ? body.errors.filter((e: unknown) => typeof e === 'string').join(' ') : ''
    const base = (body?.error ?? `QE proxy failed (${res.status})`) as string
    throw new QeApiError(res.status, errors ? `${base} ${errors}` : base, body)
  }
  return body as T
}

export const qeApi = {
  health: () => call<QeHealth>('/health', undefined, { public: true }),
  validate: (request: QeMotorRequest) =>
    call<QeValidateResponse>('/validate', { method: 'POST', body: JSON.stringify({ request }) }),
  generate: (input: {
    environment: QeCallEnvironment
    data_category: DataCategory
    request: QeMotorRequest
    idempotency_key?: string
    customer_quote_request_id?: string
  }) => call<QeGenerateResponse>('/generate', { method: 'POST', body: JSON.stringify(input) }),
  result: (requestID: number) => call<QeResultResponse>(`/result/${requestID}`),
}

/** Poll QE until complete or timeout. Does not re-call generate. */
export async function pollQeResult(
  requestID: number,
  opts: { intervalMs?: number; timeoutMs?: number; onTick?: (r: QeResult) => void } = {},
): Promise<QeResult> {
  const deadline = Date.now() + (opts.timeoutMs ?? 180_000)
  let last: QeResult | null = null
  while (Date.now() < deadline) {
    const { result } = await qeApi.result(requestID)
    last = result
    opts.onTick?.(result)
    if (result.isComplete || result.status === 'Complete') return result
    await new Promise((r) => setTimeout(r, opts.intervalMs ?? 3000))
  }
  if (last) return last
  throw new QeApiError(504, `QE request ${requestID} is still pending.`)
}

export async function recordQeExternalRequest(
  category: DataCategory,
  input: {
    environment: QeCallEnvironment
    external_request_id: number
    customer_quote_request_id?: string | null
    idempotency_key?: string | null
    risk_class?: string | null
    request_payload?: unknown
    result_payload?: unknown
    poll_status?: string
  },
) {
  if (!supabase) throw new QeApiError(503, 'Supabase is not configured.')
  const { data, error } = await supabase.rpc('qe_record_external_request', {
    p_category: category,
    p_environment: input.environment,
    p_external_request_id: input.external_request_id,
    p_customer_quote_request_id: input.customer_quote_request_id ?? null,
    p_idempotency_key: input.idempotency_key ?? null,
    p_risk_class: input.risk_class ?? 'private_motor',
    p_request_payload: input.request_payload ?? null,
    p_result_payload: input.result_payload ?? null,
    p_poll_status: input.poll_status ?? 'submitted',
  })
  if (error) throw new QeApiError(400, error.message)
  return data as { id: string; external_request_id: number; poll_status: string; reused: boolean }
}

export async function updateQeExternalRequest(
  category: DataCategory,
  input: {
    id: string
    poll_status?: string
    result_payload?: unknown
    last_error?: string | null
    completed?: boolean
  },
) {
  if (!supabase) throw new QeApiError(503, 'Supabase is not configured.')
  const { data, error } = await supabase.rpc('qe_update_external_request', {
    p_category: category,
    p_id: input.id,
    p_poll_status: input.poll_status ?? null,
    p_result_payload: input.result_payload ?? null,
    p_last_error: input.last_error ?? null,
    p_completed: input.completed ?? false,
  })
  if (error) throw new QeApiError(400, error.message)
  return data
}

export async function fetchQeIntegrationStatus(category: DataCategory) {
  if (!supabase) throw new QeApiError(503, 'Supabase is not configured.')
  const { data, error } = await supabase.rpc('qe_integration_status', { p_category: category })
  if (error) throw new QeApiError(400, error.message)
  return data as {
    data_category: string
    quote_requests_submitted: number
    pending: number
    completed: number
    last_successful_at: string | null
    last_error: string | null
    last_error_at: string | null
  }
}
