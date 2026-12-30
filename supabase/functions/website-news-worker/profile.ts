/** At-a-glance article profile, shared by the news worker and the website. */

export const CATEGORIES = ['Car', 'Home', 'Claims', 'Premiums', 'Weather', 'Technology', 'Industry', 'Guides'] as const
export const HIGHLIGHT_ICONS = ['car', 'home', 'money', 'shield', 'weather', 'tech', 'document', 'alert', 'people', 'check'] as const

export type Category = (typeof CATEGORIES)[number]
export type HighlightIcon = (typeof HIGHLIGHT_ICONS)[number]
/** News images in the media bucket that suit each category. */
export const CATEGORY_IMAGES: Record<Category, number[]> = {
  Car: [3, 4, 7],
  Home: [1, 10],
  Claims: [7, 4, 9],
  Premiums: [8, 10],
  Weather: [5, 1],
  Technology: [11, 6, 12],
  Industry: [10, 11, 9],
  Guides: [2, 6, 9],
}

export type ProfileFact = { value: string; label: string }
export type ProfileHighlight = { icon: HighlightIcon; title: string; text: string; section: number }
export type ProfileSection = { start: number; title: string; summary: string }
export type ArticleProfile = {
  category: Category
  big_picture: string
  read_minutes: number
  facts: ProfileFact[]
  highlights: ProfileHighlight[]
  audience: string[]
  checklist: string[]
  sections: ProfileSection[]
  blocks: number
}

export type Block = { kind: 'heading' | 'para' | 'list'; text: string; items: string[] }

/** Splits article text into headings, paragraphs and bullet lists. */
export function blocksOf(body: string): Block[] {
  const out: Block[] = []
  let cur: Block | null = null
  const flush = () => {
    if (cur) out.push({ ...cur, text: cur.kind === 'para' ? cur.items.join(' ') : cur.items.map((i) => `- ${i}`).join('\n') })
    cur = null
  }
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) flush()
    else if (/^#{1,4}\s/.test(line)) {
      flush()
      out.push({ kind: 'heading', text: line.replace(/^#+\s+/, ''), items: [] })
    } else {
      const bullet = /^[-*•]\s/.test(line) || /^\d+[.)]\s/.test(line)
      const kind = bullet ? 'list' : 'para'
      if (cur && (cur as Block).kind !== kind) flush()
      cur ??= { kind, text: '', items: [] }
      cur.items.push(bullet ? line.replace(/^([-*•]|\d+[.)])\s+/, '') : line)
    }
  }
  flush()
  return out
}

export const plain = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
export const readMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 220))

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const list = (v: unknown, n: number, max: number) => arr(v).map((x) => str(x, max)).filter(Boolean).slice(0, n)
const int = (v: unknown) => (Number.isInteger(Number(v)) ? Number(v) : -1)

function firstSentence(s: string) {
  const t = plain(s).replace(/\s+/g, ' ').trim()
  const m = /^(.{30,180}?[.!?])\s/.exec(`${t} `)
  return m ? m[1] : t.length > 170 ? `${t.slice(0, 167).replace(/\s\S*$/, '')}…` : t
}

/** Groups blocks into sections when no usable profile exists. */
export function fallbackSections(blocks: Block[]): ProfileSection[] {
  if (!blocks.length) return []
  const target = Math.min(7, Math.max(1, Math.ceil(blocks.reduce((n, b) => n + b.text.length, 0) / 1400)))
  const size = blocks.reduce((n, b) => n + b.text.length, 0) / target
  const starts = [0]
  let run = 0
  blocks.forEach((b, i) => {
    if (i && run >= size && b.kind !== 'list' && blocks[i - 1].kind !== 'heading' && starts.length < target) {
      starts.push(i)
      run = 0
    }
    run += b.text.length
  })
  return starts.map((start, k) => {
    const part = blocks.slice(start, starts[k + 1] ?? blocks.length)
    const head = part.find((b) => b.kind === 'heading')
    const para = part.find((b) => b.kind === 'para')
    return { start, title: head ? plain(head.text) : k ? `Part ${k + 1}` : 'Overview', summary: para ? firstSentence(para.text) : '' }
  })
}

