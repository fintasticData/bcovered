import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { canAccess } from '@/lib/access'
import { chooseLook, composePrompt, directorInput, fallbackBrief, leftoverTitleWords, normaliseBrief, pickShot, SHOTS, thumbHeadline } from '../../../../supabase/functions/website-news-worker/imageRules'
import { articleCoverUrl, articleHref, articleMeta, headTags, NOT_FOUND_META, pageMeta, PAGES } from '../content/seo'
import { articleSharePayload, articleShareUrl, emailShareHref, shareMessage, whatsappShareHref } from '../lib/shareArticle'
import { blocksOf, normaliseProfile, unsupportedFigures } from '../lib/articleProfile'
import { FORMS, formFields, serverSpec } from './formSpec'
import { isoYears, problem, validSaid } from './validate'

const field = (name: string) => formFields(FORMS.car).find((f) => f.name === name)!

describe('website forms', () => {
  it('matches the server validation rules', () => {
    const sql = readFileSync('supabase/migrations/20261229_0150_website_intake.sql', 'utf8')
    const server = JSON.parse(sql.split('$spec$')[1])
    for (const spec of Object.values(FORMS)) expect(server[spec.type]).toEqual(serverSpec(spec))
  })

  it('checks ID numbers, contact details and dates', () => {
    expect(validSaid('8001015009087')).toBe(true)
    expect(validSaid('8001015009088')).toBe(false)
    expect(problem(field('Email'), { Email: 'nope' })).toMatch(/email/)
    expect(problem(field('Phone'), { Phone: '082 555 0123' })).toBe('')
    expect(problem(field('PostalCode'), { PostalCode: '12' })).toMatch(/4-digit/)
    expect(problem(field('LicenseExpiry'), { LicenseExpiry: isoYears(-1) })).toMatch(/valid/)
    expect(problem(field('LicenseDate'), { LicenseDate: isoYears(-2), ClaimHistory: '5 years' })).toMatch(/5 years/)
    expect(problem(field('Gender'), {})).toMatch(/Choose an option/)
  })
})

describe('article profiles', () => {
  const a = { title: 'Premiums rise', excerpt: 'Premiums are up.', body: `Intro about 4.5% inflation.\n\n## Why\n\n${'Costs keep rising for households. '.repeat(60)}\n\n- one\n- two` }
  it('falls back to sections and flags unknown figures', () => {
    const p = normaliseProfile({}, a)
    expect(p.sections[0].start).toBe(0)
    expect(p.blocks).toBe(blocksOf(a.body).length)
    expect(blocksOf('Steps:\n\n1. Clear gutters\n2. Park under cover').some((b) => b.kind === 'list' && b.items[0] === 'Clear gutters')).toBe(true)
    const q = normaliseProfile({ facts: [{ value: '4.5%', label: 'inflation' }, { value: '9%', label: 'other' }] }, a)
    expect(unsupportedFigures(q, a)).toEqual(['9'])
  })
})

describe('news photos', () => {
  const a = { title: 'Storms hit homes', excerpt: 'Hail damaged roofs.', body: 'Text', category: 'Weather' as const }
  it('rotates shots and builds a headline thumbnail prompt', () => {
    const recent = SHOTS.slice(0, 6).map((s) => ({ shot: s.id, concept: 'old idea' }))
    for (const r of [0, 0.5, 0.99]) expect(recent.map((x) => x.shot)).not.toContain(pickShot(recent, r).id)
    expect(normaliseBrief({ concept: 'x' })).toBeNull()
    expect(thumbHeadline('Hail Season Reminder: Practical Steps')).toBe('HAIL SEASON REMINDER PRACTICAL')
    expect(leftoverTitleWords('Hail Season Reminder: Practical Steps to Protect Your Vehicle and Home', 'HAIL SEASON REMINDER PRACTICAL')).toEqual(expect.arrayContaining(['PROTECT', 'VEHICLE', 'HOME']))
    const shot = SHOTS[0]
    const b = fallbackBrief(a, shot)
    const prompt = composePrompt(b, shot, chooseLook(b, a.category), '', 'news', 'Hail Season Reminder: Practical Steps to Protect Your Vehicle and Home')
    expect(prompt).toContain('STORMS HIT HOMES')
    expect(prompt).toContain('spell exactly as given')
    expect(prompt).toContain('Do not complete the article title')
    expect(prompt).toContain('PROTECT')
    expect(prompt).toContain('VEHICLE')
    expect(prompt).toContain('HOME')
    expect(prompt).toContain('#8BD8BD')
    expect(prompt).toContain('bright and colourful')
    expect(chooseLook({ ...b, look: 'overcast' }, 'Guides').id).toBe('sunlit')
    expect(directorInput(a, shot, recent, 'a roof')).toContain('EDITOR NOTE')
  })
})

describe('website metadata and access', () => {
  it('describes every public page', () => {
    expect(new Set(PAGES.map((p) => p.path)).size).toBe(PAGES.length)
    expect(headTags(NOT_FOUND_META)[0].attrs.content).toBe('noindex')
    expect(articleHref('/result/Articles/#A')).toBe('/result/Articles/%23A')
    expect(articleShareUrl('/news/hail-season')).toBe('https://bcovered.vercel.app/news/hail-season')
    expect(articleShareUrl('/result/Articles/#A')).toBe('https://bcovered.vercel.app/result/Articles/%23A')
    const share = articleSharePayload({ title: 'Hail season', excerpt: 'Protect your car.', path: '/news/hail-season', imageUrl: 'https://example.com/hail.webp' })
    expect(share.url).toBe('https://bcovered.vercel.app/news/hail-season')
    expect(share.imageUrl).toBe('https://bcovered.vercel.app/api/share-cover?path=%2Fnews%2Fhail-season')
    expect(shareMessage(share)).toContain('https://bcovered.vercel.app/news/hail-season')
    expect(whatsappShareHref(share)).toContain('wa.me')
    expect(emailShareHref(share)).toContain('mailto:')
    const meta = articleMeta({ path: '/news/hail-season', title: 'Hail season', excerpt: 'Protect your car.', image_url: 'https://example.com/hail.webp', published_at: '2026-12-30T00:00:00Z' })
    expect(meta.image).toBe(articleCoverUrl('/news/hail-season'))
    expect(headTags(meta).some((t) => t.attrs.property === 'og:url' && t.attrs.content === 'https://bcovered.vercel.app/news/hail-season')).toBe(true)
    expect(headTags(meta).some((t) => t.attrs.property === 'og:image' && t.attrs.content === meta.image)).toBe(true)
    expect(pageMeta('/account/quotes')?.title).toBe('Profile | BCovered')
    expect(pageMeta('/account/mail')?.noindex).toBe(true)
    expect(pageMeta('/account/community')?.title).toBe('Profile | BCovered')
  })

  it('limits website admin to the owner and developers', () => {
    expect(canAccess('system_owner', 'website_admin')).toBe(true)
    expect(canAccess('developer', 'website_admin')).toBe(true)
    expect(canAccess('operator', 'website_admin')).toBe(false)
  })
})
