import { supabase, supabaseAuth } from '@/lib/supabase/client'

export type MailCategory = 'quote' | 'claim' | 'endorsement' | 'renewal' | 'general'

export const MAIL_CATEGORIES: { id: MailCategory; label: string }[] = [
  { id: 'quote', label: 'Quotes' },
  { id: 'claim', label: 'Claims' },
  { id: 'endorsement', label: 'Endorsements' },
  { id: 'renewal', label: 'Renewals' },
  { id: 'general', label: 'General' },
]

export type MailFolder = 'inbox' | 'sent' | 'drafts'

export type MailMessage = {
  id: string
  folder: MailFolder
  fromAddress: string
  fromName: string | null
  toAddresses: string[]
  subject: string
  snippet: string
  body: string | null
  category: MailCategory
  threadId: string | null
  receivedAt: string
  read: boolean
  meta: {
    sender_role?: 'client' | 'insurer' | 'broker'
    reference?: string
    attachments?: string[]
    missing?: string[]
    pending?: boolean
    sample?: boolean
    /** Sent by another app member through the app (replyable). */
    internal?: boolean
  }
}

export type MemberAddress = { address: string; displayName: string }

export type OutgoingMail = {
  to: string[]
  subject: string
  body: string
  category: MailCategory
  draftId?: string | null
}

export type Mailbox = {
  id: string
  address: string
  label: string
  source: 'database' | 'sample'
}

type MessageRow = {
  id: string
  folder: MailFolder | null
  from_address: string
  from_name: string | null
  to_addresses: string[] | null
  subject: string | null
  snippet: string | null
  body: string | null
  category: MailCategory | null
  thread_id: string | null
  received_at: string
  read_at: string | null
  meta: MailMessage['meta'] | null
}

const SAMPLE_MAILBOX: Mailbox = { id: 'sample', address: 'guest@mail.bcovered.co.za', label: 'Sample inbox', source: 'sample' }

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

/** Mirrors the rows ensure_my_mailbox() seeds, for guests and builds without Supabase. */
function sampleMessages(): MailMessage[] {
  const rows: Omit<MailMessage, 'folder' | 'toAddresses' | 'body'>[] = [
    { id: 'sample-endorse-1', fromAddress: 'client@example.com', fromName: 'Thabo Nkosi', subject: 'Please add my new Mercedes-Benz', snippet: 'I bought a 2024 Mercedes-Benz C200 and need it added to my policy from Monday.', category: 'endorsement', threadId: 'thread-thabo-1', receivedAt: ago(35), read: false, meta: { sample: true, sender_role: 'client' } },
    { id: 'sample-quote-1', fromAddress: 'quotes@insurer.example', fromName: 'Insurer quotations desk', subject: 'Updated quotation received', snippet: 'Motor quotation QT-00342 attached. Premium revised after the no-claims bonus check.', category: 'quote', threadId: 'thread-qt-00342', receivedAt: ago(120), read: false, meta: { sample: true, sender_role: 'insurer', reference: 'QT-00342', attachments: ['Quotation.pdf'] } },
    { id: 'sample-confirm-1', fromAddress: 'broker@bcovered.example', fromName: 'B Covered broker desk', subject: 'Please confirm your vehicle details', snippet: 'Before we bind cover, please confirm the registration and tracking device on file.', category: 'quote', threadId: 'thread-qt-00342', receivedAt: ago(300), read: false, meta: { sample: true, sender_role: 'broker', pending: true } },
    { id: 'sample-claim-1', fromAddress: 'priya.naidoo@example.com', fromName: 'Priya Naidoo', subject: 'Accident photographs attached', snippet: "Photos from this morning's fender-bender. The rear bumper photo is still missing.", category: 'claim', threadId: 'thread-priya-claim', receivedAt: ago(1440), read: false, meta: { sample: true, sender_role: 'client', missing: ['rear bumper photo'] } },
    { id: 'sample-renewal-1', fromAddress: 'priya.naidoo@example.com', fromName: 'Priya Naidoo', subject: 'When is my renewal date?', snippet: 'Hi B Covered, can you confirm when my personal lines renewal date is?', category: 'renewal', threadId: 'thread-priya-1', receivedAt: ago(2880), read: true, meta: { sample: true, sender_role: 'client' } },
    { id: 'sample-general-1', fromAddress: 'priya.naidoo@example.com', fromName: 'Priya Naidoo', subject: 'Please send my policy document', snippet: 'Please send me my policy schedule for the current year.', category: 'general', threadId: 'thread-priya-1', receivedAt: ago(4320), read: true, meta: { sample: true, sender_role: 'client' } },
  ]
  return rows.map((r) => ({ ...r, folder: 'inbox', toAddresses: [SAMPLE_MAILBOX.address], body: null }))
}

