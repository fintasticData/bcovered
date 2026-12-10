import { SAMPLE_MOTOR_REQUEST } from '@/data/qe/sampleMotorRequest'
import { SHAREEN_QE_TEST_REQUEST } from '@/data/qe/shareenQeTestRequest'
import {
  QE246927_REQUEST,
  QE246927_RESULT,
  QE246927_VEHICLE_LINE,
} from '@/data/qe/qe246927Reference'
import { qeApi, pollQeResult, type QeCallEnvironment } from '@/lib/qe/api'
import { basicExcess, getSampleQuotes, isQuoted, toQeExternalGenerateRequest, vehicleItem } from '@/lib/qe/sampleQuotes'
import type { DataCategory } from '@/lib/supabase/category'
import type { QeInsurerQuote, QeMotorRequest, QeResult } from '@/lib/qe/types'
import { finishRun, startRun } from './runLog'
import type { ObjectDescriptor, PermittedAction } from '../types'
import type { StepResult, TurnContext, TurnResult } from '@/copilot/api'

/** Explicit QE / insurer-engine work only — casual “I need a quote” stays in chat. */
const QUOTE_RE =
  /\b(qe|quote engine|get (me )?insurer quotes?|run (a )?(qe |sample )?quote|compare (qe )?quotes?|generate (a )?(sample )?quote|qe quotes?|sample motor quotes?)\b/i

const STATUS_RE = /\b(qe|quote engine).*(status|connected|health|configured)|is qe (up|live|connected)\b/i

/** Decision-first reference pack (DoD / screenshots). */
const PREVIEW_246927_RE = /\b(qe\s*)?246927\b|\breference (quote|pack|comparison)\b|\bpreview (the )?qe\b/i

export type AvaQuoteInline = {
  request: QeMotorRequest
  result: QeResult
  vehicleSummary?: string | null
  mode: 'qe_test' | 'qe_live' | 'qe_sample' | 'qe_reference'
  requestID: number | null
  sourceLabel: string
}

export function isQeIntent(text: string): boolean {
  return QUOTE_RE.test(text) || STATUS_RE.test(text) || PREVIEW_246927_RE.test(text)
}

function step(
  partial: {
    clause: string
    status: StepResult['status']
    title: string
    summary: string
    job?: string | null
    data?: unknown
  },
  category: DataCategory,
): StepResult {
  return {
    index: 0,
    intent: 'quote_request',
    job: (partial.job as StepResult['job']) ?? null,
    handled_by: 'ava',
    handed_off: false,
    category,
    links: [
      { label: 'Ava Quotes', to: '/migration/ava/quotes' },
      { label: 'Sample motor quotes UI', to: '/broker/quotes/sample-motor' },
    ],
    clause: partial.clause,
    status: partial.status,
    title: partial.title,
    summary: partial.summary,
    data: partial.data,
  }
}

function mapQuotes(result: QeResult, requestedExcess?: number) {
  const all = (result.quotes ?? []).map((q: QeInsurerQuote) => {
    const item = vehicleItem(q)
    const excess = basicExcess(item)
    const premium = item?.premium ?? q.totalPremium ?? 0
    const excessAmt = excess?.value ?? 0
    const quoted = isQuoted(q)
    let match: 'match' | 'alternative' | 'unknown' = 'unknown'
    if (!quoted || q.hasQuote === false) match = 'unknown'
    else if (requestedExcess != null && excessAmt === requestedExcess) match = 'match'
    else if (quoted) match = 'alternative'
    return {
      id: `qe-${q.insurerID}-${q.requestID}`,
      insurer: q.insurerName || `Insurer ${q.insurerID}`,
      label: q.insurerName || `Insurer ${q.insurerID}`,
      monthlyPremium: premium,
      basicExcess: excessAmt,
      match,
      note: quoted ? (q.status ?? 'Quoted') : q.status === 'Complete' ? 'Responded without a quote' : q.status || 'Pending',
      status: result.isComplete || result.status === 'Complete' ? (quoted ? 'ready' : 'failed') : 'pending',
    }
  })
  return {
    matches: all.filter((a) => a.match === 'match'),
    alternatives: all.filter((a) => a.match === 'alternative'),
    unknown: all.filter((a) => a.match === 'unknown'),
    all,
  }
}

