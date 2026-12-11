import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Download, FileText, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SAMPLE_MOTOR_REQUEST } from '@/data/qe/sampleMotorRequest'
import { QE246927_REQUEST, QE246927_RESULT, QE246927_VEHICLE_LINE } from '@/data/qe/qe246927Reference'
import { SHAREEN_QE_TEST_REQUEST } from '@/data/qe/shareenQeTestRequest'
import { downloadBlob } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { buildQeQuoteComparisonPdf, uint8ToBlob } from '@/lib/documents/pdf'
import { QuoteReportPreview } from '@/lib/documents/report'
import { generateAiSampleQuote, generateFixedSampleQuote } from '@/lib/quotes/generateSampleQuote'
import { isQeNetworkSource, quoteSourceBadge, type QuoteSource } from '@/lib/quotes/sources'
import {
  pollQeResult,
  qeApi,
  QeApiError,
  recordQeExternalRequest,
  updateQeExternalRequest,
} from '@/lib/qe/api'
import {
  basicExcess,
  buildMotorRequest,
  coverLabel,
  formFromRequest,
  isQuoted,
  toQeExternalGenerateRequest,
  validateMotorForm,
  vehicleItem,
} from '@/lib/qe/sampleQuotes'
import type { MotorFormErrors, MotorQuoteForm, QeMotorRequest, QeResult } from '@/lib/qe/types'
import { cn } from '@/lib/utils'
import { useDataCategory } from '@/lib/supabase/category'
import { supabase } from '@/lib/supabase/client'
import { policyClaimsApi } from '@/copilot/policyClaimsApi'
import { ReferenceComparisonView, useLayoutView, ViewModeToggle, type ComparisonOffer } from '@/fintastic-ux'
import { MotorRequestForm } from './MotorRequestForm'
import { QeOfferDialog } from './QeOfferDialog'
import { excessText, premiumText, QeQuoteComparison, SubmittedRequestSummary } from './QeQuoteComparison'
import { QuoteSourcePicker } from './QuoteSourcePicker'
import { DemoSampleBadge } from './shared'
import { ManualQuoteForm } from './ManualQuoteForm'

type Step = 'source' | 'request' | 'results' | 'manual'

interface Submission {
  request: QeMotorRequest
  result: QeResult
  source: QuoteSource
  model?: string
  cost_usd?: number
  fallback_reason?: string
}

