import { useMemo, useState } from 'react'
import { Download, Eye, FileUp, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSalesProfile } from '@/copilot/salesApi'
import { useDataCategory } from '@/lib/supabase/category'
import { uploadMedia } from '@/lib/supabase/media'
import {
  customerDocumentsApi,
  openCustomerDocument,
  useCustomerDocuments,
} from '@/lib/documents/api'
import { DOC_CATEGORY_LABELS, type CustomerDocumentRow, type DocumentCategory } from '@/lib/documents/types'
import { RowActionsButton, RowContextMenu, type ContextMenuItem, type ContextMenuState } from '../shared/RowContextMenu'
import { RightSlideout } from '../shared/RightSlideout'
import { LoadingState, ErrorState } from '../PageHeader'

const UPLOAD_ACCEPT =
  '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain'

function relatedLabel(row: CustomerDocumentRow) {
  if (row.claim_reference) return `Claim ${row.claim_reference}`
  if (row.policy_number) return `Policy ${row.policy_number}`
  if (row.policy_id) return 'Policy'
  if (row.claim_id) return 'Claim'
  return 'Customer'
}

function formatLabel(row: CustomerDocumentRow) {
  return (row.extension || row.mime_type.split('/').pop() || 'file').toUpperCase()
}

export function CustomerDocumentsPanel({
  personId,
  policyId,
  claimId,
  customerName,
  customerVisibleOnly = false,
  allowUpload = true,
  compact = false,
}: {
  personId?: string | null
  policyId?: string | null
  claimId?: string | null
  customerName?: string | null
  customerVisibleOnly?: boolean
  allowUpload?: boolean
  compact?: boolean
}) {
  const category = useDataCategory()
  const profile = useSalesProfile()
  const tenantId = profile.data?.brokerage?.id ?? null
  const [q, setQ] = useState('')
  const [menu, setMenu] = useState<ContextMenuState>(null)
  const [focused, setFocused] = useState<CustomerDocumentRow | null>(null)
  const [tab, setTab] = useState<'preview' | 'details' | 'history'>('preview')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('supporting')

  const docs = useCustomerDocuments({
    personId,
    policyId,
    claimId,
    query: q || null,
    customerVisibleOnly,
    enabled: Boolean(personId || policyId || claimId || customerVisibleOnly),
  })

  const rows = docs.data?.rows ?? []
  const historyRows = useMemo(() => {
    if (!focused) return []
    return rows.filter(
      (r) =>
        r.category === focused.category &&
        r.policy_id === focused.policy_id &&
        r.claim_id === focused.claim_id,
    )
  }, [focused, rows])

  const openPreview = async (row: CustomerDocumentRow) => {
    setFocused(row)
    setTab('preview')
    setPreviewUrl(null)
    setBusy('Opening…')
    try {
      const { url } = await openCustomerDocument(category, row.id)
      setPreviewUrl(url)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not open document')
    } finally {
      setBusy(null)
    }
  }

  const downloadRow = async (row: CustomerDocumentRow) => {
    setBusy('Downloading…')
    try {
      const { url, meta } = await openCustomerDocument(category, row.id)
      const a = document.createElement('a')
      a.href = url
      a.download = meta.original_filename
      a.target = '_blank'
      a.rel = 'noreferrer'
      a.click()
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Download failed')
    } finally {
      setBusy(null)
    }
  }

  const menuItems = (row: CustomerDocumentRow): ContextMenuItem[] => [
    { id: 'preview', label: 'Preview', icon: Eye, onSelect: () => void openPreview(row) },
    { id: 'download', label: 'Download', icon: Download, onSelect: () => void downloadRow(row) },
    { id: 'details', label: 'Details', onSelect: () => { setFocused(row); setTab('details') } },
  ]

  const onUpload = async (files: FileList | null) => {
    if (!files?.length || !tenantId || !personId) return
    setBusy('Uploading…')
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadMedia({
          tenantId,
          file,
          purpose: uploadCategory,
          kind: 'document',
          ownerTable: policyId ? 'policy_covers' : claimId ? 'claims' : 'persons',
          ownerId: policyId ?? claimId ?? personId,
        })
        await customerDocumentsApi.register(category, {
          personId,
          mediaAssetId: uploaded.id,
          title: file.name,
          docCategory: uploadCategory,
          source: uploadCategory === 'policy_wording' ? 'insurer' : 'uploaded',
          status: 'issued',
          customerVisible: customerVisibleOnly ? true : false,
          policyId,
          claimId,
          documentDate: new Date().toISOString().slice(0, 10),
          linkAsWording: uploadCategory === 'policy_wording' && Boolean(policyId),
        })
      }
      setToast(customerName ? `Saved to ${customerName} → Documents` : 'Document saved')
      void docs.refetch()
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setBusy(null)
    }
  }

  if (docs.isLoading) return <LoadingState label="Loading documents…" />
  if (docs.error) return <ErrorState message={(docs.error as Error).message} />

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
          <input
            className="w-full rounded-lg border border-navy-800/15 bg-white py-2 pr-3 pl-8 text-sm"
            placeholder="Search documents…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {allowUpload && personId && tenantId && (
          <>
            <select
              className="rounded-lg border border-navy-800/15 bg-white px-2 py-2 text-sm"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
            >
              {(Object.keys(DOC_CATEGORY_LABELS) as DocumentCategory[]).map((k) => (
                <option key={k} value={k}>
                  {DOC_CATEGORY_LABELS[k]}
                </option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-navy-800/15 bg-white px-3 py-2 text-sm font-medium text-navy-800 hover:bg-mist">
              <FileUp className="h-3.5 w-3.5" />
              Upload
              <input type="file" className="hidden" accept={UPLOAD_ACCEPT} multiple onChange={(e) => void onUpload(e.target.files)} />
            </label>
          </>
        )}
      </div>

      {toast && (
        <p className="rounded-lg border border-brand-200 bg-brand-50/60 px-3 py-2 text-xs text-navy-800">
          {toast}
          {focused && (
            <button type="button" className="ml-2 font-semibold text-brand-700 underline" onClick={() => void openPreview(focused)}>
              Open document
            </button>
          )}
        </p>
      )}
      {busy && <p className="text-xs text-navy-500">{busy}</p>}

      {!rows.length ? (
        <p className="rounded-xl border border-dashed border-navy-800/15 bg-navy-50/40 px-3 py-4 text-sm text-navy-600">
          No documents yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-navy-800/10 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-navy-800/10 bg-navy-50/50 text-[11px] font-semibold tracking-wide text-navy-500 uppercase">
              <tr>
                <th className="px-3 py-2">Title</th>
                {!compact && <th className="px-3 py-2">Category</th>}
                <th className="px-3 py-2">Format</th>
                {!compact && <th className="px-3 py-2">Related</th>}
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Version</th>
                <th className="px-3 py-2">Visibility</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-navy-800/5 hover:bg-mist/60"
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setMenu({ x: e.clientX, y: e.clientY, items: menuItems(row) })
                  }}
                >
                  <td className="px-3 py-2 font-medium text-navy-900">
                    <button type="button" className="text-left hover:underline" onClick={() => void openPreview(row)}>
                      {row.title}
                    </button>
                    {row.status === 'draft' && (
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">Draft</span>
                    )}
                  </td>
                  {!compact && <td className="px-3 py-2 text-navy-700">{DOC_CATEGORY_LABELS[row.category] ?? row.category}</td>}
                  <td className="px-3 py-2 text-navy-700">{formatLabel(row)}</td>
                  {!compact && <td className="px-3 py-2 text-navy-700">{relatedLabel(row)}</td>}
                  <td className="px-3 py-2 text-navy-700">{row.document_date ?? row.created_at.slice(0, 10)}</td>
                  <td className="px-3 py-2 text-navy-700">{row.version_label ?? '—'}</td>
                  <td className="px-3 py-2 text-navy-700">{row.customer_visible ? 'Customer' : 'Internal'}</td>
                  <td className="px-3 py-2 text-right">
                    <RowActionsButton
                      label="Actions"
                      items={menuItems(row)}
                      onOpen={setMenu}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RowContextMenu state={menu} onClose={() => setMenu(null)} />

      <RightSlideout
        open={Boolean(focused)}
        onClose={() => {
          setFocused(null)
          setPreviewUrl(null)
        }}
        title={focused?.title ?? 'Document'}
        subtitle={focused ? `${DOC_CATEGORY_LABELS[focused.category]} · ${focused.status}` : undefined}
        size="wide"
        footer={
          focused ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="accent" type="button" onClick={() => void downloadRow(focused)}>
                <Download /> Download
              </Button>
              {previewUrl && (
                <Button size="sm" variant="outline" type="button" onClick={() => window.open(previewUrl, '_blank')}>
                  Print
                </Button>
              )}
            </div>
          ) : null
        }
      >
        {focused && (
          <div className="space-y-3">
            <div className="flex gap-2 border-b border-navy-800/10 pb-2 text-sm">
              {(['preview', 'details', 'history'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`rounded-md px-2.5 py-1 capitalize ${tab === t ? 'bg-brand-50 font-semibold text-brand-800' : 'text-navy-600'}`}
                  onClick={() => {
                    setTab(t)
                    if (t === 'preview' && !previewUrl) void openPreview(focused)
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            {tab === 'preview' && (
              <div className="min-h-[420px] rounded-lg border border-navy-800/10 bg-navy-50/40">
                {previewUrl && focused.mime_type.includes('pdf') ? (
                  <iframe title={focused.title} src={previewUrl} className="h-[520px] w-full rounded-lg" />
                ) : previewUrl ? (
                  <div className="p-4 text-sm">
                    <p className="mb-2 text-navy-700">Preview is available for PDFs. Download for the original format.</p>
                    <a href={previewUrl} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">
                      Open file
                    </a>
                  </div>
                ) : (
                  <p className="p-4 text-sm text-navy-500">{busy ?? 'Loading preview…'}</p>
                )}
              </div>
            )}
            {tab === 'details' && (
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Title</dt><dd>{focused.title}</dd></div>
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Category</dt><dd>{DOC_CATEGORY_LABELS[focused.category]}</dd></div>
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">File</dt><dd>{focused.original_filename}</dd></div>
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Version</dt><dd>{focused.version_label ?? '—'}</dd></div>
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Status</dt><dd>{focused.status}</dd></div>
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Visibility</dt><dd>{focused.customer_visible ? 'Customer' : 'Internal'}</dd></div>
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Issued</dt><dd>{focused.issued_at?.slice(0, 19).replace('T', ' ') ?? '—'}</dd></div>
                <div><dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Related</dt><dd>{relatedLabel(focused)}</dd></div>
              </dl>
            )}
            {tab === 'history' && (
              <ul className="space-y-2 text-sm">
                {historyRows.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-2 rounded-lg border border-navy-800/10 px-3 py-2">
                    <span>
                      <span className="font-medium">{h.version_label ?? h.title}</span>
                      <span className="mt-0.5 block text-xs text-navy-500">
                        {h.status} · {h.document_date ?? h.created_at.slice(0, 10)}
                      </span>
                    </span>
                    <Button size="sm" variant="outline" type="button" onClick={() => void openPreview(h)}>
                      Open
                    </Button>
                  </li>
                ))}
                {!historyRows.length && <li className="text-navy-500">No related versions.</li>}
              </ul>
            )}
          </div>
        )}
      </RightSlideout>
    </div>
  )
}
