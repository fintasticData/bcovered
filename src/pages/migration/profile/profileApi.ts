import { supabase } from '@/lib/supabase/client'
import { updatePassword } from '@/lib/supabase/accounts'
import { searchVehicles } from '../lib/websiteApi'
import { fetchMyHousehold } from '@/pets/api'
import type {
  Answers,
  CommunityKind,
  CommunityPost,
  CoverId,
  CoverSteps,
  DocumentCover,
  NotificationSettings,
  PolicyDocument,
  PolicyMode,
  ProfileActions,
  ProfileData,
  VehicleCatalogue,
} from './types'
import { COVER_FORM, formAnswersFor, storePrefill } from './prefill'
import { falApi } from '@/lib/fal/api'
import { communityPrivacyProblem } from './privacy'

function db() {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

const emptySteps = (): CoverSteps => ({ details: false, documents: false, quote: false, picked: false, closed: false })

function asProfile(raw: Record<string, unknown>): ProfileData & { allInOneVisible: boolean; broker: boolean } {
  return {
    customer: (raw.customer ?? { firstName: 'there', fullName: '', loginEmail: '' }) as ProfileData['customer'],
    messages: (raw.messages ?? []) as ProfileData['messages'],
    answers: (raw.answers ?? {}) as Answers,
    quotes: (raw.quotes ?? []) as ProfileData['quotes'],
    pending: (raw.pending ?? []) as ProfileData['pending'],
    documents: (raw.documents ?? []) as ProfileData['documents'],
    notifications: {
      emailQuotesReady: true,
      whatsappQuotesReady: false,
      renewalReminder: false,
      mailAlerts: true,
      ...((raw.notifications ?? {}) as Partial<NotificationSettings>),
    },
    closedCovers: (raw.closedCovers ?? []) as CoverId[],
    petSteps: (raw.petSteps ?? emptySteps()) as CoverSteps,
    trackerSteps: (raw.trackerSteps ?? emptySteps()) as CoverSteps,
    latestCommunity: typeof raw.latestCommunity === 'string' ? raw.latestCommunity : undefined,
    allInOneVisible: raw.allInOneVisible !== false,
    broker: Boolean(raw.broker),
  }
}

async function enrichPets(data: ProfileData): Promise<ProfileData> {
  if (!supabase) return data
  try {
    const household = await fetchMyHousehold(supabase)
    const pets = household?.pets ?? []
    if (!pets.length) return data
    const quotes = pets.flatMap((p) => p.quotes ?? [])
    const docs = pets.flatMap((p) => p.documents ?? [])
    const quoted = quotes.some((q) => ['offers_ready', 'accepted', 'closed'].includes(q.status) || Boolean(q.comparison))
    const picked = quotes.some((q) => q.status === 'accepted' || Boolean(q.comparison?.selected_rule_id))
    const closed = pets.some((p) => p.policy && ['in_force', 'active', 'bound'].includes(p.policy.status))
    return {
      ...data,
      petSteps: {
        details: true,
        documents: docs.length > 0,
        quote: quoted || picked || closed,
        picked: picked || closed,
        closed,
      },
    }
  } catch {
    return data
  }
}

export async function loadProfile(): Promise<ProfileData & { allInOneVisible: boolean; broker: boolean }> {
  const raw = await rpc<Record<string, unknown>>('customer_profile_get')
  const data = asProfile(raw)
  try {
    const posts = await loadCommunityFeed()
    if (posts[0]?.title) data.latestCommunity = posts[0].title
  } catch {
    // Community is optional on the front tile if the feed is not ready yet.
  }
  try {
    data.notifications.mailAlerts = await rpc<boolean>('profile_mail_alerts')
  } catch {
    data.notifications.mailAlerts = data.notifications.mailAlerts !== false
  }
  return { ...(await enrichPets(data)), allInOneVisible: data.allInOneVisible, broker: data.broker }
}

export async function loadCommunityFeed(): Promise<CommunityPost[]> {
  const rows = await rpc<CommunityPost[]>('community_feed')
  return Array.isArray(rows) ? rows : []
}

export async function publishCommunityPost(input: {
  kind: CommunityKind
  title: string
  body: string
  publishNews: boolean
  articleBody?: string
}) {
  const problem = communityPrivacyProblem(`${input.title}\n${input.body}\n${input.articleBody ?? ''}`)
  if (problem) throw new Error(problem)
  return rpc<{ id: string; newsPath?: string }>('community_publish', {
    p_kind: input.kind,
    p_title: input.title,
    p_body: input.body,
    p_publish_news: input.publishNews,
    p_article_body: input.articleBody ?? null,
  })
}

export async function draftCommunityPost(brief: string, kind: CommunityKind) {
  const result = await falApi.chat({
    json: true,
    max_tokens: 1200,
    temperature: 0.4,
    messages: [
      {
        role: 'system',
        content: 'You write BCovered community posts for South African customers. Use calm, practical English. Never include names, ID numbers, phone numbers, personal emails, policy numbers, claim details or individual premiums. Return JSON with keys title, post, articleBody.',
      },
      {
        role: 'user',
        content: `Write a ${kind} post about: ${brief.trim()}`,
      },
    ],
  })
  const raw = result.content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const parsed = JSON.parse(raw) as { title?: string; post?: string; articleBody?: string }
  const title = (parsed.title ?? '').trim()
  const post = (parsed.post ?? '').trim()
  const articleBody = (parsed.articleBody ?? post).trim()
  if (!title || !post) throw new Error('The draft was incomplete. Try again or write the post yourself.')
  const problem = communityPrivacyProblem(`${title}\n${post}\n${articleBody}`)
  if (problem) throw new Error(problem)
  return { title, post, articleBody }
}

export const vehicleCatalogue: VehicleCatalogue = {
  makes: (year) => searchVehicles('make', { year }, ''),
  models: (year, make) => searchVehicles('model', { year, make }, ''),
  variants: (year, make, model) => searchVehicles('variant', { year, make, model }, ''),
}

export function profileActions(opts: {
  email: string
  navigate: (to: string) => void
  signOut: () => Promise<void> | void
  customer: { fullName: string; loginEmail: string }
}): ProfileActions {
  return {
    async markMessageRead(id) {
      const { error } = await db().rpc('mailbox_mark_read', { p_message_id: id })
      if (error) throw new Error(error.message)
    },
    async saveAnswers(answers) {
      await rpc('customer_profile_save_answers', { p_answers: answers })
    },
    async saveMailAlerts(on) {
      await rpc('profile_save_mail_alerts', { p_on: on })
    },
    async startQuote(covers, mode: PolicyMode, answers) {
      const ordered = (['vehicle', 'contents', 'building'] as CoverId[]).filter((c) => covers.includes(c))
      if (!ordered.length) throw new Error('Choose what to cover first.')
      await rpc('customer_profile_save_answers', { p_answers: answers })
      const first = ordered[0]
      storePrefill(
        { form: COVER_FORM[first].form, answers: formAnswersFor(first, answers, opts.customer) },
        mode === 'all-in-one' || ordered.length > 1 ? ordered.slice(1) : [],
        { answers, customer: opts.customer },
      )
      opts.navigate(COVER_FORM[first].path)
    },
    async pickQuote(groupId, offerId) {
      await rpc('customer_profile_pick_quote', { p_request_id: groupId, p_offer_id: offerId })
    },
    async uploadDocuments(files) {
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
        }))
      }
      return added
    },
    async setDocumentCover(id, cover: DocumentCover | '') {
      const { error } = await db().rpc('customer_profile_set_document_cover', { p_document_id: id, p_cover: cover })
      if (error) throw new Error(error.message)
    },
    async removeDocument(id) {
      const { error } = await db().rpc('customer_profile_remove_document', { p_document_id: id })
      if (error) throw new Error(error.message)
    },
    async changePassword(current, next) {
      if (next.length < 8) throw new Error('Use at least 8 characters.')
      const { error } = await db().auth.signInWithPassword({ email: opts.email, password: current })
      if (error) throw new Error('Your current password is incorrect.')
      await updatePassword(next)
    },
    async saveNotifications(settings) {
      await rpc('customer_profile_save_notifications', {
        p_email: settings.emailQuotesReady,
        p_whatsapp: false,
        p_renewal: false,
      })
    },
    async signOut() {
      await opts.signOut()
    },
  }
}

