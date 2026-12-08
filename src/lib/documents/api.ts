import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { salesRpc } from '@/copilot/salesApi'
import { useDataCategory, type DataCategory } from '@/lib/supabase/category'
import { supabase } from '@/lib/supabase/client'
import { mediaObjectPath, uploadMedia, type MediaBucket } from '@/lib/supabase/media'
import type {
  CustomerDocumentRow,
  DocumentAccessMeta,
  DocumentCategory,
  DocumentSource,
  DocumentStatus,
  RegisterDocumentResult,
} from './types'

async function rpc<T>(fn: string, args: Record<string, unknown>, category: DataCategory): Promise<T> {
  return salesRpc<T>(fn, args, category)
}

export const customerDocumentsApi = {
  list: (
    c: DataCategory,
    a: {
      personId?: string | null
      policyId?: string | null
      claimId?: string | null
      docCategory?: string | null
      query?: string | null
      customerVisibleOnly?: boolean
    } = {},
  ) =>
    rpc<{ rows: CustomerDocumentRow[] }>(
      'pc_list_customer_documents',
      {
        p_person_id: a.personId ?? null,
        p_policy_id: a.policyId ?? null,
        p_claim_id: a.claimId ?? null,
        p_doc_category: a.docCategory ?? null,
        p_query: a.query ?? null,
        p_customer_visible_only: a.customerVisibleOnly ?? false,
      },
      c,
    ),

  register: (
    c: DataCategory,
    a: {
      personId: string
      mediaAssetId: string
      title: string
      docCategory: DocumentCategory
      source: DocumentSource
      status?: DocumentStatus
      customerVisible?: boolean
      policyId?: string | null
      claimId?: string | null
      businessSiteId?: string | null
      documentDate?: string | null
      versionLabel?: string | null
      policyVersionId?: string | null
      issued?: boolean
      linkAsWording?: boolean
    },
  ) =>
    rpc<RegisterDocumentResult>(
      'pc_register_customer_document',
      {
        p_person_id: a.personId,
        p_media_asset_id: a.mediaAssetId,
        p_title: a.title,
        p_doc_category: a.docCategory,
        p_source: a.source,
        p_status: a.status ?? 'draft',
        p_customer_visible: a.customerVisible ?? false,
        p_policy_id: a.policyId ?? null,
        p_claim_id: a.claimId ?? null,
        p_business_site_id: a.businessSiteId ?? null,
        p_document_date: a.documentDate ?? null,
        p_version_label: a.versionLabel ?? null,
        p_policy_version_id: a.policyVersionId ?? null,
        p_issued: a.issued ?? false,
        p_link_as_wording: a.linkAsWording ?? false,
      },
      c,
    ),

  authorize: (c: DataCategory, documentId: string) =>
    rpc<DocumentAccessMeta>('pc_authorize_document_access', { p_document_id: documentId }, c),

  wordingStatus: (c: DataCategory, policyId: string) =>
    rpc<{
      wording_available: boolean
      wording_document_id: string | null
      title?: string
      bucket?: string
      storage_path?: string
      mime_type?: string
    }>('pc_policy_wording_status', { p_policy_id: policyId }, c),

  setWording: (c: DataCategory, policyId: string, documentId: string | null) =>
    rpc<{ outcome: string; policy_id: string; wording_document_id: string | null; wording_available: boolean }>(
      'pc_set_policy_wording',
      { p_policy_id: policyId, p_document_id: documentId },
      c,
    ),
}

/** Authorise then mint a short-lived signed URL for open/download. */
export async function openCustomerDocument(category: DataCategory, documentId: string): Promise<{ url: string; meta: DocumentAccessMeta }> {
  const meta = await customerDocumentsApi.authorize(category, documentId)
  if (!supabase) throw new Error('Supabase is not configured in this build.')
  const { data, error } = await supabase.storage.from(meta.bucket as MediaBucket).createSignedUrl(meta.storage_path, meta.expires_in_seconds || 3600)
  if (error || !data?.signedUrl) throw new Error(error?.message ?? 'Could not create signed URL')
  return { url: data.signedUrl, meta }
}

export class DocumentSaveError extends Error {
  mediaAssetId?: string
  constructor(message: string, mediaAssetId?: string) {
    super(message)
    this.name = 'DocumentSaveError'
    this.mediaAssetId = mediaAssetId
  }
}

/** Upload a Blob/File to media-docs, register media_assets + customer_documents.
 * Pass `mediaAssetId` on retry after a failed register so the blob is not re-uploaded. */
export async function saveBlobToCustomerDocument(a: {
  category: DataCategory
  tenantId: string
  personId: string
  file: Blob
  fileName: string
  mimeType: string
  title: string
  docCategory: DocumentCategory
  source: DocumentSource
  status?: DocumentStatus
  customerVisible?: boolean
  policyId?: string | null
  claimId?: string | null
  documentDate?: string | null
  versionLabel?: string | null
  policyVersionId?: string | null
  issued?: boolean
  linkAsWording?: boolean
  ownerTable?: string
  ownerId?: string
  /** Reuse after a prior upload when only registration failed. */
  mediaAssetId?: string
}): Promise<RegisterDocumentResult & { media_asset_id: string }> {
  let mediaAssetId = a.mediaAssetId
  if (!mediaAssetId) {
    const file =
      a.file instanceof File
        ? a.file
        : new File([a.file], a.fileName, { type: a.mimeType || 'application/pdf' })
    const uploaded = await uploadMedia({
      tenantId: a.tenantId,
      file,
      purpose: a.docCategory,
      kind: 'document',
      ownerTable: a.ownerTable,
      ownerId: a.ownerId,
    })
    mediaAssetId = uploaded.id
  }

  try {
    const result = await customerDocumentsApi.register(a.category, {
      personId: a.personId,
      mediaAssetId,
      title: a.title,
      docCategory: a.docCategory,
      source: a.source,
      status: a.status,
      customerVisible: a.customerVisible,
      policyId: a.policyId,
      claimId: a.claimId,
      documentDate: a.documentDate,
      versionLabel: a.versionLabel,
      policyVersionId: a.policyVersionId,
      issued: a.issued,
      linkAsWording: a.linkAsWording,
    })
    return { ...result, media_asset_id: mediaAssetId }
  } catch (e) {
    throw new DocumentSaveError(
      e instanceof Error
        ? `File uploaded but document registration failed: ${e.message}. Retry will reuse the uploaded file.`
        : 'Document registration failed after upload.',
      mediaAssetId,
    )
  }
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

export function useCustomerDocuments(a: {
  personId?: string | null
  policyId?: string | null
  claimId?: string | null
  query?: string | null
  customerVisibleOnly?: boolean
  enabled?: boolean
}) {
  const category = useDataCategory()
  return useQuery({
    queryKey: ['supabase', 'customer-documents', category, a.personId, a.policyId, a.claimId, a.query, a.customerVisibleOnly],
    queryFn: () =>
      customerDocumentsApi.list(category, {
        personId: a.personId,
        policyId: a.policyId,
        claimId: a.claimId,
        query: a.query,
        customerVisibleOnly: a.customerVisibleOnly,
      }),
    enabled: a.enabled !== false,
    retry: false,
  })
}

export function useCustomerDocumentMutation() {
  const category = useDataCategory()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: Parameters<typeof customerDocumentsApi.register>[1]) => customerDocumentsApi.register(category, args),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['supabase', 'customer-documents'] })
    },
  })
}

export { mediaObjectPath }
