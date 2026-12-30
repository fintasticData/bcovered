import { supabase } from '@/lib/supabase/client'

function db() {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export type ChatKind =
  | 'direct' | 'private_group' | 'public_group' | 'channel'
  | 'broker' | 'business' | 'claim' | 'policy' | 'concierge' | 'support' | 'ai'

export interface ChatPerson {
  user_id: string
  name: string
  role?: string
  status?: string
  staff?: boolean
  related?: boolean
}

export interface ChatConversation {
  id: string
  kind: ChatKind
  status: string
  title: string | null
  display_title: string
  description?: string | null
  record_table?: string | null
  record_id?: string | null
  last_message_at: string | null
  last_message_preview: string | null
  unread: number
  membership: string
  muted: boolean
  pinned: boolean
  others: ChatPerson[]
}

export interface ChatHome {
  unread: number
  conversations: ChatConversation[]
  requests: { id: string; title: string; preview: string | null; created_at: string }[]
}

export interface ChatAttachment {
  id: string
  file_name: string
  mime_type: string | null
  file_size: number | null
}

export interface ChatMessage {
  id: string
  sender_id: string
  sender_name: string
  body: string
  kind: string
  reply_to_id: string | null
  edited_at: string | null
  deleted_for_everyone_at: string | null
  created_at: string
  mine: boolean
  reactions: { emoji: string; user_id: string; mine: boolean }[]
  attachments: ChatAttachment[]
  read_count: number
}

export interface ChatThread {
  conversation: {
    id: string
    kind: ChatKind
    status: string
    title: string
    description: string | null
    record_table: string | null
    record_id: string | null
    membership: string
  }
  participants: ChatPerson[]
  messages: ChatMessage[]
  links: { record_table: string; record_id: string }[]
}

export async function currentChatUserId(): Promise<string | null> {
  const { data } = await db().auth.getUser()
  return data.user?.id ?? null
}

export const loadChatHome = () => rpc<ChatHome>('chat_home')
export const loadChatUnread = () => rpc<number>('chat_unread_count')
export const searchChatPeople = (query: string) => rpc<ChatPerson[]>('chat_directory', { p_query: query })
export const openDirectChat = (userId: string) => rpc<{ id: string; status: string; kind: string }>('chat_open_direct', { p_user_id: userId })
export const createChatGroup = (title: string, userIds: string[]) =>
  rpc<{ id: string }>('chat_create_group', { p_title: title, p_user_ids: userIds })
export const addChatMembers = (id: string, userIds: string[]) =>
  rpc<{ id: string; added: number }>('chat_add_members', { p_conversation_id: id, p_user_ids: userIds })
export const loadChatThread = (id: string, markRead = true) =>
  rpc<ChatThread>('chat_thread', { p_conversation_id: id, p_mark_read: markRead })
export const sendChatMessage = (id: string, body: string, replyTo: string | null, key: string) =>
  rpc<{ id: string }>('chat_send', {
    p_conversation_id: id,
    p_body: body,
    p_reply_to: replyTo,
    p_idempotency_key: key,
  })
export const reactToChat = (messageId: string, emoji: string) =>
  rpc<{ on: boolean }>('chat_react', { p_message_id: messageId, p_emoji: emoji })
export const hideChatMessage = (messageId: string) => rpc('chat_hide_message', { p_message_id: messageId })
export const respondChatRequest = (id: string, accept: boolean) =>
  rpc('chat_respond_request', { p_conversation_id: id, p_accept: accept })
export const markChatUnread = (id: string) => rpc('chat_mark_unread', { p_conversation_id: id })
export const blockChatUser = (userId: string) => rpc('chat_block', { p_user_id: userId })

export async function conversationTenant(id: string): Promise<string> {
  const { data, error } = await db().from('chat_conversations').select('tenant_id').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data?.tenant_id) throw new Error('That conversation is not available.')
  return data.tenant_id as string
}

export async function uploadChatFile(conversationId: string, file: File): Promise<{ path: string }> {
  const tenant = await conversationTenant(conversationId)
  const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(0, 80)
  const path = `${tenant}/${conversationId}/${crypto.randomUUID()}-${safe}`
  const { error } = await db().storage.from('chat-attachments').upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return { path }
}

export async function registerChatFile(
  conversationId: string,
  messageId: string,
  path: string,
  file: File,
) {
  return rpc('chat_register_attachment', {
    p_conversation_id: conversationId,
    p_message_id: messageId,
    p_storage_path: path,
    p_file_name: file.name,
    p_mime_type: file.type || null,
    p_file_size: file.size,
  })
}

export async function chatFileUrl(attachmentId: string): Promise<string> {
  const meta = await rpc<{ bucket: string; path: string }>('chat_attachment_path', { p_attachment_id: attachmentId })
  const { data, error } = await db().storage.from(meta.bucket).createSignedUrl(meta.path, 120)
  if (error || !data?.signedUrl) throw new Error(error?.message || 'That file could not be opened.')
  return data.signedUrl
}

export function subscribeChat(conversationId: string | null, onChange: () => void) {
  const client = supabase
  if (!client) return () => undefined
  const channel = client
    .channel(conversationId ? `chat:${conversationId}` : 'chat:home')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reactions' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_participants' }, onChange)
    .subscribe()
  return () => {
    void client.removeChannel(channel)
  }
}
