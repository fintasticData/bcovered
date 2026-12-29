/** Generates, checks and stores a photo for one news article. */
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import { chat, FAL_KEY, MODELS } from '../ava-leads-worker/fal.ts'
import { parseJsonObject } from '../ava-leads-worker/schema.ts'
import { chooseLook, composePrompt, DIRECTOR_SYSTEM, directorInput, fallbackBrief, IMAGE_COST_USD, IMAGE_MODEL, IMAGE_QUALITY, IMAGE_SIZE, normaliseBrief, pickShot, REVIEW_IMAGE_SYSTEM, type ImageBrief, type ImageSubject, type RecentImage } from './imageRules.ts'
import { normaliseProfile } from './profile.ts'

export const IMAGE_STRATEGY = 'website_news_image'
export const IMAGE_DAILY_CAP = 20
const TAG = 'website-news-image'
const QUEUE = `https://queue.fal.run/${IMAGE_MODEL}`
const LIMIT_MS = 135_000

export type ImageMeta = { url: string; shot: string; look: string; concept: string; prompt: string; model: string; quality: string; directed: boolean; cost_usd: number; created_at: string }

const headers = () => ({ Authorization: `Key ${FAL_KEY}`, 'Content-Type': 'application/json', 'X-Fal-Tags': TAG })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function fal(url: string, body?: unknown) {
  const res = await fetch(url, { method: body ? 'POST' : 'GET', headers: headers(), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30_000) })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`fal ${res.status}: ${JSON.stringify(json?.detail ?? json?.error ?? '').slice(0, 200)}`)
  return json
}

async function render(prompt: string, deadline: number) {
  const queued = await fal(QUEUE, { prompt, image_size: IMAGE_SIZE, quality: IMAGE_QUALITY, num_images: 1, output_format: 'webp', output_compression: 80 })
  const base = `${QUEUE}/requests/${queued.request_id}`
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

async function review(url: string, a: ImageSubject) {
  const r = await fal('https://fal.run/openrouter/router/openai/v1/chat/completions', {
    model: MODELS.reader,
    max_tokens: 2000,
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: REVIEW_IMAGE_SYSTEM },
      { role: 'user', content: [{ type: 'text', text: `Article topic: ${a.title}. ${a.excerpt}` }, { type: 'image_url', image_url: { url } }] },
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
  if (bytes.length > 400_000) {
    const temp = `${path}.tmp`
    if (!(await bucket.upload(temp, bytes, { contentType: type })).error) {
      const small = bucket.getPublicUrl(temp, { transform: { width: 1280, quality: 78 } }).data.publicUrl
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

export type ImageInput = { article_id?: string; title?: string; excerpt?: string; body?: string; note?: string; apply?: boolean; profile?: unknown; previous?: RecentImage }

export async function makeImage(db: SupabaseClient, tenant: string, input: ImageInput, remaining: number) {
  const started = Date.now()
  const deadline = started + LIMIT_MS
  let spent = 0
  const id = typeof input.article_id === 'string' && /^[0-9a-f-]{36}$/i.test(input.article_id) ? input.article_id : null
  const { data: row } = id ? await db.from('news_articles').select('id, title, excerpt, body, profile, image_url, image_meta').eq('id', id).maybeSingle() : { data: null }
  if (input.apply && !row) return { status: 'failed', message: 'That article was not found.' }

  const text = input.apply || typeof input.title !== 'string'
    ? { title: row?.title ?? '', excerpt: row?.excerpt ?? '', body: row?.body ?? '' }
    : { title: input.title.slice(0, 200), excerpt: String(input.excerpt ?? '').slice(0, 400), body: String(input.body ?? '').slice(0, 60000) }
  if (text.title.trim().length < 3) return { status: 'failed', message: 'Add a title before generating a photo.' }
  const profile = normaliseProfile(input.profile ?? row?.profile ?? {}, text)
  const subject: ImageSubject = { ...text, category: profile.category, profile }
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 300) : ''

  const { data: run } = await db.from('research_runs').insert({ tenant_id: tenant, data_category: 'live', strategy_key: IMAGE_STRATEGY, status: 'running', summary: `Photo: ${text.title}`.slice(0, 500) }).select('id').single()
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
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt && (deadline - Date.now() < 60_000 || remaining - spent < IMAGE_COST_USD)) break
      const shot = pickShot(recent)
      let brief: ImageBrief | null = null
      try {
        const r = await chat({ model: MODELS.reader, system: DIRECTOR_SYSTEM, user: directorInput(subject, shot, recent, note), maxTokens: 4000, json: true, tag: TAG })
        spent += r.cost_usd || 0.003
        brief = normaliseBrief(parseJsonObject(r.content))
      } catch (e) {
        console.warn('website-news image director', e instanceof Error ? e.message : e)
      }
      const b = brief ?? fallbackBrief(subject, shot, note)
      const look = chooseLook(b, subject.category)
      const prompt = composePrompt(b, shot, look, note)
      const url = await render(prompt, deadline - 15_000)
      spent += IMAGE_COST_USD
      const check = await review(url, subject).catch((e) => ({ ok: false, issues: [e instanceof Error ? e.message : 'The photo check failed.'], cost: 0 }))
      spent += check.cost
      if (!check.ok) {
        issues = check.issues
        console.warn('website-news image rejected', issues.join('; '))
        recent.unshift({ shot: shot.id, look: look.id, concept: b.concept })
        continue
      }
      const stored = await store(db, tenant, id ?? 'draft', url)
      const meta: ImageMeta = { url: stored, shot: shot.id, look: look.id, concept: b.concept, prompt, model: IMAGE_MODEL, quality: IMAGE_QUALITY, directed: Boolean(brief), cost_usd: Math.round(spent * 10000) / 10000, created_at: new Date().toISOString() }
      if (!input.apply) {
        await finish('completed', `Photo drafted: ${text.title}`)
        return { status: 'drafted', image_url: stored, image_meta: meta }
      }
      const q = db.from('news_articles').update({ image_url: stored, image_meta: meta }).eq('id', id!)
      const { data: saved, error } = await (row!.image_url ? q.eq('image_url', row!.image_url) : q.is('image_url', null)).select('id')
      if (error) throw new Error(error.message)
      if (!saved?.length) {
        await finish('skipped', `Photo not applied because the image changed: ${text.title}`)
        return { status: 'skipped', message: 'The article image changed while the photo was being made.' }
      }
      await finish('completed', `Photo saved: ${text.title}`)
      return { status: 'saved', image_url: stored, image_meta: meta }
    }
    throw new Error(`The photo did not pass its check${issues.length ? `: ${issues.join('; ')}` : '.'}`)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await finish('failed', `Photo failed for ${text.title}: ${message}`)
    return { status: 'failed', message }
  }
}
