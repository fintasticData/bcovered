export type DocumentCategory =
  | 'policy_wording'
  | 'policy_schedule'
  | 'policy_pack'
  | 'claim_report'
  | 'claims_register'
  | 'evidence'
  | 'supporting'
  | 'other'

export type DocumentSource = 'generated' | 'uploaded' | 'insurer' | 'archived_issue'
export type DocumentStatus = 'draft' | 'issued'

export interface CustomerDocumentRow {
  id: string
  tenant_id: string
  data_category: string
  person_id: string
  policy_id: string | null
  claim_id: string | null
  business_site_id: string | null
  media_asset_id: string
  bucket: string
  storage_path: string
  title: string
  original_filename: string
  extension: string
  mime_type: string
  file_size: number | null
  category: DocumentCategory
  source: DocumentSource
  document_date: string | null
  version_label: string | null
  policy_version_id: string | null
  status: DocumentStatus
  customer_visible: boolean
  created_by: string | null
  issued_at: string | null
  issued_by: string | null
  created_at: string
  updated_at: string
  policy_number?: string | null
  claim_reference?: string | null
  customer_name?: string | null
}

export interface DocumentAccessMeta {
  document_id: string
  bucket: string
  storage_path: string
  mime_type: string
  original_filename: string
  title: string
  category: DocumentCategory
  status: DocumentStatus
  customer_visible: boolean
  expires_in_seconds: number
}

export interface RegisterDocumentResult {
  outcome: string
  document_id: string
  title: string
  status: DocumentStatus
  category: DocumentCategory
  customer_visible: boolean
  storage_path: string
  bucket: string
  person_id: string
  policy_id: string | null
  claim_id: string | null
  replayed?: boolean
}

export const DOC_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  policy_wording: 'Policy wording',
  policy_schedule: 'Policy schedule',
  policy_pack: 'Policy pack',
  claim_report: 'Claim report',
  claims_register: 'Claims register',
  evidence: 'Evidence',
  supporting: 'Supporting',
  other: 'Other',
}

export function formatNotRecorded(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not recorded'
  if (typeof value === 'number' && Number.isNaN(value)) return 'Not recorded'
  return String(value)
}

export function zarOrNotRecorded(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'Not recorded'
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(n)
}
