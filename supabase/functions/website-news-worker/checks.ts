/** Checks a generated article must pass before it publishes automatically. */

export type Source = { title: string; url: string }
export type Draft = { title: string; excerpt: string; body: string; sources: Source[] }
export type Existing = { title: string; excerpt: string; sources: Source[] | null }
export type CheckResult = { passed: boolean; sources: string[]; duplicate: string[]; wording: string[] }

const STOP = new Set('the a an and or of to in on for with your you is are how what why this that south africa african insurance from about into their its as at by be can will'.split(' '))

export const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean)
const keywords = (s: string) => new Set(words(s).filter((w) => w.length > 2 && !STOP.has(w)))

export function similarity(a: string, b: string) {
  const x = keywords(a), y = keywords(b)
  if (!x.size || !y.size) return 0
  let both = 0
  for (const w of x) if (y.has(w)) both++
  return both / Math.min(x.size, y.size)
}

export const normUrl = (u: string) => u.trim().replace(/[#?].*$/, '').replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/i, '').toLowerCase()

/** Groups mirror domains of one publisher, such as example.co.za and example.africa. */
export function publisherOf(u: string) {
  const parts = normUrl(u).split('/')[0].split('.')
  if (parts.length > 2 && /^(co|org|gov|net|com|ac)$/.test(parts[parts.length - 2])) return parts[parts.length - 3]
  return parts.length > 1 ? parts[parts.length - 2] : parts[0]
}

export function duplicateOf(candidate: { title: string; summary?: string; urls: string[] }, existing: Existing[]) {
  const urls = new Set(candidate.urls.map(normUrl))
  for (const e of existing) {
    if ((e.sources ?? []).some((s) => urls.has(normUrl(s.url)))) return e.title
    if (similarity(candidate.title, e.title) >= 0.6) return e.title
    if (candidate.summary && similarity(`${candidate.title} ${candidate.summary}`, `${e.title} ${e.excerpt}`) >= 0.6) return e.title
  }
  return null
}

const BANNED: [RegExp, string][] = [
  [/\b(independent|premier|top[- ]rated|award[- ]winning|leading|best|number one|no\.? ?1)\b[^.]{0,40}\b(b-?covered)\b|\bb-?covered\b[^.]{0,40}\b(independent|premier|top[- ]rated|award[- ]winning|leading|best|number one)\b/i, 'Makes a claim about BCovered’s standing.'],
  [/\bFSP\s*(no\.?|number|#)?\s*\d{3,}/i, 'Mentions an FSP number.'],
  [/\bguarantee[sd]?\b[^.]{0,30}\b(savings?|cheaper|lowest|payout|approval)\b|\b(always|never) (pay out|reject)/i, 'Promises an outcome.'],
  [/\bwe (recommend|advise)\b|\byou should (buy|purchase|switch to|cancel)\b/i, 'Reads like personal financial advice.'],
  [/\bas an ai\b|\[(insert|placeholder|source)[^\]]*\]|\bTODO\b|\blorem ipsum\b/i, 'Contains placeholder or model text.'],
  [/<\/?[a-z][^>]*>/i, 'Contains HTML.'],
  [/https?:\/\//i, 'Contains a link in the body.'],
]

const AMERICAN = /\b(color|colors|favor|favorite|behavior|center|centers|organize|organized|organization|organizations|recognize|recognized|analyze|analyzed|program|programs|defense|labor|neighbor|neighbors|neighborhood|realize|realized|prioritize|minimize|maximize|authorize|authorized|finalize|summarize|apologize|traveled|traveling|canceled)\b/i

/** Share of 8-word runs in the article that also appear in a source page. */
export function copiedShare(body: string, sources: string[]) {
  const w = words(body)
  if (w.length < 8) return 0
  const seen = new Set<string>()
  for (const s of sources) {
    const sw = words(s)
    for (let i = 0; i + 8 <= sw.length; i++) seen.add(sw.slice(i, i + 8).join(' '))
  }
  let hits = 0
  for (let i = 0; i + 8 <= w.length; i++) if (seen.has(w.slice(i, i + 8).join(' '))) hits++
  return hits / (w.length - 7)
}

export function wordingIssues(text: string) {
  const out = BANNED.filter(([re]) => re.test(text)).map(([, msg]) => msg)
  const us = AMERICAN.exec(text)
  if (us) out.push(`Uses American spelling (“${us[0]}”).`)
  return out
}

export function runChecks(d: Draft, verified: { url: string; text: string }[], existing: Existing[]): CheckResult {
  const sources: string[] = []
  const ok = new Set(verified.map((v) => normUrl(v.url)))
  if (d.sources.length < 2) sources.push('Fewer than two sources.')
  if (d.sources.some((s) => !ok.has(normUrl(s.url)))) sources.push('A source page could not be verified.')
  if (new Set(d.sources.map((s) => publisherOf(s.url))).size < 2) sources.push('Sources come from only one website.')

  const duplicate: string[] = []
  const dup = duplicateOf({ title: d.title, summary: d.excerpt, urls: d.sources.map((s) => s.url) }, existing)
  if (dup) duplicate.push(`Too close to “${dup}”.`)

  const all = `${d.title}\n${d.excerpt}\n${d.body}`
  const wording = wordingIssues(all)
  const count = words(d.body).length
  if (count < 300) wording.push(`Too short (${count} words).`)
  if (count > 1400) wording.push(`Too long (${count} words).`)
  if (d.title.length < 15 || d.title.length > 120) wording.push('Title length is out of range.')
  if (d.excerpt.length < 40 || d.excerpt.length > 300) wording.push('Summary length is out of range.')
  if (!/south africa|\bsa\b|rand|johannesburg|cape town|durban|gauteng|kwazulu|western cape|fsca|pretoria/i.test(all)) wording.push('Does not mention South Africa.')
  if (copiedShare(d.body, verified.map((v) => v.text)) > 0.03) wording.push('Repeats too much wording from a source.')

  return { passed: !sources.length && !duplicate.length && !wording.length, sources, duplicate, wording }
}

/** Reads the writer's labelled plain-text reply. A reply without the closing marker was cut off. */
export function parseWritten(content: string) {
  const text = content.replace(/\r\n/g, '\n').replace(/^```[a-z]*\n?|\n?```\s*$/gi, '').trim()
  const m = /^TITLE:\s*(.+)\n+\s*EXCERPT:\s*([\s\S]+?)\n+\s*SOURCES:\s*([^\n]*)\n+\s*BODY:\s*\n([\s\S]+?)\n+\s*END_OF_ARTICLE\s*$/i.exec(text)
  if (!m) return null
  const clean = (s: string) => s.trim().replace(/^\*\*(.*)\*\*$/, '$1').trim()
  return {
    title: clean(m[1]),
    excerpt: clean(m[2].replace(/\s+/g, ' ')),
    body: m[4].trim(),
    used_sources: (m[3].match(/\d+/g) ?? []).map(Number).slice(0, 10),
  }
}

export function slugify(title: string) {
  return title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '') || 'article'
}
