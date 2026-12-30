import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { canAccess } from '@/lib/access'
import { chooseLook, composePrompt, directorInput, fallbackBrief, normaliseBrief, pickShot, SHOTS } from '../../../../supabase/functions/website-news-worker/imageRules'
import { articleHref, headTags, NOT_FOUND_META, pageMeta, PAGES } from '../content/seo'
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
    const q = normaliseProfile({ facts: [{ value: '4.5%', label: 'inflation' }, { value: '9%', label: 'other' }] }, a)
    expect(unsupportedFigures(q, a)).toEqual(['9'])
  })
})

describe('news photos', () => {
  const a = { title: 'Storms hit homes', excerpt: 'Hail damaged roofs.', body: 'Text', category: 'Weather' as const }
  it('rotates shots and builds a text-free prompt', () => {
    const recent = SHOTS.slice(0, 6).map((s) => ({ shot: s.id, concept: 'old idea' }))
    for (const r of [0, 0.5, 0.99]) expect(recent.map((x) => x.shot)).not.toContain(pickShot(recent, r).id)
    expect(normaliseBrief({ concept: 'x' })).toBeNull()
    const shot = SHOTS[0]
    const b = fallbackBrief(a, shot)
    const prompt = composePrompt(b, shot, chooseLook(b, a.category))
    expect(prompt).toContain('No text, letters, numbers, logos or watermarks')
    expect(prompt).toContain('#8BD8BD')
    expect(directorInput(a, shot, recent, 'a roof')).toContain('EDITOR NOTE')
  })
})

describe('website metadata and access', () => {
  it('describes every public page', () => {
    expect(new Set(PAGES.map((p) => p.path)).size).toBe(PAGES.length)
    expect(headTags(NOT_FOUND_META)[0].attrs.content).toBe('noindex')
    expect(articleHref('/result/Articles/#A')).toBe('/result/Articles/%23A')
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
