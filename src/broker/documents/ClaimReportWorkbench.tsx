import { useEffect, useState } from 'react'
import { Download, Printer, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSalesProfile } from '@/copilot/salesApi'
import { useDataCategory } from '@/lib/supabase/category'
import { DocumentSaveError, downloadBlob, openCustomerDocument, saveBlobToCustomerDocument } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { buildClaimReportPdf, uint8ToBlob } from '@/lib/documents/pdf'
import type { ClaimDetail } from '@/copilot/policyClaimsApi'
import { CustomerDocumentsPanel } from './CustomerDocumentsPanel'
import { RightSlideout } from '../shared/RightSlideout'

export function ClaimReportWorkbench({
  open,
  onClose,
  claim,
  audience = 'broker',
}: {
  open: boolean
  onClose: () => void
  claim: ClaimDetail
  audience?: 'broker' | 'customer'
}) {
  const category = useDataCategory()
  const profile = useSalesProfile()
  const tenantId = profile.data?.brokerage?.id ?? null
  const [tab, setTab] = useState<'preview' | 'details' | 'history'>('preview')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedDocId, setSavedDocId] = useState<string | null>(null)
  const [pendingMediaAssetId, setPendingMediaAssetId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    ;(async () => {
      setStatus('Generating…')
      setError(null)
      try {
        const logoBytes = await resolveDocumentLogoBytes(tenantId)
        const bytes = await buildClaimReportPdf({ claim, audience, logoBytes })
        if (cancelled) return
        setPdfBytes(bytes)
        setPreviewUrl(URL.createObjectURL(uint8ToBlob(bytes)))
        setStatus('Ready')
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Generation failed')
          setStatus(null)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, claim, audience, tenantId])

  const save = async (issued: boolean, customerVisible: boolean) => {
    if (!tenantId || !pdfBytes) return
    setStatus(issued ? 'Issuing…' : 'Saving…')
    setError(null)
    try {
      const result = await saveBlobToCustomerDocument({
        category,
        tenantId,
        personId: claim.person_id,
        file: uint8ToBlob(pdfBytes),
        fileName: `Claim-report-${claim.reference}-${audience}-${Date.now()}.pdf`,
        mimeType: 'application/pdf',
        title: `Claim report ${claim.reference}${audience === 'customer' ? ' (customer)' : ''}`,
        docCategory: 'claim_report',
        source: issued ? 'archived_issue' : 'generated',
        status: issued ? 'issued' : 'draft',
        customerVisible,
        policyId: claim.policy_id,
        claimId: claim.id,
        documentDate: new Date().toISOString().slice(0, 10),
        versionLabel: audience === 'customer' ? 'customer' : 'internal',
        issued,
        ownerTable: 'claims',
        ownerId: claim.id,
        mediaAssetId: pendingMediaAssetId ?? undefined,
      })
      setPendingMediaAssetId(null)
      setSavedDocId(result.document_id)
      setStatus(`Saved to ${claim.customer_name} → Documents`)
    } catch (e) {
      if (e instanceof DocumentSaveError && e.mediaAssetId) setPendingMediaAssetId(e.mediaAssetId)
      setError(e instanceof Error ? e.message : 'Save failed')
      setStatus(null)
    }
  }

  return (
    <RightSlideout
      open={open}
      onClose={onClose}
      title="Claim report"
      subtitle={`${claim.reference} · ${claim.customer_name} · ${audience === 'customer' ? 'Customer-facing' : 'Internal'}`}
      size="wide"
      footer={
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            type="button"
            disabled={!previewUrl}
            onClick={() => previewUrl && window.open(previewUrl, '_blank')?.print()}
          >
            <Printer /> Print
          </Button>
          <Button
            size="sm"
            variant="outline"
            type="button"
            disabled={!pdfBytes}
            onClick={() => pdfBytes && downloadBlob(uint8ToBlob(pdfBytes), `Claim-report-${claim.reference}.pdf`)}
          >
            <Download /> Download PDF
          </Button>
          {audience === 'broker' && (
            <>
              <Button size="sm" variant="accent" type="button" disabled={!pdfBytes} onClick={() => void save(false, false)}>
                <Save /> {pendingMediaAssetId ? 'Retry save' : 'Save (internal)'}
              </Button>
              <Button size="sm" variant="accent" type="button" disabled={!pdfBytes} onClick={() => void save(true, true)}>
                Issue to customer
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-3">
        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
        {status && (
          <p className="text-xs text-navy-600">
            {status}
            {savedDocId && (
              <button
                type="button"
                className="ml-2 font-semibold text-brand-700 underline"
                onClick={() => void openCustomerDocument(category, savedDocId).then(({ url }) => window.open(url, '_blank'))}
              >
                Open document
              </button>
            )}
          </p>
        )}
        <div className="flex gap-2 border-b border-navy-800/10 pb-2 text-sm">
          {(['preview', 'details', 'history'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`rounded-md px-2.5 py-1 capitalize ${tab === t ? 'bg-brand-50 font-semibold text-brand-800' : 'text-navy-600'}`}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === 'preview' && (
          <div className="min-h-[420px] rounded-lg border border-navy-800/10 bg-navy-50/30">
            {previewUrl ? <iframe title="Claim report" src={previewUrl} className="h-[520px] w-full rounded-lg" /> : <p className="p-4 text-sm text-navy-500">Generating…</p>}
          </div>
        )}
        {tab === 'details' && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Reference</dt><dd>{claim.reference}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Status</dt><dd>{claim.status}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Incident</dt><dd>{claim.incident_at?.slice(0, 10)}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Approved</dt><dd>{claim.approved_settlement ?? claim.settlement_amount ?? 'Not recorded'}</dd></div>
          </dl>
        )}
        {tab === 'history' && (
          <CustomerDocumentsPanel personId={claim.person_id} claimId={claim.id} customerName={claim.customer_name} allowUpload={false} compact />
        )}
      </div>
    </RightSlideout>
  )
}