/** Structured quote path: SAMPLE (fixed or fal AI), Manual capture, Live shown disabled. */
export function QuoteFlowPanel({
  personId,
  quoteRequestId,
  onBack,
  compact = false,
}: {
  personId?: string | null
  quoteRequestId?: string | null
  onBack?: () => void
  compact?: boolean
}) {
  const category = useDataCategory()
  const [source, setSource] = useState<QuoteSource>('sample_ai')
  const [step, setStep] = useState<Step>('source')
  const [starter, setStarter] = useState<Readonly<QeMotorRequest>>(SAMPLE_MOTOR_REQUEST)
  const [draft, setDraft] = useState<MotorQuoteForm>(() => formFromRequest(SAMPLE_MOTOR_REQUEST))
  const [errors, setErrors] = useState<MotorFormErrors>({})
  const [submission, setSubmission] = useState<Submission | null>(null)
  const [busy, setBusy] = useState(false)
  const [openQuoteID, setOpenQuoteID] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const [pollNote, setPollNote] = useState<string | null>(null)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const { view, setView, isFintastic } = useLayoutView()

  const loadApprovedTest = () => {
    setStarter(SHAREEN_QE_TEST_REQUEST)
    setDraft(formFromRequest(SHAREEN_QE_TEST_REQUEST))
    setErrors({})
    setError(null)
  }

  /** Browser-only DoD fixture — does not call QE generate. */
  const loadReferenceComparison = () => {
    setSource('sample_fixed')
    setStarter(QE246927_REQUEST)
    setDraft(formFromRequest(QE246927_REQUEST))
    setSubmission({
      request: QE246927_REQUEST,
      result: QE246927_RESULT,
      source: 'sample_fixed',
    })
    setOpenQuoteID(null)
    setStep('results')
    setErrors({})
    setError(null)
    setPollNote('Loaded QE246927 reference fixture (Demo · Sample quotes — not a live insurer binding).')
  }

  useEffect(() => {
    if (!quoteRequestId) return
    void policyClaimsApi.claimQuoteRequest(category, quoteRequestId).catch(() => {
      /* claim is best-effort when opening from workboard */
    })
  }, [category, quoteRequestId])

  const comparisonOffers: ComparisonOffer[] = useMemo(() => {
    if (!submission) return []
    const benefitSets = [
      ['Roadside assist', 'Courtesy car 7 days'],
      ['Roadside assist', 'Courtesy car 14 days'],
      ['Roadside assist'],
    ]
    return (submission.result.quotes ?? []).map((q, i) => {
      const quoted = isQuoted(q)
      const excess = quoted ? basicExcess(vehicleItem(q)) : undefined
      return {
        id: String(q.quoteID),
        label: `Offer ${String.fromCharCode(65 + i)}`,
        insurerName: q.insurerName,
        premiumLabel: premiumText(q),
        excessLabel: excessText(q),
        premiumValue: quoted ? q.totalPremium : null,
        excessValue: excess?.value ?? null,
        coverLabel: coverLabel(submission.request.vehicles[0]?.cover),
        benefits: quoted ? benefitSets[i] ?? ['Roadside assist'] : [],
        selectable: quoted,
      }
    })
  }, [submission])

  const change = (field: keyof MotorQuoteForm, value: string) => {
    setDraft((d) => ({ ...d, [field]: value }))
    setErrors((e) => {
      if (!e[field]) return e
      const next = { ...e }
      delete next[field]
      return next
    })
  }

  const continueFromSource = () => {
    setError(null)
    if (source === 'manual') {
      setStep('manual')
      return
    }
    if (source === 'live' && category === 'sample') {
      setError('Live QE cannot run against the Demo book. Switch to Production / Live category, or use QE · Test.')
      return
    }
    // QE Test/Live defaults to the approved Shareen / Picanto case (valid night suburb+postal + ITC ID).
    if (isQeNetworkSource(source)) {
      setStarter(SHAREEN_QE_TEST_REQUEST)
      setDraft(formFromRequest(SHAREEN_QE_TEST_REQUEST))
    } else {
      setStarter(SAMPLE_MOTOR_REQUEST)
      setDraft(formFromRequest(SAMPLE_MOTOR_REQUEST))
    }
    setErrors({})
    setStep('request')
  }

  const persistComparison = async (next: Submission) => {
    if (!quoteRequestId) return
    const saved = await policyClaimsApi.saveQuoteComparison(category, {
      request_id: quoteRequestId,
      source: next.source,
      comparison: {
        request: next.request,
        result: next.result,
        source: next.source,
        model: next.model ?? null,
        cost_usd: next.cost_usd ?? null,
      },
    })
    setSavedNote(saved.summary ?? 'Comparison saved to quote request')
  }

  const runSample = useCallback(async () => {
    const found = validateMotorForm(draft)
    setErrors(found)
    if (Object.keys(found)[0]) {
      document.getElementById(`qe-${Object.keys(found)[0]}`)?.focus()
      return
    }
    const request = structuredClone(buildMotorRequest(draft, starter))
    setBusy(true)
    setError(null)
    setSavedNote(null)
    setPollNote(null)
    try {
      if (isQeNetworkSource(source)) {
        if (source === 'live' && category === 'sample') {
          throw new QeApiError(403, 'Live QE cannot run against the Demo book. Switch to Production category or use QE · Test.')
        }
        if (!request.hasITCConsent) {
          throw new QeApiError(400, 'ITC consent is required before submitting to QE.')
        }
        const health = await qeApi.health()
        if (!health.configured) {
          throw new QeApiError(503, 'QE secrets are not configured (QE_API_URL / QE_API_KEY).')
        }
        // Upstream generate only accepts the thin External API shape.
        const externalRequest = toQeExternalGenerateRequest(request)
        const validation = await qeApi.validate(externalRequest)
        if (!validation.valid) {
          throw new QeApiError(400, validation.errors.join(' '))
        }
        const idempotencyKey = `qe:${source}:${category}:${externalRequest.policyholder.idNumber}:${externalRequest.vehicles[0]?.meadCode}:${externalRequest.vehicles[0]?.year}:v2`
        // Do not re-call generate for the same key — avoids duplicate partner requestIDs.
        let requestID: number | null = null
        let recordId: string | null = null
        if (supabase) {
          const { data: existing } = await supabase
            .from('qe_external_requests')
            .select('id, external_request_id, poll_status')
            .eq('idempotency_key', idempotencyKey)
            .maybeSingle()
          if (existing?.external_request_id && !['failed', 'timeout'].includes(String(existing.poll_status))) {
            requestID = Number(existing.external_request_id)
            recordId = existing.id as string
            setPollNote(`Reusing QE request #${requestID} (idempotent) — polling…`)
          }
        }
        if (requestID == null) {
          const generated = await qeApi.generate({
            environment: source,
            data_category: category,
            request: externalRequest,
            idempotency_key: idempotencyKey,
            customer_quote_request_id: quoteRequestId ?? undefined,
          })
          requestID = generated.requestID
          const recorded = await recordQeExternalRequest(category, {
            environment: source,
            external_request_id: generated.requestID,
            customer_quote_request_id: quoteRequestId,
            idempotency_key: idempotencyKey,
            risk_class: 'private_motor',
            request_payload: generated.sanitised_request,
            result_payload: generated.result,
            poll_status: 'polling',
          })
          recordId = recorded.id
          setPollNote(`QE request #${requestID} submitted — polling insurers…`)
        }
        const result = await pollQeResult(requestID, {
          onTick: (r) => {
            setPollNote(`QE #${requestID}: ${r.completedInsurers}/${r.expectedInsurers} insurers · ${r.status}`)
          },
        })
        if (recordId) {
          await updateQeExternalRequest(category, {
            id: recordId,
            poll_status: result.isComplete ? 'completed' : 'partial',
            result_payload: result,
            completed: true,
          })
        }
        const next: Submission = { request: externalRequest, result, source }
        setSubmission(next)
        setOpenQuoteID(null)
        setStep('results')
        setPollNote(`QE #${requestID} · ${result.completedInsurers}/${result.expectedInsurers} insurers responded`)
        await persistComparison(next)
        return
      }

      const generated =
        source === 'sample_ai' ? await generateAiSampleQuote(request) : generateFixedSampleQuote(request)
      const next: Submission = {
        request,
        result: generated.result,
        source: generated.source,
        model: generated.model,
        cost_usd: generated.cost_usd,
        fallback_reason: generated.fallback_reason,
      }
      setSubmission(next)
      setOpenQuoteID(null)
      setStep('results')
      await persistComparison(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not generate quotes')
    } finally {
      setBusy(false)
    }
  }, [category, draft, quoteRequestId, source, starter])

  const badge = quoteSourceBadge(submission?.source ?? source)
  const openQuote = submission?.result.quotes?.find((q) => q.quoteID === openQuoteID)

  const downloadQuotePack = async () => {
    if (!submission) return
    setPdfBusy(true)
    setError(null)
    try {
      const logoBytes = await resolveDocumentLogoBytes()
      const sampleLabel = isQeNetworkSource(submission.source)
        ? null
        : 'SAMPLE - not binding cover'
      const bytes = await buildQeQuoteComparisonPdf({
        request: submission.request,
        result: submission.result,
        logoBytes,
        sampleLabel,
        vehicleSummaryOverride:
          submission.result.requestID === 246927 ? QE246927_VEHICLE_LINE : null,
      })
      const name = `QE-Quote-${submission.result.requestID}-${submission.request.policyholder.surname || 'client'}.pdf`
      downloadBlob(uint8ToBlob(bytes), name)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build quote pack PDF')
    } finally {
      setPdfBusy(false)
    }
  }

  return (
    <div className={cn('space-y-4', !compact && 'mx-auto max-w-7xl')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {onBack && (
            <button type="button" onClick={onBack} className="mb-1 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-600">
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          )}
          <h2 className="text-base font-semibold text-navy-900">Quotes · private motor</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-navy-600">
            <DemoSampleBadge />
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                badge.tone === 'sample' && 'bg-amber-50 text-amber-900 ring-1 ring-amber-200',
                badge.tone === 'manual' && 'bg-navy-50 text-navy-800 ring-1 ring-navy-200',
                badge.tone === 'test' && 'bg-sky-50 text-sky-900 ring-1 ring-sky-200',
                badge.tone === 'live' && 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200',
              )}
            >
              {badge.label}
            </span>
            {personId && <span className="font-mono text-navy-500">client {personId.slice(0, 8)}…</span>}
            {quoteRequestId && (
              <span className="font-mono text-navy-500">request {quoteRequestId.slice(0, 8)}…</span>
            )}
          </p>
        </div>
        {step !== 'source' && (
          <Button size="sm" variant="outline" onClick={() => { setStep('source'); setSubmission(null) }}>
            Change source
          </Button>
        )}
      </div>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {pollNote && <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">{pollNote}</p>}
      {savedNote && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{savedNote}</p>}

      {step === 'source' && (
        <div className="panel space-y-4 p-4">
          <QuoteSourcePicker value={source} onChange={setSource} />
          <div className="flex flex-wrap gap-2">
            <Button variant="accent" onClick={continueFromSource}>
              Continue
            </Button>
            <Button type="button" variant="outline" onClick={loadReferenceComparison}>
              Preview QE246927 reference
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/broker/routes">Or run as a Route</Link>
            </Button>
          </div>
        </div>
      )}

      {step === 'request' && (
        <div className="space-y-3">
          <p className={`rounded-xl border px-3 py-2 text-xs ${isQeNetworkSource(source) ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
            {source === 'sample_ai' ? (
              <>
                <Sparkles className="mr-1 inline h-3.5 w-3.5" /> Russ will ask fal for a full SAMPLE comparison. Figures are fictional and labelled SAMPLE. Never calls QE.
              </>
            ) : source === 'test' ? (
              <>
                QE Test submits via the server proxy. Prefills <strong>Shareen Boughan</strong> / M&amp;M <strong>32105040</strong> /
                Greenstone Hill <strong>1609</strong> (fixes QR037 night-parking suburb/postal mismatch). Do not pair Greenstone Hill with
                3629. Use <strong>Load Shareen QE test</strong> to reset.
              </>
            ) : source === 'live' ? (
              <>Live QE sends authorised insurer requests. Requires Live category; proxy live unlock is on by default.</>
            ) : (
              <>Fixed SAMPLE premiums do not change when you edit the request — they demonstrate the comparison layout only. Never calls QE.</>
            )}
          </p>
          <MotorRequestForm
            form={draft}
            errors={errors}
            starter={starter}
            onChange={change}
            onLoadApprovedTest={isQeNetworkSource(source) ? loadApprovedTest : undefined}
            onSubmit={() => void runSample()}
            submitLabel={isQeNetworkSource(source) ? 'Submit to QE' : 'Get quotes'}
          />
          {busy && (
            <p className="flex items-center gap-2 text-sm text-navy-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              {isQeNetworkSource(source) ? 'Submitting / polling QE…' : 'Generating SAMPLE quotes…'}
            </p>
          )}
        </div>
      )}

      {step === 'results' && submission && (
        <div className="space-y-4">
          {submission.fallback_reason && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{submission.fallback_reason}</p>
          )}
          {submission.source === 'sample_ai' && submission.model && (
            <p className="text-[11px] text-navy-500">
              Generated via {submission.model}
              {typeof submission.cost_usd === 'number' ? ` · ~$${submission.cost_usd.toFixed(4)}` : ''}
            </p>
          )}
          <SubmittedRequestSummary request={submission.request} onEdit={() => setStep('request')} />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button size="sm" variant="accent" type="button" onClick={() => setReportOpen(true)}>
              <FileText className="h-4 w-4" />
              Export quote pack · QE{submission.result.requestID}
            </Button>
            <Button
              size="sm"
              variant="outline"
              type="button"
              disabled={pdfBusy}
              onClick={() => void downloadQuotePack()}
            >
              {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Classic PDF · QE{submission.result.requestID}
            </Button>
            <ViewModeToggle view={view} onChange={setView} />
          </div>
          {isFintastic ? (
            <ReferenceComparisonView
              offers={comparisonOffers}
              clientLabel={`${submission.request.policyholder.name} ${submission.request.policyholder.surname}`}
              objectLabel={
                submission.request.vehicles[0]
                  ? `${submission.request.vehicles[0].year} · M&M ${submission.request.vehicles[0].meadCode}`
                  : undefined
              }
              onOpen={(id) => setOpenQuoteID(Number(id))}
            />
          ) : (
            <QeQuoteComparison
              result={submission.result}
              request={submission.request}
              onOpen={setOpenQuoteID}
              vehicleSummaryOverride={submission.result.requestID === 246927 ? QE246927_VEHICLE_LINE : null}
            />
          )}
          <p className="text-xs text-navy-600">
            Choosing a quote expresses preference only — it does not activate cover. Create a manual or sample-linked offer on the client
            record (Quotes &amp; decisions → Create offer) after the customer confirms.
          </p>
        </div>
      )}

      {step === 'manual' && (
        <ManualQuoteForm
          personId={personId ?? null}
          onDone={() => onBack?.()}
        />
      )}

      {openQuote && submission && (
        <QeOfferDialog quote={openQuote} request={submission.request} onClose={() => setOpenQuoteID(null)} />
      )}

      {submission && (
        <QuoteReportPreview
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          request={submission.request}
          result={submission.result}
          vehicleSummaryOverride={
            submission.result.requestID === 246927 ? QE246927_VEHICLE_LINE : null
          }
          sampleLabel={
            isQeNetworkSource(submission.source) ? null : 'SAMPLE - not binding cover'
          }
        />
      )}
    </div>
  )
}
