import { supabase } from '@/lib/supabase/client'
import { falApi } from '@/lib/fal/api'
import { loadCommunityFeed } from './profileApi'
import { redactForAva } from './privacy'
import type { ProfileAvaMessage } from './types'

function db() {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export async function loadProfileAvaChat(): Promise<ProfileAvaMessage[]> {
  const raw = await rpc<{ messages?: ProfileAvaMessage[] }>('profile_ava_load')
  return Array.isArray(raw?.messages) ? raw.messages : []
}

export async function saveProfileAvaMessage(role: 'user' | 'ava', body: string, contextNote?: string) {
  return rpc<{ id: string }>('profile_ava_save', {
    p_role: role,
    p_body: body,
    p_context_note: contextNote ?? null,
  })
}

export async function loadUnreadMail(): Promise<{ unread: number; mailAlerts: boolean }> {
  try {
    const raw = await rpc<{ unread?: number; mailAlerts?: boolean }>('profile_unread_mail')
    return { unread: Number(raw?.unread ?? 0), mailAlerts: raw?.mailAlerts !== false }
  } catch {
    return { unread: 0, mailAlerts: true }
  }
}

export async function buildAvaMailboxContext(input: {
  unreadSubjects: string[]
  recentChat: ProfileAvaMessage[]
}): Promise<{ note: string; prompt: string }> {
  let communityTitles: string[] = []
  try {
    communityTitles = (await loadCommunityFeed()).slice(0, 5).map((p) => redactForAva(p.title))
  } catch {
    communityTitles = []
  }
  const unread = input.unreadSubjects.slice(0, 5).map((s) => redactForAva(s))
  const history = input.recentChat.slice(-8).map((m) => `${m.role === 'ava' ? 'Ava' : 'Member'}: ${redactForAva(m.body)}`)
  const parts = [
    unread.length ? `${unread.length} unread subject${unread.length === 1 ? '' : 's'}` : '',
    communityTitles.length ? `${communityTitles.length} community title${communityTitles.length === 1 ? '' : 's'}` : '',
    history.length ? `${history.length} earlier chat message${history.length === 1 ? '' : 's'}` : '',
  ].filter(Boolean)
  const note = parts.length
    ? `Used ${parts.join(', ')}. Personal numbers were removed before Ava read this.`
    : 'Used this chat only. Personal numbers were removed before Ava read this.'
  const prompt = [
    unread.length ? `Unread mail subjects:\n- ${unread.join('\n- ')}` : 'No unread mail subjects.',
    communityTitles.length ? `Community titles:\n- ${communityTitles.join('\n- ')}` : 'No community titles.',
    history.length ? `Earlier chat:\n${history.join('\n')}` : 'No earlier chat.',
  ].join('\n\n')
  return { note, prompt }
}

export async function askProfileAva(question: string, contextPrompt: string): Promise<string> {
  const result = await falApi.chat({
    max_tokens: 700,
    temperature: 0.3,
    messages: [
      {
        role: 'system',
        content: [
          'You are Ava, the signed-in BCovered helper beside the member mailbox.',
          'Be calm, respectful and brief. Use only the provided context.',
          'Help with unread mail, community posts, quotes, and how to use Inbox, Sent, Community and Compose.',
          'Never invent policy facts, premiums or claim outcomes.',
          'Never ask for or repeat ID numbers, phone numbers, or personal email addresses.',
          'Do not quote private mail bodies. Subjects and community titles are enough.',
          'If they want to write to someone, tell them to use Compose and pick a member from the list.',
          'Write plain sentences. Do not use markdown.',
        ].join(' '),
      },
      {
        role: 'user',
        content: `${contextPrompt}\n\nMember question:\n${redactForAva(question)}`,
      },
    ],
  })
  const reply = result.content.trim()
  if (!reply) throw new Error('Ava could not answer just now. Please try again.')
  return reply
}
