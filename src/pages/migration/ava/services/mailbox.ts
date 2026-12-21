import { supabase, supabaseAuth } from '@/lib/supabase/client'

export type MailCategory = 'quote' | 'claim' | 'endorsement' | 'renewal' | 'general'

export const MAIL_CATEGORIES: { id: MailCategory; label: string }[] = [
  { id: 'quote', label: 'Quotes' },
  { id: 'claim', label: 'Claims' },
  { id: 'endorsement', label: 'Endorsements' },
  { id: 'renewal', label: 'Renewals' },
  { id: 'general', label: 'General' },
]

export type MailMessage = {
  id: string
  fromAddress: string
  fromName: string | null
  subject: string
  snippet: string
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
  }
}

export type Mailbox = {
  id: string
  address: string
  label: string
  source: 'database' | 'sample'
}

type MessageRow = {
  id: string
  from_address: string
  from_name: string | null
  subject: string | null
  snippet: string | null
  category: MailCategory | null
  thread_id: string | null
  received_at: string
  read_at: string | null
  meta: MailMessage['meta'] | null
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

/** Mirrors the rows ensure_my_mailbox() seeds, for guests and builds without Supabase. */
function sampleMessages(): MailMessage[] {
  return [
    { id: 'sample-endorse-1', fromAddress: 'client@example.com', fromName: 'Thabo Nkosi', subject: 'Please add my new Mercedes-Benz', snippet: 'I bought a 2024 Mercedes-Benz C200 and need it added to my policy from Monday.', category: 'endorsement', threadId: 'thread-thabo-1', receivedAt: ago(35), read: false, meta: { sample: true, sender_role: 'client' } },
    { id: 'sample-quote-1', fromAddress: 'quotes@insurer.example', fromName: 'Insurer quotations desk', subject: 'Updated quotation received', snippet: 'Motor quotation QT-00342 attached. Premium revised after the no-claims bonus check.', category: 'quote', threadId: 'thread-qt-00342', receivedAt: ago(120), read: false, meta: { sample: true, sender_role: 'insurer', reference: 'QT-00342', attachments: ['Quotation.pdf'] } },
    { id: 'sample-confirm-1', fromAddress: 'broker@bcovered.example', fromName: 'B Covered broker desk', subject: 'Please confirm your vehicle details', snippet: 'Before we bind cover, please confirm the registration and tracking device on file.', category: 'quote', threadId: 'thread-qt-00342', receivedAt: ago(300), read: false, meta: { sample: true, sender_role: 'broker', pending: true } },
    { id: 'sample-claim-1', fromAddress: 'priya.naidoo@example.com', fromName: 'Priya Naidoo', subject: 'Accident photographs attached', snippet: "Photos from this morning's fender-bender. The rear bumper photo is still missing.", category: 'claim', threadId: 'thread-priya-claim', receivedAt: ago(1440), read: false, meta: { sample: true, sender_role: 'client', missing: ['rear bumper photo'] } },
    { id: 'sample-renewal-1', fromAddress: 'priya.naidoo@example.com', fromName: 'Priya Naidoo', subject: 'When is my renewal date?', snippet: 'Hi B Covered, can you confirm when my personal lines renewal date is?', category: 'renewal', threadId: 'thread-priya-1', receivedAt: ago(2880), read: true, meta: { sample: true, sender_role: 'client' } },
    { id: 'sample-general-1', fromAddress: 'priya.naidoo@example.com', fromName: 'Priya Naidoo', subject: 'Please send my policy document', snippet: 'Please send me my policy schedule for the current year.', category: 'general', threadId: 'thread-priya-1', receivedAt: ago(4320), read: true, meta: { sample: true, sender_role: 'client' } },
  ]
}

let guestMessages: MailMessage[] | null = null
let lastDigest: MailSummary | null = null

/** Last inbox digest seen this session (sample digest before the inbox is opened) — for My Day. */
export function cachedInboxDigest(): MailSummary {
  return lastDigest ?? summarise(guestMessages ?? sampleMessages())
}

const SAMPLE_MAILBOX: Mailbox = { id: 'sample', address: 'guest-preview@in.bcovered.example', label: 'Sample inbox', source: 'sample' }

function useDatabase() {
  return Boolean(supabase) && supabaseAuth.get().status === 'signed_in'
}

function fromRow(r: MessageRow): MailMessage {
  return {
    id: r.id,
    fromAddress: r.from_address,
    fromName: r.from_name,
    subject: r.subject ?? '(no subject)',
    snippet: r.snippet ?? '',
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

export async function listMessages(mailbox: Mailbox, filter: MailCategory | 'all' | 'unread' = 'all'): Promise<MailMessage[]> {
  let messages: MailMessage[]
  if (mailbox.source === 'sample' || !supabase) {
    guestMessages ??= sampleMessages()
    messages = guestMessages
  } else {
    const { data, error } = await supabase
      .from('message_refs')
      .select('id, from_address, from_name, subject, snippet, category, thread_id, received_at, read_at, meta')
      .eq('mailbox_id', mailbox.id)
      .order('received_at', { ascending: false })
      .limit(200)
    if (error) throw new Error(error.message)
    messages = (data as MessageRow[]).map(fromRow)
  }
  lastDigest = summarise(messages)
  if (filter === 'all') return messages
  if (filter === 'unread') return messages.filter((m) => !m.read)
  return messages.filter((m) => m.category === filter)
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
  const unreadMsgs = messages.filter((m) => !m.read)
  const byCategory = { quote: 0, claim: 0, endorsement: 0, renewal: 0, general: 0 } as Record<MailCategory, number>
  for (const m of unreadMsgs) byCategory[m.category] += 1

  const clientRequests = unreadMsgs.filter((m) => m.meta.sender_role === 'client').length
  const claimsMissing = unreadMsgs.filter((m) => m.category === 'claim' && (m.meta.missing?.length ?? 0) > 0).length
  const quotesReady = unreadMsgs.filter((m) => m.category === 'quote' && m.meta.sender_role === 'insurer').length
  const pending = unreadMsgs.filter((m) => m.meta.pending).length

  const parts: string[] = []
  if (claimsMissing) parts.push(`${plural(claimsMissing, 'claim is', 'claims are')} missing information`.toLowerCase())
  if (quotesReady) parts.push(`${plural(quotesReady, 'quotation is', 'quotations are')} ready for review`.toLowerCase())
  if (pending) parts.push(`${plural(pending, 'request is', 'requests are')} waiting on a reply`.toLowerCase())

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
