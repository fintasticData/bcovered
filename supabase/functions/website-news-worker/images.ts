/** Generates, checks and stores a thumbnail for one news article or community mailbox post. */
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import { chat, FAL_KEY, MODELS } from '../ava-leads-worker/fal.ts'
import { parseJsonObject } from '../ava-leads-worker/schema.ts'
import { chooseLook, composePrompt, DIRECTOR_SYSTEM, directorInput, fallbackBrief, IMAGE_COST_USD, IMAGE_MODEL, IMAGE_QUALITY, IMAGE_SIZE, normaliseBrief, pickShot, REVIEW_IMAGE_SYSTEM, thumbHeadline, type ImageBrief, type ImageSubject, type ImageSurface, type RecentImage } from './imageRules.ts'
import { guessCategory, normaliseProfile } from './profile.ts'

export const IMAGE_STRATEGY = 'website_news_image'
export const IMAGE_DAILY_CAP = 20
const TAG = 'website-news-image'
const QUEUE = `https://queue.fal.run/${IMAGE_MODEL}`
const LIMIT_MS = 140_000
const extraWordsOnly = (issues: string[]) => issues.length > 0 && issues.every((issue) => /extra|unintended|leftover|other words?/i.test(issue))

export type ImageMeta = { url: string; shot: string; look: string; concept: string; headline?: string; prompt: string; model: string; quality: string; directed: boolean; cost_usd: number; created_at: string }

const headers = () => ({ Authorization: `Key ${FAL_KEY}`, 'Content-Type': 'application/json', 'X-Fal-Tags': TAG })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function fal(url: string, body?: unknown) {
  const res = await fetch(url, { method: body ? 'POST' : 'GET', headers: headers(), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30_000) })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`fal ${res.status}: ${JSON.stringify(json?.detail ?? json?.error ?? '').slice(0, 200)}`)
  return json
}

async function poll(endpoint: string, queued: { request_id?: string }, deadline: number) {
  if (!queued.request_id) throw new Error('fal returned no request id.')
  const base = `${endpoint}/requests/${queued.request_id}`
  while (Date.now() < deadline) {
    await sleep(2500)
    const s = await fal(`${base}/status`).catch(() => null)
    if (s?.status !== 'COMPLETED') continue
    if (s.error) throw new Error(`fal: ${String(s.error).slice(0, 200)}`)
    const out = await fal(base)
    const url = out?.images?.[0]?.url
    if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error('fal returned no photo.')
    return url
  }
  await fetch(`${base}/cancel`, { method: 'PUT', headers: headers() }).catch(() => null)
  throw new Error('The photo took too long to make.')
}

async function submit(endpoint: string, body: Record<string, unknown>, deadline: number) {
  let queued: { request_id?: string }
  try {
    queued = await fal(endpoint, body)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (!/image_size|size/i.test(message) || body.image_size === 'landscape_16_9') throw e
    queued = await fal(endpoint, { ...body, image_size: 'landscape_16_9' })
  }
  return poll(endpoint, queued, deadline)
}

async function render(prompt: string, deadline: number) {
  return submit(QUEUE, { prompt, image_size: IMAGE_SIZE, quality: IMAGE_QUALITY, num_images: 1, output_format: 'webp', output_compression: 80 }, deadline)
}

async function review(url: string, a: ImageSubject, headline: string) {
  const r = await fal('https://fal.run/openrouter/router/openai/v1/chat/completions', {
    model: MODELS.reader,
    max_tokens: 2000,
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: REVIEW_IMAGE_SYSTEM },
      { role: 'user', content: [{ type: 'text', text: `Article topic: ${a.title}. ${a.excerpt}. Required headline, spelled exactly: ${headline}` }, { type: 'image_url', image_url: { url } }] },
    ],
  })
  const v = parseJsonObject(String(r?.choices?.[0]?.message?.content ?? '')) as { ok?: unknown; issues?: unknown } | null
  const cost = Number(r?.usage?.cost) || 0.002
  if (typeof v?.ok !== 'boolean') return { ok: false, issues: ['The photo check did not complete.'], cost }
  return { ok: v.ok, issues: Array.isArray(v.issues) ? v.issues.map(String).slice(0, 5) : [], cost }
}