export function guessCategory(text: string): Category {
  const t = text.toLowerCase()
  if (/\b(car|driv|vehicle|motor)/.test(t)) return 'Car'
  if (/weather|climate|flood|el ni|storm/.test(t)) return 'Weather'
  if (/\b(home|house|building|property|contents)/.test(t)) return 'Home'
  if (/claim/.test(t)) return 'Claims'
  if (/premium|cost|price/.test(t)) return 'Premiums'
  if (/\bai\b|artificial|technolog|digital|data/.test(t)) return 'Technology'
  return 'Industry'
}

/** Cleans a stored or generated profile against the article it describes. */
export function normaliseProfile(raw: unknown, article: { title: string; excerpt: string; body: string }): ArticleProfile {
  const r = obj(raw)
  const blocks = blocksOf(article.body)
  let sections = arr(r.sections)
    .map(obj)
    .map((s) => ({ start: int(s.start), title: str(s.title, 90), summary: str(s.summary, 220) }))
    .filter((s) => s.title && s.start >= 0 && s.start < blocks.length)
    .sort((a, b) => a.start - b.start)
    .filter((s, i, all) => !i || s.start !== all[i - 1].start)
    .slice(0, 10)
  const stale = r.blocks !== undefined && int(r.blocks) !== blocks.length
  if (!sections.length || stale) sections = fallbackSections(blocks)
  else sections[0] = { ...sections[0], start: 0 }

  const category = CATEGORIES.find((c) => c.toLowerCase() === str(r.category, 30).toLowerCase()) ?? guessCategory(`${article.title} ${article.excerpt}`)
  return {
    category,
    big_picture: str(r.big_picture, 280) || article.excerpt,
    read_minutes: readMinutes(article.body),
    facts: arr(r.facts).map(obj).map((f) => ({ value: str(f.value, 18), label: str(f.label, 90) })).filter((f) => f.value && f.label).slice(0, 4),
    highlights: arr(r.highlights)
      .map(obj)
      .map((h) => ({
        icon: HIGHLIGHT_ICONS.find((i) => i === h.icon) ?? 'document',
        title: str(h.title, 70),
        text: str(h.text, 200),
        section: stale ? -1 : Math.min(Math.max(int(h.section), -1), sections.length - 1),
      }))
      .filter((h) => h.title && h.text)
      .slice(0, 5),
    audience: list(r.audience, 5, 40),
    checklist: list(r.checklist, 5, 160),
    sections,
    blocks: blocks.length,
  }
}

export const hasProfile = (raw: unknown) => arr(obj(raw).highlights).length > 0

const numbers = (s: string) => (s.replace(/(\d)[ ,](?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)))

/** Figures in the profile that do not appear in the article. */
export function unsupportedFigures(p: ArticleProfile, article: { title: string; excerpt: string; body: string }) {
  const known = new Set(numbers(`${article.title} ${article.excerpt} ${article.body}`))
  const text = [p.big_picture, ...p.facts.flatMap((f) => [f.value, f.label]), ...p.highlights.flatMap((h) => [h.title, h.text]), ...p.checklist, ...p.sections.flatMap((s) => [s.title, s.summary])].join(' ')
  return [...new Set(numbers(text).filter((n) => !known.has(n)))]
}

export const profileText = (p: ArticleProfile) =>
  [p.big_picture, ...p.facts.map((f) => `${f.value} ${f.label}`), ...p.highlights.map((h) => `${h.title}. ${h.text}`), ...p.audience, ...p.checklist, ...p.sections.map((s) => `${s.title}. ${s.summary}`)].join('\n')
