import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase/client'

export class WebsiteError extends Error {}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Not connected')
  const { data, error } = await supabase.rpc(fn, args)
  if (error) {
    if (error.message === 'validation' && error.details) throw new WebsiteError(error.details)
    throw new Error(error.message)
  }
  return data as T
}

export type Answers = Record<string, string | string[]>

export const submitWebsiteForm = (form: string, answers: Answers, marketing: boolean, key: string) =>
  rpc<{ ok: boolean; reference: string }>('website_submit_form', {
    p_form: form,
    p_answers: answers,
    p_consent: true,
    p_marketing: marketing,
    p_client_key: key,
  })

export const requestPrivacyLookup = (contact: string) => rpc<{ ok: boolean; reference: string }>('website_privacy_request', { p_contact: contact })

const FALLBACK_PRIVACY_EMAIL = (import.meta.env.VITE_BC_PRIVACY_EMAIL as string | undefined)?.trim() || null

export function usePrivacyEmail() {
  const q = useQuery({
    queryKey: ['website', 'settings'],
    queryFn: () => rpc<{ privacy_email: string | null }>('website_public_settings'),
    staleTime: 300_000,
    retry: false,
  })
  return q.data?.privacy_email || FALLBACK_PRIVACY_EMAIL
}

export type NewsCard = { id: string; path: string; title: string; excerpt: string; image_url: string | null; published_at: string | null; profile?: unknown }
export type NewsSource = { title: string; url: string }
export type NewsArticle = NewsCard & { body: string; sources: NewsSource[]; updated_at: string }

const CARD = 'id, path, title, excerpt, image_url, published_at, profile'

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

export function newsDay(iso: string) {
  return new Date(new Date(iso).getTime() + 2 * 3600_000).toISOString().slice(0, 10)
}

export function formatNewsDate(iso: string) {
  const [y, m, d] = newsDay(iso).split('-')
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`
}

export function useNews(page = 0, size = 12) {
  return useQuery({
    queryKey: ['website', 'news', page, size],
    queryFn: async () => {
      if (!supabase) return { items: [] as NewsCard[], total: 0 }
      const { data, error, count } = await supabase
        .from('news_articles')
        .select(CARD, { count: 'exact' })
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .range(page * size, page * size + size - 1)
      if (error) throw new Error(error.message)
      return { items: (data ?? []) as NewsCard[], total: count ?? 0 }
    },
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

export function useArticle(path: string) {
  return useQuery({
    queryKey: ['website', 'article', path],
    queryFn: async () => {
      if (!supabase) return null
      const { data, error } = await supabase
        .from('news_articles')
        .select(`${CARD}, body, sources, updated_at`)
        .eq('status', 'published')
        .eq('path', path)
        .maybeSingle()
      if (error) throw new Error(error.message)
      return data as NewsArticle | null
    },
    staleTime: 60_000,
  })
}

export type VehicleRow = { make: string; model: string; variant: string; year_from: number | null; year_to: number | null }

export async function searchVehicles(column: 'make' | 'model' | 'variant', filters: { make?: string; model?: string; year?: string }, text: string) {
  if (!supabase) return []
  let q = supabase.from('vehicle_catalogue').select('make, model, variant, year_from, year_to').eq('active', true).order(column).limit(1000)
  if (column !== 'make' && filters.make) q = q.ilike('make', escapeLike(filters.make))
  if (column === 'variant' && filters.model) q = q.ilike('model', escapeLike(filters.model))
  if (text) q = q.ilike(column, `%${escapeLike(text)}%`)
  const year = Number(filters.year)
  if (year) q = q.lte('year_from', year).or(`year_to.is.null,year_to.gte.${year}`)
  const { data } = await q
  return [...new Set(((data ?? []) as VehicleRow[]).map((r) => r[column]).filter(Boolean))].sort()
}

export async function suburbsFor(postalCode: string) {
  if (!supabase || !/^\d{4}$/.test(postalCode)) return []
  const { data } = await supabase.from('suburb_catalogue').select('suburb').eq('active', true).eq('postal_code', postalCode).order('suburb').limit(200)
  return [...new Set(((data ?? []) as { suburb: string }[]).map((r) => r.suburb))]
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`)