function buildQuoteObject(args: {
  request: QeMotorRequest
  result: QeResult
  mapped: ReturnType<typeof mapQuotes>
  mode: AvaQuoteInline['mode']
  requestID: number | null
  label: string
  requestedExcess?: number | null
  vehicleSummary?: string | null
}): ObjectDescriptor {
  return {
    instanceId: crypto.randomUUID(),
    component: 'quote_alternatives',
    dataRef: `qe-${args.requestID}`,
    freshness: args.mode === 'qe_test' || args.mode === 'qe_live' ? 'live' : 'snapshot',
    payload: {
      ...args.mapped,
      requestedExcess: args.requestedExcess ?? null,
      demo: args.mode !== 'qe_test',
      qeRequestID: args.requestID,
      qeStatus: args.result.status,
      sourceLabel: args.label,
      mode: args.mode,
      request: args.request,
      result: args.result,
      vehicleSummary: args.vehicleSummary ?? null,
    },
    accessOk: true,
  }
}

export async function qeViaAva(input: {
  text: string
  category: DataCategory
  context: TurnContext
  threadId: string
  actorName: string
  tenantScope: string
  requestedExcess?: number | null
  /** Ava Quotes mode — run quotes even without explicit QE wording. */
  force?: boolean
  /** Custom motor request (chat/form intake). Defaults to Shareen test / sample fixtures. */
  request?: QeMotorRequest
  /** Prefer live when book is live and proxy unlocks it; otherwise test. */
  preferLive?: boolean
}): Promise<
  | (TurnResult & {
      objects: ObjectDescriptor[]
      actions: PermittedAction[]
      correlation_id: string
      quoteInline?: AvaQuoteInline | null
    })
  | null
