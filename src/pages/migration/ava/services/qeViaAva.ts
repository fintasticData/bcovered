import { SAMPLE_MOTOR_REQUEST } from '@/data/qe/sampleMotorRequest'
import { qeApi, pollQeResult, type QeCallEnvironment } from '@/lib/qe/api'
import { basicExcess, getSampleQuotes, isQuoted, vehicleItem } from '@/lib/qe/sampleQuotes'
import type { DataCategory } from '@/lib/supabase/category'
import type { QeInsurerQuote, QeResult } from '@/lib/qe/types'
import { finishRun, startRun } from './runLog'
import type { ObjectDescriptor, PermittedAction } from '../types'
import type { StepResult, TurnContext, TurnResult } from '@/copilot/api'

/** Explicit QE / insurer-engine work only — casual “I need a quote” stays in chat. */
const QUOTE_RE =
  /\b(qe|quote engine|get (me )?insurer quotes?|run (a )?(qe |sample )?quote|compare (qe )?quotes?|generate (a )?(sample )?quote|qe quotes?)\b/i

const STATUS_RE = /\b(qe|quote engine).*(status|connected|health|configured)|is qe (up|live|connected)\b/i

export function isQeIntent(text: string): boolean {
  return QUOTE_RE.test(text) || STATUS_RE.test(text)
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
    links: [{ label: 'Sample motor quotes UI', to: '/broker/quotes/sample-motor' }],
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

export async function qeViaAva(input: {
  text: string
  category: DataCategory
  context: TurnContext
  threadId: string
  actorName: string
  tenantScope: string
  requestedExcess?: number | null
}): Promise<(TurnResult & { objects: ObjectDescriptor[]; actions: PermittedAction[]; correlation_id: string }) | null> {
  if (!isQeIntent(input.text)) return null

  const correlation_id = crypto.randomUUID()
  const run = startRun({
    correlation_id,
    thread_id: input.threadId,
    actor: input.actorName,
    operation: STATUS_RE.test(input.text) ? 'qe.get_quote_status' : 'qe.generate_quote',
    tenant_scope: input.tenantScope,
    category: input.category,
  })

  try {
    if (STATUS_RE.test(input.text)) {
      const health = await qeApi.health()
      finishRun(run.id, { status: 'completed', result_count: 1, steps: [{ label: 'qe.health', status: 'completed' }] })
      const reply = health.configured
        ? `QE is configured (${health.api_host ?? 'host set'}). Generate → ${health.endpoints.generate}; result → ${health.endpoints.result}. Secrets present: URL=${health.secrets.QE_API_URL}, KEY=${health.secrets.QE_API_KEY}.${health.note ? ` ${health.note}` : ''}`
        : `QE secrets are not configured yet (QE_API_URL / QE_API_KEY). I can still run a labelled sample quote comparison in this workspace, or you can open Sample motor quotes under the broker desk.`
      return {
        copilot: 'ava',
        category: input.category,
        reply,
        steps: [step({ clause: input.text, status: 'retrieved', title: 'QE health', summary: reply, job: 'qe.get_quote_status', data: health }, input.category)],
        context: input.context,
        objects: [],
        actions: [
          { id: 'run-sample-quote', label: 'Run sample QE quote', tool: 'qe.generate_quote' },
        ],
        correlation_id,
      }
    }

    // Prefer live/test QE when configured and signed-in path works; otherwise sample.
    let mode: 'qe_test' | 'qe_sample' = 'qe_sample'
    let result: QeResult
    let requestID: number | null = null
    const request = structuredClone(SAMPLE_MOTOR_REQUEST)

    try {
      const health = await qeApi.health()
      if (health.configured) {
        const environment: QeCallEnvironment = 'test'
        const validation = await qeApi.validate(request)
        if (!validation.valid) {
          throw new Error(validation.errors.join(' ') || 'QE validation failed')
        }
        const generated = await qeApi.generate({
          environment,
          data_category: input.category,
          request,
          idempotency_key: `ava-mig:${input.threadId}:${request.policyholder.idNumber}:${request.vehicles[0]?.meadCode}`,
        })
        requestID = generated.requestID
        result = await pollQeResult(requestID, { timeoutMs: 90_000, intervalMs: 2500 })
        mode = 'qe_test'
      } else {
        result = getSampleQuotes(request)
        requestID = result.requestID
      }
    } catch (e) {
      // Auth or network — still deliver sample so Ava stays useful for visitors
      result = getSampleQuotes(request)
      requestID = result.requestID
      mode = 'qe_sample'
      if ((e as Error).message) {
        /* keep sample; surface in reply */
      }
    }

    const mapped = mapQuotes(result, input.requestedExcess ?? undefined)
    const label = mode === 'qe_test' ? `QE test request #${requestID}` : `Demo sample quotes (QE request #${requestID}) — not live insurer binding`
    const reply =
      mode === 'qe_test'
        ? `Ran QE (${result.completedInsurers}/${result.expectedInsurers} insurers, status ${result.status}). ${mapped.matches.length} match(es), ${mapped.alternatives.length} alternative(s), ${mapped.unknown.length} unknown/pending.`
        : `QE live/test was unavailable or not configured, so I ran the labelled sample motor quote set (${mapped.all.length} insurer rows). Say “is QE connected?” to check secrets. ${mapped.matches.length ? `${mapped.matches.length} match the requested excess.` : ''}`.trim()

    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'quote_alternatives',
      dataRef: `qe-${requestID}`,
      freshness: mode === 'qe_test' ? 'live' : 'snapshot',
      payload: {
        ...mapped,
        requestedExcess: input.requestedExcess ?? null,
        demo: mode === 'qe_sample',
        qeRequestID: requestID,
        qeStatus: result.status,
        sourceLabel: label,
      },
      accessOk: true,
    }

    finishRun(run.id, {
      status: 'completed',
      result_count: mapped.all.length,
      steps: [{ label: mode === 'qe_test' ? 'qe.generate+poll' : 'qe.sample', status: 'completed', detail: label }],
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
            title: mode === 'qe_test' ? 'QE quotes' : 'Sample QE quotes',
            summary: reply,
            job: mode === 'qe_test' ? 'qe.generate_quote' : 'qe.compare_quotes',
            data: { requestID, mode, mapped },
          },
          input.category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [],
      correlation_id,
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
    }
  }
}