let guestMessages: MailMessage[] | null = null
let lastDigest: MailSummary | null = null

/** Last inbox digest seen this session (sample digest before the inbox is opened) — for My Day. */
export function cachedInboxDigest(): MailSummary {
  return lastDigest ?? summarise(guestMessages ?? sampleMessages())
}

function useDatabase() {
  return Boolean(supabase) && supabaseAuth.get().status === 'signed_in'
}

function fromRow(r: MessageRow): MailMessage {
  return {
    id: r.id,
    folder: r.folder ?? 'inbox',
    fromAddress: r.from_address,
    fromName: r.from_name,
    toAddresses: r.to_addresses ?? [],
    subject: r.subject ?? '(no subject)',
    snippet: r.snippet ?? '',
    body: r.body,
    category: r.category ?? 'general',
    threadId: r.thread_id,
    receivedAt: r.received_at,
    read: Boolean(r.read_at),
    meta: r.meta ?? {},
  }
}

/** Signed in: provisions (once) and returns the caller's inbox. Otherwise the in-memory sample inbox. */
export async function ensureMyMailbox(): Promise<Mailbox> {
  if (!useDatabase() || !supabase) return SAMPLE_MAILBOX
  const { data, error } = await supabase.rpc('ensure_my_mailbox')
  if (error) throw new Error(error.message)
  const row = data as { id: string; address: string; label: string }
  return { id: row.id, address: row.address, label: row.label, source: 'database' }
}

/** Every message in the mailbox across Inbox, Sent and Drafts. */
export async function listAllMessages(mailbox: Mailbox): Promise<MailMessage[]> {
  let messages: MailMessage[]
  if (mailbox.source === 'sample' || !supabase) {
    guestMessages ??= sampleMessages()
    messages = guestMessages
  } else {
    const { data, error } = await supabase
      .from('message_refs')
      .select('id, folder, from_address, from_name, to_addresses, subject, snippet, body, category, thread_id, received_at, read_at, meta')
      .eq('mailbox_id', mailbox.id)
      .order('received_at', { ascending: false })
      .limit(300)
    if (error) throw new Error(error.message)
    messages = (data as MessageRow[]).map(fromRow)
  }
  lastDigest = summarise(messages)
  return messages
}

/** Inbox messages, optionally narrowed to unread or one category. */
export async function listMessages(mailbox: Mailbox, filter: MailCategory | 'all' | 'unread' = 'all'): Promise<MailMessage[]> {
  const inbox = (await listAllMessages(mailbox)).filter((m) => m.folder === 'inbox')
  if (filter === 'all') return inbox
  if (filter === 'unread') return inbox.filter((m) => !m.read)
  return inbox.filter((m) => m.category === filter)
}

function requireDatabase(mailbox: Mailbox) {
  if (mailbox.source === 'sample' || !supabase) throw new Error('Log in to send or save mail.')
  return supabase
}

/** App-member address book (other members only). An empty query lists members for the dropdown. */
export async function searchMembers(query: string): Promise<MemberAddress[]> {
  if (!supabase || !useDatabase()) return []
  const { data, error } = await supabase.rpc('mailbox_directory', { p_query: query.trim() })
  if (error) throw new Error(error.message)
  return (data as { address: string; display_name: string }[]).map((r) => ({ address: r.address, displayName: r.display_name }))
}

export async function saveDraft(mailbox: Mailbox, mail: OutgoingMail): Promise<string> {
  const db = requireDatabase(mailbox)
  const { data, error } = await db.rpc('mailbox_save_draft', {
    p_draft_id: mail.draftId ?? null,
    p_to: mail.to,
    p_subject: mail.subject,
    p_body: mail.body,
    p_category: mail.category,
  })
  if (error) throw new Error(error.message)
  return data as string
}