async function store(db: SupabaseClient, tenant: string, key: string, url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new Error('The photo could not be downloaded.')
  const type = (res.headers.get('content-type') ?? 'image/webp').split(';')[0]
  const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[type]
  if (!ext) throw new Error('fal returned an unsupported file.')
  const path = `${tenant}/website/news/${key}-${Date.now()}.${ext}`
  const bucket = db.storage.from('media-images')
  let bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes.length > 700_000) {
    const temp = `${path}.tmp`
    if (!(await bucket.upload(temp, bytes, { contentType: type })).error) {
      const small = bucket.getPublicUrl(temp, { transform: { width: 1600, quality: 82 } }).data.publicUrl
      const r = await fetch(small, { headers: { Accept: type }, signal: AbortSignal.timeout(15_000) }).catch(() => null)
      if (r?.ok && (r.headers.get('content-type') ?? '').split(';')[0] === type) {
        const lighter = new Uint8Array(await r.arrayBuffer())
        if (lighter.length && lighter.length < bytes.length) bytes = lighter
      }
      await bucket.remove([temp])
    }
  }
  const { error } = await bucket.upload(path, bytes, { contentType: type, cacheControl: '31536000' })
  if (error) throw new Error(error.message)
  return bucket.getPublicUrl(path).data.publicUrl
}

export type ImageInput = { article_id?: string; community_id?: string; title?: string; excerpt?: string; body?: string; note?: string; apply?: boolean; profile?: unknown; previous?: RecentImage }

async function attachCommunityImage(db: SupabaseClient, newsPath: string | null, communityId: string | null, stored: string, meta: ImageMeta) {
  if (communityId) {
    const { data: row } = await db.from('message_refs').select('id, meta').eq('id', communityId).maybeSingle()
    if (row) await db.from('message_refs').update({ meta: { ...(row.meta as Record<string, unknown> ?? {}), imageUrl: stored, imageMeta: meta } }).eq('id', communityId)
  }
  if (!newsPath) return
  const { data: rows } = await db.from('message_refs').select('id, meta').contains('meta', { newsPath })
  for (const row of rows ?? []) {
    await db.from('message_refs').update({ meta: { ...(row.meta as Record<string, unknown> ?? {}), imageUrl: stored, imageMeta: meta } }).eq('id', row.id)
  }
}

