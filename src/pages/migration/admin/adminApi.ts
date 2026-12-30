import { supabase } from '@/lib/supabase/client'
import type { FormType } from '../forms/formSpec'
import type { ArticleProfile } from '../lib/articleProfile'
import type { Answers, NewsSource } from '../lib/websiteApi'

export const TENANT = 'a0000000-0000-4000-8000-000000000001'

export function db() {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  return supabase
}

export async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data as T
}

export type Submission = {
  id: string
  enquiry_id: string | null
  reference: string
  form_type: FormType
  first_name: string
  surname: string
  email: string
  phone: string
  answers: Answers
  id_number_last4: string | null
  processing_consent_at: string
  marketing_consent: boolean
  marketing_consent_at: string | null
  consent_version: string
  status: 'new' | 'in_progress' | 'closed'
  notes: string | null
  created_at: string
}

export type PrivacyRequest = {
  id: string
  reference: string
  contact: string
  contact_kind: 'email' | 'phone'
  status: 'new' | 'verifying' | 'completed' | 'rejected'
  notes: string | null
  created_at: string
}

export type Settings = {
  assignee_member_id: string | null
  privacy_email: string | null
  news_enabled: boolean
  news_images_enabled: boolean
  news_topics: string[]
  news_daily_budget_usd: number
}

export type ArticleStatus = 'draft' | 'held' | 'published' | 'unpublished'
export type ImageMeta = { url?: string; shot?: string; look?: string; concept?: string; headline?: string; prompt?: string; model?: string; cost_usd?: number; created_at?: string }
export type Article = {
  id: string
  path: string
  title: string
  excerpt: string
  body: string
  image_url: string | null
  image_meta: ImageMeta
  sources: NewsSource[]
  profile: Partial<ArticleProfile>
  status: ArticleStatus
  origin: 'imported' | 'generated' | 'staff'
  topic: string | null
  checks: { passed?: boolean; sources?: string[]; duplicate?: string[]; wording?: string[] }
  published_at: string | null
  created_at: string
  updated_at: string
}
export type Revision = Pick<Article, 'id' | 'title' | 'excerpt' | 'body' | 'image_url' | 'sources' | 'profile' | 'status' | 'created_at'>
export type NewsRun = { id: string; status: string; summary: string | null; cost_usd: number; evidence_count: number; created_at: string }

const SUBMISSION_COLS = 'id, enquiry_id, reference, form_type, first_name, surname, email, phone, answers, id_number_last4, processing_consent_at, marketing_consent, marketing_consent_at, consent_version, status, notes, created_at'

export const adminApi = {
  submissions: () => must<Submission[]>(db().from('website_submissions').select(SUBMISSION_COLS).order('created_at', { ascending: false }).limit(300)),
  updateSubmission: (id: string, v: Pick<Submission, 'status' | 'notes'>) =>
    must(db().from('website_submissions').update({ ...v, updated_at: new Date().toISOString() }).eq('id', id).select('id').single()),
  revealId: (id: string) => must<string | null>(db().rpc('website_reveal_id_number', { p_submission: id })),

  privacy: () => must<PrivacyRequest[]>(db().from('privacy_requests').select('id, reference, contact, contact_kind, status, notes, created_at').order('created_at', { ascending: false }).limit(300)),
  updatePrivacy: (id: string, v: Pick<PrivacyRequest, 'status' | 'notes'>) =>
    must(db().from('privacy_requests').update({ ...v, updated_at: new Date().toISOString() }).eq('id', id).select('id').single()),

  settings: () => must<Settings>(db().from('website_settings').select('assignee_member_id, privacy_email, news_enabled, news_images_enabled, news_topics, news_daily_budget_usd').eq('tenant_id', TENANT).single()),
  saveSettings: (v: Partial<Settings>) => must(db().from('website_settings').update({ ...v, updated_at: new Date().toISOString() }).eq('tenant_id', TENANT).select('tenant_id').single()),
  assignees: () => must<{ id: string; full_name: string }[]>(db().rpc('website_assignees')),

  articles: () => must<Article[]>(db().from('news_articles').select('*').order('created_at', { ascending: false }).limit(300)),
  revisions: (id: string) => must<Revision[]>(db().from('news_article_revisions').select('id, title, excerpt, body, image_url, sources, profile, status, created_at').eq('article_id', id).order('created_at', { ascending: false }).limit(50)),
  saveArticle: (id: string | null, v: Partial<Article>) =>
    must<Article>(id ? db().from('news_articles').update(v).eq('id', id).select('*').single() : db().from('news_articles').insert(v).select('*').single()),
  runs: () => must<NewsRun[]>(db().rpc('website_news_runs')),

  async draftProfile(a: { title: string; excerpt: string; body: string }) {
    const { data, error } = await db().functions.invoke('website-news-worker', { body: { action: 'profile', ...a } })
    if (error) {
      const ctx = (error as { context?: Response }).context
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null
      throw new Error(body?.message ?? body?.error ?? error.message)
    }
    if (!data?.profile) throw new Error(data?.message ?? 'The profile could not be created.')
    return data.profile as ArticleProfile
  },

  async draftImage(a: { article_id?: string; title: string; excerpt: string; body: string; note: string; profile: Partial<ArticleProfile>; previous?: ImageMeta }) {
    const { data, error } = await db().functions.invoke('website-news-worker', { body: { action: 'image', ...a } })
    if (error) {
      const ctx = (error as { context?: Response }).context
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null
      throw new Error(body?.message ?? body?.error ?? error.message)
    }
    if (!data?.image_url) throw new Error(data?.message ?? 'The image could not be created.')
    return data as { image_url: string; image_meta: ImageMeta }
  },

  async runGenerator() {
    const { data, error } = await db().functions.invoke('website-news-worker', { body: { trigger: 'manual' } })
    if (error) {
      const ctx = (error as { context?: Response }).context
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null
      throw new Error(body?.message ?? body?.error ?? error.message)
    }
    return data as { status: string; message?: string; image_pending?: boolean; article?: { id: string; title: string; status: string } }
  },
}

export const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }) : '—')