export async function deleteDraft(mailbox: Mailbox, draftId: string): Promise<void> {
  const db = requireDatabase(mailbox)
  const { error } = await db.rpc('mailbox_delete_draft', { p_draft_id: draftId })
  if (error) throw new Error(error.message)
}

/** Delivers to app-member mailboxes only; the database rejects any non-member address. */
export async function sendMail(mailbox: Mailbox, mail: OutgoingMail): Promise<{ delivered: number }> {
  const db = requireDatabase(mailbox)
  const { data, error } = await db.rpc('mailbox_send', {
    p_to: mail.to,
    p_subject: mail.subject,
    p_body: mail.body,
    p_category: mail.category,
    p_draft_id: mail.draftId ?? null,
  })
  if (error) throw new Error(error.message)
  return { delivered: Number((data as { delivered?: number }).delivered ?? 0) }
}

export const MEMBER_DOMAIN = '@mail.bcovered.co.za'

export function isMemberAddress(address: string): boolean {
  return /^[a-z0-9.]+@mail\.bcovered\.co\.za$/i.test(address.trim())
}

export async function markRead(mailbox: Mailbox, messageId: string): Promise<void> {
  if (mailbox.source === 'sample' || !supabase) {
    guestMessages = (guestMessages ?? sampleMessages()).map((m) => (m.id === messageId ? { ...m, read: true } : m))
    return
  }
  const { error } = await supabase.rpc('mailbox_mark_read', { p_message_id: messageId })
  if (error) throw new Error(error.message)
  if (lastDigest && lastDigest.unread > 0) lastDigest = { ...lastDigest, unread: lastDigest.unread - 1 }
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const word = (n: number) => WORDS[n] ?? String(n)
const plural = (n: number, one: string, many: string) => `${word(n)} ${n === 1 ? one : many}`

export type MailSummary = {
  unread: number
  needsAttention: number
  byCategory: Record<MailCategory, number>
  text: string
}

/** Rule-based Ava digest. Message text is untrusted, so only structured fields are read. */
export function summarise(messages: MailMessage[]): MailSummary {
  const unreadMsgs = messages.filter((m) => m.folder === 'inbox' && !m.read)
  const byCategory = { quote: 0, claim: 0, endorsement: 0, renewal: 0, general: 0 } as Record<MailCategory, number>
  for (const m of unreadMsgs) byCategory[m.category] += 1

  const clientRequests = unreadMsgs.filter((m) => m.meta.sender_role === 'client').length
  const claimsMissing = unreadMsgs.filter((m) => m.category === 'claim' && (m.meta.missing?.length ?? 0) > 0).length
  const quotesReady = unreadMsgs.filter((m) => m.category === 'quote' && m.meta.sender_role === 'insurer').length
  const pending = unreadMsgs.filter((m) => m.meta.pending).length
  const fromMembers = unreadMsgs.filter((m) => m.meta.internal).length

  const parts: string[] = []
  if (claimsMissing) parts.push(`${plural(claimsMissing, 'claim is', 'claims are')} missing information`.toLowerCase())
  if (quotesReady) parts.push(`${plural(quotesReady, 'quotation is', 'quotations are')} ready for review`.toLowerCase())
  if (pending) parts.push(`${plural(pending, 'request is', 'requests are')} waiting on a reply`.toLowerCase())
  if (fromMembers) parts.push(`${plural(fromMembers, 'new message', 'new messages')} from app members`.toLowerCase())

  let text: string
  if (!unreadMsgs.length) text = 'You are all caught up. Nothing new in your inbox.'
  else {
    const lead = clientRequests
      ? `You have ${plural(clientRequests, 'customer request', 'customer requests').toLowerCase()} needing attention.`
      : `You have ${plural(unreadMsgs.length, 'unread message', 'unread messages').toLowerCase()}.`
    const joined = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? ''
    text = joined ? `${lead} ${joined.charAt(0).toUpperCase()}${joined.slice(1)}.` : lead
  }

  return { unread: unreadMsgs.length, needsAttention: clientRequests + claimsMissing + pending, byCategory, text }
}