export async function makeImage(db: SupabaseClient, tenant: string, input: ImageInput, remaining: number) {
  const started = Date.now()
  const deadline = started + LIMIT_MS
  let spent = 0
  const communityId = typeof input.community_id === 'string' && /^[0-9a-f-]{36}$/i.test(input.community_id) ? input.community_id : null
  const id = typeof input.article_id === 'string' && /^[0-9a-f-]{36}$/i.test(input.article_id) ? input.article_id : null
  const { data: community } = communityId ? await db.from('message_refs').select('id, subject, snippet, body, meta').eq('id', communityId).maybeSingle() : { data: null }
  if (input.apply && communityId && !community) return { status: 'failed', message: 'That community post was not found.' }
  const newsId = id ?? (typeof (community?.meta as { newsId?: string } | null)?.newsId === 'string' ? (community!.meta as { newsId: string }).newsId : null)
  const { data: row } = newsId ? await db.from('news_articles').select('id, path, title, excerpt, body, profile, image_url, image_meta').eq('id', newsId).maybeSingle() : { data: null }
  if (input.apply && id && !row) return { status: 'failed', message: 'That article was not found.' }

  const text = community && !id
    ? { title: String(community.subject ?? '').slice(0, 200), excerpt: String(community.snippet ?? '').slice(0, 400), body: String(community.body ?? community.snippet ?? '').slice(0, 60000) }
    : input.apply || typeof input.title !== 'string'
      ? { title: row?.title ?? '', excerpt: row?.excerpt ?? '', body: row?.body ?? '' }
      : { title: input.title.slice(0, 200), excerpt: String(input.excerpt ?? '').slice(0, 400), body: String(input.body ?? '').slice(0, 60000) }
  if (text.title.trim().length < 3) return { status: 'failed', message: 'Add a title before generating an image.' }
  const surface: ImageSurface = communityId && !id ? 'community' : 'news'
  const profile = row ? normaliseProfile(input.profile ?? row.profile ?? {}, text) : { category: guessCategory(`${text.title} ${text.excerpt}`), highlights: [], audience: [], big_picture: text.excerpt }
  const subject: ImageSubject = { ...text, category: profile.category, profile, surface }
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 300) : ''
  const storeKey = newsId ?? communityId ?? 'draft'
  const existingMeta = row?.image_meta as ImageMeta | undefined
  if (input.apply && communityId && existingMeta?.url) {
    await attachCommunityImage(db, row?.path ?? null, communityId, existingMeta.url, existingMeta)
    return { status: 'saved', image_url: existingMeta.url, image_meta: existingMeta }
  }

  const { data: run } = await db.from('research_runs').insert({ tenant_id: tenant, data_category: 'live', strategy_key: IMAGE_STRATEGY, status: 'running', summary: `Image: ${text.title}`.slice(0, 500) }).select('id').single()
  const finish = async (status: string, summary: string) => {
    if (run) await db.from('research_runs').update({ status, summary: summary.slice(0, 500), cost_zar: Math.round(spent * 18 * 10000) / 10000 }).eq('id', run.id)
  }

  try {
    const { data: rows } = await db.from('news_articles').select('image_meta').neq('image_meta', '{}').order('updated_at', { ascending: false }).limit(40)
    const recent = ((rows ?? []) as { image_meta: Partial<ImageMeta> }[]).map((r) => r.image_meta)
      .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
      .map((m): RecentImage => ({ shot: m.shot, look: m.look, concept: m.concept }))
    if (input.previous?.shot) recent.unshift({ shot: String(input.previous.shot), look: String(input.previous.look ?? ''), concept: String(input.previous.concept ?? '').slice(0, 260) })

    let issues: string[] = []
    let keep: { url: string; shot: string; look: string; concept: string; headline: string; prompt: string; directed: boolean } | null = null
    const publish = async (url: string, shot: string, look: string, concept: string, headline: string, prompt: string, directed: boolean) => {
      const stored = await store(db, tenant, storeKey, url)
      const meta: ImageMeta = { url: stored, shot, look, concept, headline, prompt, model: IMAGE_MODEL, quality: IMAGE_QUALITY, directed, cost_usd: Math.round(spent * 10000) / 10000, created_at: new Date().toISOString() }
      if (!input.apply) {
        await finish('completed', `Image drafted: ${text.title}`)
        return { status: 'drafted', image_url: stored, image_meta: meta }
      }
      if (row) {
        const q = db.from('news_articles').update({ image_url: stored, image_meta: meta }).eq('id', row.id)
        const { data: saved, error } = await (row.image_url ? q.eq('image_url', row.image_url) : q.is('image_url', null)).select('id')
        if (error) throw new Error(error.message)
        if (!saved?.length && !communityId) {
          await finish('skipped', `Image not applied because the image changed: ${text.title}`)
          return { status: 'skipped', message: 'The article image changed while the image was being made.' }
        }
      }
      await attachCommunityImage(db, row?.path ?? ((community?.meta as { newsPath?: string } | null)?.newsPath ?? null), communityId, stored, meta)
      await finish('completed', `Image saved: ${text.title}`)
      return { status: 'saved', image_url: stored, image_meta: meta }
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt && (deadline - Date.now() < 60_000 || remaining - spent < IMAGE_COST_USD)) break
      const shot = pickShot(recent)
      let brief: ImageBrief | null = null
      try {
        const r = await chat({ model: MODELS.reader, system: DIRECTOR_SYSTEM, user: directorInput(subject, shot, recent, note), maxTokens: 4000, json: true, tag: TAG })
        spent += r.cost_usd || 0.003
        brief = normaliseBrief(parseJsonObject(r.content), text.title)
      } catch (e) {
        console.warn('website-news image director', e instanceof Error ? e.message : e)
      }
      const b = brief ?? fallbackBrief(subject, shot, note)
      const look = chooseLook(b, subject.category)
      const headline = thumbHeadline(text.title, b.headline)
      const retryNote = attempt && issues.length
        ? `${note ? `${note}. ` : ''}Previous attempt was rejected: ${issues.join('; ')}. Render only "${headline}" and no leftover title words.`
        : note
      const prompt = composePrompt({ ...b, headline }, shot, look, retryNote, surface, text.title)
      let url = await render(prompt, deadline - 15_000)
      spent += IMAGE_COST_USD
      keep = { url, shot: shot.id, look: look.id, concept: b.concept, headline, prompt, directed: Boolean(brief) }
      const check = await review(url, subject, headline).catch((e) => ({ ok: false, issues: [e instanceof Error ? e.message : 'The image check failed.'], cost: 0 }))
      spent += check.cost
      if (!check.ok) {
        issues = check.issues
        console.warn('website-news image rejected', issues.join('; '))
        recent.unshift({ shot: shot.id, look: look.id, concept: b.concept })
        continue
      }
      return await publish(url, shot.id, look.id, b.concept, headline, prompt, Boolean(brief))
    }
    if (keep && extraWordsOnly(issues)) {
      console.warn('website-news image kept with extra words', issues.join('; '))
      return await publish(keep.url, keep.shot, keep.look, keep.concept, keep.headline, keep.prompt, keep.directed)
    }
    throw new Error(`The image did not pass its check${issues.length ? `: ${issues.join('; ')}` : '.'}`)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await finish('failed', `Image failed for ${text.title}: ${message}`)
    return { status: 'failed', message }
  }
}
