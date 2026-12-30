import { supabase } from '@/lib/supabase/client'
import type { PolicyDocument } from './types'

export type RecordKind = 'item' | 'quote' | 'policy'

export interface LinkedFile {
  linkId: string
  id: string
  fileName: string
  sizeBytes: number
  addedAt: string
  mimeType?: string
  cover?: string
}

export interface LinkedMail {
  linkId: string
  id: string
  title: string
  fromName: string
  sentAt: string
  folder: string
}

export interface RecordWorkspace {
  files: LinkedFile[]
  mail: LinkedMail[]
}

export interface LinkTarget {
  id: string
  label: string
  itemType?: string
  cover?: string | null
  insurer?: string | null
}

export interface LinkTargets {
  items: LinkTarget[]
  quotes: LinkTarget[]
  policies: LinkTarget[]
}

export interface MailAttachment {
  id: string
  messageId: string
  documentId?: string | null
  fileName: string
  mimeType?: string | null
  sizeBytes: number
}

export interface SourceLink {
  id: string
  targetKind: RecordKind
  targetId: string
}

function db() {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

async function signedUrl(bucket: string, path: string) {
  const { data, error } = await db().storage.from(bucket).createSignedUrl(path, 600)
  if (error || !data?.signedUrl) throw new Error(error?.message || 'That file could not be opened.')
  return data.signedUrl
}

const previewUrls = new Map<string, Promise<string>>()

function cachedPreview(key: string, load: () => Promise<string>) {
  const existing = previewUrls.get(key)
  if (existing) return existing
  const next = load().catch((err) => {
    previewUrls.delete(key)
    throw err
  })
  previewUrls.set(key, next)
  return next
}

export function isImageFile(fileName?: string | null, mimeType?: string | null) {
  if (mimeType && /^image\/(jpeg|jpg|png|webp|gif)$/i.test(mimeType)) return true
  return Boolean(fileName && /\.(jpe?g|png|webp|gif)$/i.test(fileName))
}

export async function uploadProfileFiles(files: File[], notify = true): Promise<PolicyDocument[]> {
  const added: PolicyDocument[] = []
  for (const file of files) {
    const prep = await rpc<{ bucket: string; storage_path: string }>('customer_profile_prepare_upload', {
      p_file_name: file.name,
      p_mime: file.type || null,
      p_size: file.size,
    })
    const { error } = await db().storage.from(prep.bucket).upload(prep.storage_path, file, {
      contentType: file.type || undefined,
      upsert: false,
    })
    if (error) throw new Error(error.message)
    added.push(await rpc<PolicyDocument>('customer_profile_register_document', {
      p_storage_path: prep.storage_path,
      p_file_name: file.name,
      p_mime: file.type || null,
      p_size: file.size,
      p_notify: notify,
    }))
  }
  return added
}

export async function profileDocumentUrl(id: string) {
  return cachedPreview(`document:${id}`, async () => {
    const meta = await rpc<{ bucket: string; path: string }>('profile_document_open', { p_document_id: id })
    return signedUrl(meta.bucket, meta.path)
  })
}

export async function mailAttachmentUrl(id: string) {
  return cachedPreview(`mail:${id}`, async () => {
    const meta = await rpc<{ bucket: string; path: string }>('mailbox_attachment_open', { p_attachment_id: id })
    return signedUrl(meta.bucket, meta.path)
  })
}

export async function openProfileDocument(id: string) {
  window.open(await profileDocumentUrl(id), '_blank', 'noopener')
}

export async function openMailAttachment(id: string) {
  window.open(await mailAttachmentUrl(id), '_blank', 'noopener')
}

export type ItemImage = {
  source: 'document' | 'mail'
  id: string
  fileName: string
  mimeType?: string | null
}

export async function loadItemImages(itemIds: string[]): Promise<Record<string, ItemImage[]>> {
  const unique = [...new Set(itemIds.filter(Boolean))]
  const workspaces = await Promise.all(unique.map((id) => loadRecordWorkspace('item', id).catch(() => ({ files: [], mail: [] } as RecordWorkspace))))
  const mailIds = [...new Set(workspaces.flatMap((workspace) => workspace.mail.map((row) => row.id)))]
  const attachments = await listMailAttachments(mailIds).catch(() => [] as MailAttachment[])
  const byMessage = new Map<string, MailAttachment[]>()
  attachments.forEach((file) => {
    const list = byMessage.get(file.messageId) ?? []
    list.push(file)
    byMessage.set(file.messageId, list)
  })

  const images: Record<string, ItemImage[]> = {}
  unique.forEach((id, index) => {
    const seen = new Set<string>()
    const rows: ItemImage[] = []
    const add = (row: ItemImage) => {
      const key = `${row.source}:${row.id}`
      if (seen.has(key) || !isImageFile(row.fileName, row.mimeType)) return
      seen.add(key)
      rows.push(row)
    }
    workspaces[index].files.forEach((file) => add({ source: 'document', id: file.id, fileName: file.fileName, mimeType: file.mimeType }))
    workspaces[index].mail.forEach((mail) => {
      ;(byMessage.get(mail.id) ?? []).forEach((file) => add({ source: 'mail', id: file.id, fileName: file.fileName, mimeType: file.mimeType }))
    })
    images[id] = rows
  })
  return images
}

export function itemImageUrl(image: ItemImage) {
  return image.source === 'document' ? profileDocumentUrl(image.id) : mailAttachmentUrl(image.id)
}

export const loadLinkTargets = () => rpc<LinkTargets>('profile_link_targets')
export const loadRecordWorkspace = (kind: RecordKind, id: string) =>
  rpc<RecordWorkspace>('profile_record_workspace', { p_target_kind: kind, p_target_id: id })
export const linkRecord = (sourceKind: 'document' | 'mail', sourceId: string, targetKind: RecordKind, targetId: string) =>
  rpc<{ id: string }>('profile_record_link', {
    p_source_kind: sourceKind,
    p_source_id: sourceId,
    p_target_kind: targetKind,
    p_target_id: targetId,
  })
export const unlinkRecord = (linkId: string) => rpc('profile_record_unlink', { p_link_id: linkId })
export const loadSourceLinks = (sourceKind: 'document' | 'mail', sourceId: string) =>
  rpc<SourceLink[]>('profile_source_links', { p_source_kind: sourceKind, p_source_id: sourceId })
export const attachMailDocuments = (sourceMessageId: string, documentIds: string[]) =>
  rpc<{ attached: number }>('mailbox_attach_documents', {
    p_source_message_id: sourceMessageId,
    p_document_ids: documentIds,
  })
export const listMailAttachments = (messageIds: string[]) =>
  messageIds.length
    ? rpc<MailAttachment[]>('mailbox_attachments_list', { p_message_ids: messageIds })
    : Promise.resolve([] as MailAttachment[])
export const saveMailAttachment = (attachmentId: string) =>
  rpc<PolicyDocument>('mailbox_save_attachment', { p_attachment_id: attachmentId })

export async function findOwnSentMessage(sourceMessageId: string): Promise<string | null> {
  const { data, error } = await db()
    .from('message_refs')
    .select('id')
    .eq('folder', 'sent')
    .eq('source_message_id', `${sourceMessageId}-sent`)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data?.id ?? null
}

export function kindLabel(kind: RecordKind) {
  if (kind === 'item') return 'item'
  if (kind === 'quote') return 'quote'
  return 'policy'
}

export function targetName(targets: LinkTargets | null, kind: RecordKind, id: string) {
  if (!targets) return kindLabel(kind)
  const rows = kind === 'item' ? targets.items : kind === 'quote' ? targets.quotes : targets.policies
  return rows.find((row) => row.id === id)?.label ?? kindLabel(kind)
}
