import { useEffect, useMemo, useState } from 'react'
import { Download, FileText, Link2, Printer, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSalesProfile } from '@/copilot/salesApi'
import { useDataCategory } from '@/lib/supabase/category'
import {
  customerDocumentsApi,
  DocumentSaveError,
  downloadBlob,
  openCustomerDocument,
  saveBlobToCustomerDocument,
} from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import {
  buildPolicySchedulePdf,
  mergePolicyPack,
  uint8ToBlob,
} from '@/lib/documents/pdf'
import type { PolicyDetail } from '@/copilot/policyClaimsApi'
import { CustomerDocumentsPanel } from './CustomerDocumentsPanel'
import { RightSlideout } from '../shared/RightSlideout'

export function PolicyDocumentsWorkbench({
  open,
  onClose,
  policy,
  brokerName,
}: {
  open: boolean
  onClose: () => void
  policy: PolicyDetail
  brokerName?: string | null
}) {
  const category = useDataCategory()
  const profile = useSalesProfile()
  const tenantId = profile.data?.brokerage?.id ?? null
  const [tab, setTab] = useState<'preview' | 'details' | 'history'>('preview')
  const [versionId, setVersionId] = useState<string | null>(policy.current_version?.id ?? null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [isDraftPreview, setIsDraftPreview] = useState(true)
  const [wording, setWording] = useState<{
    wording_available: boolean
    wording_document_id: string | null
    title?: string
  } | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedDocId, setSavedDocId] = useState<string | null>(null)
  const [pendingMediaAssetId, setPendingMediaAssetId] = useState<string | null>(null)
  const [mode, setMode] = useState<'schedule' | 'wording' | 'pack'>('schedule')

  const selectedVersion = useMemo(
    () => policy.versions?.find((v) => v.id === versionId) ?? policy.current_version,
    [policy, versionId],
  )

  useEffect(() => {
    if (!open) return
    setVersionId(policy.current_version?.id ?? null)
    setPendingMediaAssetId(null)
    void customerDocumentsApi.wordingStatus(category, policy.policy_id).then(setWording).catch(() => setWording({ wording_available: false, wording_document_id: null }))
  }, [open, policy.policy_id, policy.current_version?.id, category])

  const setPreviewFromBytes = (bytes: Uint8Array, draft: boolean) => {
    if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
    setPdfBytes(bytes)
    setPreviewUrl(URL.createObjectURL(uint8ToBlob(bytes)))
    setIsDraftPreview(draft)
  }

  const regenerate = async (nextMode: 'schedule' | 'wording' | 'pack' = mode, asDraft = true) => {
    setError(null)
    setStatus('Generating…')
    setMode(nextMode)
    setPendingMediaAssetId(null)
    try {
      if (nextMode === 'wording') {
        if (!wording?.wording_available || !wording.wording_document_id) {
          setPdfBytes(null)
          setPreviewUrl(null)
          setError('Policy wording unavailable')
          setStatus(null)
          return
        }
        const { url } = await openCustomerDocument(category, wording.wording_document_id)
        setPreviewUrl(url)
        setPdfBytes(null)
        setIsDraftPreview(false)
        setStatus('Ready')
        return
      }

      const logoBytes = await resolveDocumentLogoBytes(tenantId)
      const schedule = await buildPolicySchedulePdf({
        policy,
        versionId,
        draft: asDraft,
        brokerName,
        logoBytes,
      })

      if (nextMode === 'pack') {
        if (!wording?.wording_available || !wording.wording_document_id) {
          setPreviewFromBytes(schedule, asDraft)
          setError('Policy wording unavailable — schedule is ready; cannot issue a complete pack.')
          setStatus('Schedule only')
          return
        }
        const { url } = await openCustomerDocument(category, wording.wording_document_id)
        const res = await fetch(url)
        const wordingBytes = new Uint8Array(await res.arrayBuffer())
        const { pdf, complete } = await mergePolicyPack(schedule, wordingBytes)
        setPreviewFromBytes(pdf, asDraft)
        setStatus(complete ? (asDraft ? 'Draft pack ready' : 'Policy pack ready') : 'Incomplete pack')
        if (!complete) setError('Policy wording unavailable — pack incomplete.')
        return
      }

      setPreviewFromBytes(schedule, asDraft)
      setStatus(asDraft ? 'Draft schedule ready' : 'Issued schedule ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Generation failed')
      setStatus(null)
    }
  }

  useEffect(() => {
    if (!open) return
    void regenerate('schedule', true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, versionId])

  const downloadPdf = () => {
    if (!pdfBytes) return
    const name =
      mode === 'pack'
        ? `Policy-pack-${policy.policy_number ?? policy.reference}.pdf`
        : `Schedule-${policy.policy_number ?? policy.reference}-v${selectedVersion && 'version_no' in selectedVersion ? selectedVersion.version_no : 'draft'}.pdf`
    downloadBlob(uint8ToBlob(pdfBytes), name)
  }

  const printPdf = () => {
    if (previewUrl) {
      const w = window.open(previewUrl, '_blank')
      w?.addEventListener('load', () => w.print())
    }
  }

  const saveOrIssue = async (issued: boolean, customerVisible: boolean, docCategory: 'policy_schedule' | 'policy_pack') => {
    if (!tenantId) return
    if (docCategory === 'policy_pack' && (!wording?.wording_available || error?.includes('unavailable'))) {
      setError('Cannot issue an incomplete pack as complete. Link wording first, or download the schedule only.')
      return
    }
    setStatus(issued ? 'Issuing…' : 'Saving…')
    setError(null)
    try {
      let bytes = pdfBytes
      if (issued) {
        // Rebuild without DRAFT watermark so print/download/archive match
        if (docCategory === 'policy_pack' && wording?.wording_document_id) {
          const logoBytes = await resolveDocumentLogoBytes(tenantId)
          const schedule = await buildPolicySchedulePdf({ policy, versionId, draft: false, brokerName, logoBytes })
          const { url } = await openCustomerDocument(category, wording.wording_document_id)
          const wordingBytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
          const { pdf, complete } = await mergePolicyPack(schedule, wordingBytes)
          if (!complete) {
            setError('Cannot issue an incomplete pack as complete.')
            setStatus(null)
            return
          }
          bytes = pdf
        } else {
          const logoBytes = await resolveDocumentLogoBytes(tenantId)
          bytes = await buildPolicySchedulePdf({ policy, versionId, draft: false, brokerName, logoBytes })
        }
        setPreviewFromBytes(bytes, false)
      }
      if (!bytes) return

      const versionLabel = selectedVersion && 'version_no' in selectedVersion ? `v${selectedVersion.version_no}` : 'draft'
      const result = await saveBlobToCustomerDocument({
        category,
        tenantId,
        personId: policy.person_id,
        file: uint8ToBlob(bytes),
        fileName: `${docCategory}-${policy.policy_number ?? policy.reference}-${versionLabel}-${Date.now()}.pdf`,
        mimeType: 'application/pdf',
        title:
          docCategory === 'policy_pack'
            ? `Policy pack ${policy.policy_number ?? ''} ${versionLabel}`.trim()
            : `Policy schedule ${policy.policy_number ?? ''} ${versionLabel}`.trim(),
        docCategory,
        source: issued ? 'archived_issue' : 'generated',
        status: issued ? 'issued' : 'draft',
        customerVisible,
        policyId: policy.policy_id,
        documentDate: new Date().toISOString().slice(0, 10),
        versionLabel,
        policyVersionId: versionId,
        issued,
        ownerTable: 'policy_covers',
        ownerId: policy.policy_id,
        mediaAssetId: pendingMediaAssetId ?? undefined,
      })
      setPendingMediaAssetId(null)
      setSavedDocId(result.document_id)
      setStatus(`Saved to ${policy.customer_name} → Documents`)
    } catch (e) {
      if (e instanceof DocumentSaveError && e.mediaAssetId) {
        setPendingMediaAssetId(e.mediaAssetId)
      }
      setError(e instanceof Error ? e.message : 'Save failed')
      setStatus(null)
    }
  }

  const linkWordingFile = async (file: File | null) => {
    if (!file || !tenantId) return
    setStatus('Linking wording…')
    try {
      const { uploadMedia } = await import('@/lib/supabase/media')
      const uploaded = await uploadMedia({
        tenantId,
        file,
        purpose: 'policy_wording',
        kind: 'document',
        ownerTable: 'policy_covers',
        ownerId: policy.policy_id,
      })
      const reg = await customerDocumentsApi.register(category, {
        personId: policy.person_id,
        mediaAssetId: uploaded.id,
        title: file.name,
        docCategory: 'policy_wording',
        source: 'insurer',
        status: 'issued',
        customerVisible: true,
        policyId: policy.policy_id,
        documentDate: new Date().toISOString().slice(0, 10),
        linkAsWording: true,
      })
      await customerDocumentsApi.setWording(category, policy.policy_id, reg.document_id)
      setWording({ wording_available: true, wording_document_id: reg.document_id, title: file.name })
      setStatus('Wording linked')
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not link wording')
      setStatus(null)
    }
  }

  return (
    <RightSlideout
      open={open}
      onClose={onClose}
      title="Policy documents"
      subtitle={`${policy.customer_name} · ${policy.insurer_name ?? 'Insurer'} · ${policy.policy_number ?? policy.reference} · ${selectedVersion && 'version_no' in selectedVersion ? `v${selectedVersion.version_no}` : '—'}`}
      size="wide"
      footer={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" type="button" disabled={!previewUrl} onClick={printPdf}>
            <Printer /> Print
          </Button>
          <Button size="sm" variant="outline" type="button" disabled={!pdfBytes} onClick={downloadPdf}>
            <Download /> Download PDF
          </Button>
          <Button size="sm" variant="accent" type="button" disabled={!pdfBytes} onClick={() => void saveOrIssue(false, false, mode === 'pack' ? 'policy_pack' : 'policy_schedule')}>
            <Save /> {pendingMediaAssetId ? 'Retry save' : 'Save draft'}
          </Button>
          <Button size="sm" variant="accent" type="button" disabled={!pdfBytes && mode !== 'schedule'} onClick={() => void saveOrIssue(true, true, mode === 'pack' ? 'policy_pack' : 'policy_schedule')}>
            Issue
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={mode === 'schedule' ? 'accent' : 'outline'} type="button" onClick={() => void regenerate('schedule', true)}>
            <FileText /> Schedule
          </Button>
          <Button size="sm" variant={mode === 'wording' ? 'accent' : 'outline'} type="button" onClick={() => void regenerate('wording')}>
            Wording
          </Button>
          <Button size="sm" variant={mode === 'pack' ? 'accent' : 'outline'} type="button" onClick={() => void regenerate('pack', true)}>
            Policy pack
          </Button>
          <select
            className="rounded-lg border border-navy-800/15 bg-white px-2 py-1.5 text-sm"
            value={versionId ?? ''}
            onChange={(e) => setVersionId(e.target.value || null)}
          >
            {(policy.versions ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                v{v.version_no} · from {v.effective_at.slice(0, 10)}
                {v.superseded_at ? ` → ${v.superseded_at.slice(0, 10)}` : ' (current)'}
              </option>
            ))}
          </select>
          {isDraftPreview && pdfBytes && (
            <span className="rounded bg-amber-100 px-2 py-1 text-[10px] font-bold tracking-wide text-amber-900 uppercase">Draft preview</span>
          )}
        </div>

        {!wording?.wording_available && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-sm text-amber-950">
            <p className="font-semibold">Policy wording unavailable</p>
            <p className="mt-1 text-xs">Schedule can still print. Link the insurer wording to issue a complete pack.</p>
            <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand-800">
              <Link2 className="h-3.5 w-3.5" /> Link wording
              <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => void linkWordingFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        )}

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
            {previewUrl ? (
              <iframe title="Document preview" src={previewUrl} className="h-[520px] w-full rounded-lg" />
            ) : (
              <p className="p-4 text-sm text-navy-500">Generate a schedule to preview.</p>
            )}
          </div>
        )}
        {tab === 'details' && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Customer</dt><dd>{policy.customer_name}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Insurer</dt><dd>{policy.insurer_name ?? '—'}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Policy number</dt><dd>{policy.policy_number ?? policy.reference}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Version</dt><dd>{selectedVersion && 'version_no' in selectedVersion ? `v${selectedVersion.version_no}` : '—'}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Effective</dt><dd>{selectedVersion?.effective_at?.slice(0, 10) ?? '—'}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Wording</dt><dd>{wording?.wording_available ? wording.title ?? 'Linked' : 'Unavailable'}</dd></div>
          </dl>
        )}
        {tab === 'history' && (
          <CustomerDocumentsPanel
            personId={policy.person_id}
            policyId={policy.policy_id}
            customerName={policy.customer_name}
            allowUpload={false}
            compact
          />
        )}
      </div>
    </RightSlideout>
  )
}