export async function ensureDeskMailbox() {
  return rpc<{ id: string; address: string; label: string }>('ensure_desk_mailbox')
}

export async function openDeskMessage(id: string) {
  return rpc<Record<string, unknown>>('desk_open_message', { p_message_id: id })
}

export async function sendDeskMail(to: string[], subject: string, body: string, category = 'general', thread?: string | null) {
  return rpc<{ delivered: number }>('desk_send', {
    p_to: to,
    p_subject: subject,
    p_body: body,
    p_category: category,
    p_thread: thread ?? null,
  })
}

export async function listDeskMessages(mailboxId: string) {
  const { data, error } = await db()
    .from('message_refs')
    .select('id, folder, from_address, from_name, to_addresses, subject, snippet, body, category, thread_id, received_at, read_at, meta')
    .eq('mailbox_id', mailboxId)
    .order('received_at', { ascending: false })
    .limit(300)
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function loadProfileOps() {
  return rpc<Record<string, unknown>>('profile_ops_get')
}

export async function saveProfileOpsSettings(days: number, allInOne: boolean, retention: number) {
  return rpc('profile_ops_save_settings', { p_days: days, p_all_in_one: allInOne, p_retention: retention })
}

export async function confirmCover(customerId: string, cover: CoverId, notes?: string) {
  return rpc('profile_ops_confirm_cover', { p_customer_id: customerId, p_cover: cover, p_notes: notes ?? null })
}

export async function linkSubmission(id: string) {
  return rpc('profile_ops_link_submission', { p_submission_id: id })
}