> {
  if (!input.force && !isQeIntent(input.text) && !input.request) return null

  const correlation_id = crypto.randomUUID()
  const run = startRun({
    correlation_id,
    thread_id: input.threadId,
    actor: input.actorName,
    operation: STATUS_RE.test(input.text)
      ? 'qe.get_quote_status'
      : PREVIEW_246927_RE.test(input.text)
        ? 'qe.preview_246927'
        : 'qe.generate_quote',
    tenant_scope: input.tenantScope,
    category: input.category,
  })

  try {
    if (STATUS_RE.test(input.text)) {
      const health = await qeApi.health()
      finishRun(run.id, { status: 'completed', result_count: 1, steps: [{ label: 'qe.health', status: 'completed' }] })
      const liveBit =
        health.live_enabled === false
          ? ' Live quoting is locked (QE_LIVE_ENABLED=false).'
          : ' Live quoting is unlocked for the Live book.'
      const reply = health.configured
        ? `QE is configured (${health.api_host ?? 'host set'}). Generate → ${health.endpoints.generate}; result → ${health.endpoints.result}. Secrets present: URL=${health.secrets.QE_API_URL}, KEY=${health.secrets.QE_API_KEY}.${liveBit}${health.note ? ` ${health.note}` : ''}`
        : `QE secrets are not configured yet (QE_API_URL / QE_API_KEY). I can still run a labelled sample quote comparison here, or open Preview QE246927 for the decision-first pack.`
      return {
        copilot: 'ava',
        category: input.category,
        reply,
        steps: [step({ clause: input.text, status: 'retrieved', title: 'QE health', summary: reply, job: 'qe.get_quote_status', data: health }, input.category)],
        context: input.context,
        objects: [],
        actions: [
          { id: 'run-sample-quote', label: 'Run sample QE quote', tool: 'qe.generate_quote' },
          { id: 'preview-246927', label: 'Preview QE246927', tool: 'qe.preview_246927' },
        ],
        correlation_id,
        quoteInline: null,
      }
    }

    // Frozen DoD pack — same figures as the broker sample motor comparison.
    if (!input.request && PREVIEW_246927_RE.test(input.text)) {
      const request = structuredClone(QE246927_REQUEST) as QeMotorRequest
      const result = structuredClone(QE246927_RESULT) as QeResult
      const mapped = mapQuotes(result, input.requestedExcess ?? undefined)
      const label = 'QE246927 reference pack (9 Dec 2026) — decision-first comparison'
      const reply = `Here is the QE246927 motor quote comparison (${mapped.all.filter((a) => a.status === 'ready').length} priced offers). Budget is lowest premium; Dial Direct trades a little more premium for a lower excess.`

      finishRun(run.id, {
        status: 'completed',
        result_count: mapped.all.length,
        steps: [{ label: 'qe.preview_246927', status: 'completed', detail: label }],
      })

      const quoteInline: AvaQuoteInline = {
        request,
        result,
        vehicleSummary: QE246927_VEHICLE_LINE,
        mode: 'qe_reference',
        requestID: result.requestID,
        sourceLabel: label,
      }

      return {
        copilot: 'ava',
        category: input.category,
        reply: `${reply}\n\n${label}`,
        steps: [
          step(
            {
              clause: input.text,
              status: 'retrieved',
              title: 'QE246927 quotes',
              summary: reply,
              job: 'qe.preview_246927',
              data: { requestID: result.requestID, mode: 'qe_reference', mapped },
            },
            input.category,
          ),
        ],
        context: input.context,
        objects: [
          buildQuoteObject({
            request,
            result,
            mapped,
            mode: 'qe_reference',
            requestID: result.requestID,
            label,
            requestedExcess: input.requestedExcess,
            vehicleSummary: QE246927_VEHICLE_LINE,
          }),
        ],
        actions: [],
        correlation_id,
        quoteInline,
      }
    }

    // Explicit sample only — never silently demote live/test failures to sample (that broke production).
    const wantSampleOnly = /\bsample\b/i.test(input.text) && !input.request
    let mode: AvaQuoteInline['mode'] = 'qe_sample'
    let result: QeResult
    let requestID: number | null = null
    let request = structuredClone(
      input.request ?? (wantSampleOnly ? SAMPLE_MOTOR_REQUEST : SHAREEN_QE_TEST_REQUEST),
    ) as QeMotorRequest

    const health = await qeApi.health()
    const canCallQe = health.configured && !wantSampleOnly

    if (canCallQe) {
      try {
        request = toQeExternalGenerateRequest(
          input.request ?? SHAREEN_QE_TEST_REQUEST,
        ) as QeMotorRequest
        const wantLive =
          (input.preferLive === true || input.category === 'live') &&
          input.category === 'live' &&
          health.live_enabled !== false
        const environment: QeCallEnvironment = wantLive ? 'live' : 'test'
        const validation = await qeApi.validate(request)
        if (!validation.valid) {
          throw new Error(validation.errors.join(' ') || 'QE validation failed')
        }
        // Idempotency uses a hash of identity fields server-side; do not put raw ID in client logs/keys beyond this request.
        const idempotency_key = `ava-mig:${environment}:${input.threadId}:${request.vehicles[0]?.meadCode}:${request.vehicles[0]?.year}:v4`
        const generated = await qeApi.generate({
          environment,
          data_category: input.category,
          request,
          idempotency_key,
        })
        requestID = generated.requestID
        result = await pollQeResult(requestID, { timeoutMs: 90_000, intervalMs: 2500 })
        mode = environment === 'live' ? 'qe_live' : 'qe_test'
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'QE request failed'
        const needsSignIn = /sign in|401|unauthorized/i.test(msg)
        finishRun(run.id, {
          status: 'failed',
          error_safe: msg,
          steps: [{ label: 'qe.generate', status: 'failed', detail: msg }],
        })
        return {
          copilot: 'ava',
          category: input.category,
          reply: needsSignIn
            ? `QE is connected, but you must be signed in to run Test/Live quotes on this site. Sign in, then try again. (I will not fall back to a silent sample.) For a labelled demo only, say “Run sample motor quotes”.`
            : `QE did not complete: ${msg}. Fix this and retry — I did not substitute a sample quote. Or say “Run sample motor quotes” for a labelled demo.`,
          steps: [
            step(
              {
                clause: input.text,
                status: 'failed',
                title: 'QE failed',
                summary: msg,
                job: 'qe.generate_quote',
                data: { error: msg },
              },
              input.category,
            ),
          ],
          context: input.context,
          objects: [],
          actions: [
            { id: 'qe-status', label: 'Is QE connected?', tool: 'qe.get_quote_status' },
            { id: 'run-sample-quote', label: 'Run sample QE quote', tool: 'qe.generate_quote' },
          ],
          correlation_id,
          quoteInline: null,
        }
      }
    } else if (wantSampleOnly || !health.configured) {
      request = structuredClone(SAMPLE_MOTOR_REQUEST) as QeMotorRequest
      result = getSampleQuotes(request)
      requestID = result.requestID
      mode = 'qe_sample'
    } else {
      finishRun(run.id, {
        status: 'failed',
        error_safe: 'QE not configured',
        steps: [{ label: 'qe', status: 'failed', detail: 'not configured' }],
      })
      return {
        copilot: 'ava',
        category: input.category,
        reply: 'QE secrets are not configured (QE_API_URL / QE_API_KEY). Say “Run sample motor quotes” for a labelled demo, or ask an admin to set Edge secrets.',
        steps: [
          step(
            {
              clause: input.text,
              status: 'failed',
              title: 'QE not configured',
              summary: 'Missing QE secrets',
              job: 'qe.generate_quote',
            },
            input.category,
          ),
        ],
        context: input.context,
        objects: [],
        actions: [
          { id: 'run-sample-quote', label: 'Run sample QE quote', tool: 'qe.generate_quote' },
          { id: 'preview-246927', label: 'Preview QE246927', tool: 'qe.preview_246927' },
        ],
        correlation_id,
        quoteInline: null,
      }
    }

    const mapped = mapQuotes(result, input.requestedExcess ?? undefined)
    const label =
      mode === 'qe_live'
        ? `QE live request #${requestID}`
        : mode === 'qe_test'
          ? `QE test request #${requestID}`
          : `Demo sample quotes (QE request #${requestID}) — not live insurer binding`
    const reply =
      mode === 'qe_live' || mode === 'qe_test'
        ? `Ran QE ${mode === 'qe_live' ? 'Live' : 'Test'} (${result.completedInsurers}/${result.expectedInsurers} insurers, status ${result.status}). ${mapped.matches.length} match(es), ${mapped.alternatives.length} alternative(s), ${mapped.unknown.length} unknown/pending.`
        : `Labelled sample motor quote set (${mapped.all.length} insurer rows) — not binding cover. ${mapped.matches.length ? `${mapped.matches.length} match the requested excess.` : ''}`.trim()

    const quoteInline: AvaQuoteInline = {
      request,
      result,
      mode,
      requestID,
      sourceLabel: label,
    }

    finishRun(run.id, {
      status: 'completed',
      result_count: mapped.all.length,
      steps: [
        {
          label: mode === 'qe_live' || mode === 'qe_test' ? 'qe.generate+poll' : 'qe.sample',
          status: 'completed',
          detail: label,
        },
      ],
    })

    return {
      copilot: 'ava',
      category: input.category,
      reply: `${reply}\n\n${label}`,
      steps: [
        step(
          {
            clause: input.text,
            status: 'retrieved',
            title: mode === 'qe_live' ? 'QE live quotes' : mode === 'qe_test' ? 'QE quotes' : 'Sample QE quotes',
            summary: reply,
            job: mode === 'qe_live' || mode === 'qe_test' ? 'qe.generate_quote' : 'qe.compare_quotes',
            data: { requestID, mode, mapped },
          },
          input.category,
        ),
      ],
      context: input.context,
      objects: [
        buildQuoteObject({
          request,
          result,
          mapped,
          mode,
          requestID,
          label,
          requestedExcess: input.requestedExcess,
        }),
      ],
      actions: [],
      correlation_id,
      quoteInline,
    }
  } catch (e) {
    finishRun(run.id, {
      status: 'failed',
      error_safe: (e as Error).message,
      steps: [{ label: 'qe', status: 'failed', detail: (e as Error).message }],
    })
    return {
      copilot: 'ava',
      category: input.category,
      reply: `I could not complete the QE run: ${(e as Error).message}`,
      steps: [
        step(
          {
            clause: input.text,
            status: 'failed',
            title: 'QE failed',
            summary: (e as Error).message,
            job: 'qe.generate_quote',
          },
          input.category,
        ),
      ],
      context: input.context,
      objects: [],
      actions: [],
      correlation_id,
      quoteInline: null,
    }
  }
}
