import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { canAccess } from '@/lib/access'
import { articleHref, headTags, NOT_FOUND_META, PAGES } from '../content/seo'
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

describe('website metadata and access', () => {
  it('describes every public page', () => {
    expect(new Set(PAGES.map((p) => p.path)).size).toBe(PAGES.length)
    expect(headTags(NOT_FOUND_META)[0].attrs.content).toBe('noindex')
    expect(articleHref('/result/Articles/#A')).toBe('/result/Articles/%23A')
  })

  it('limits website admin to the owner and developers', () => {
    expect(canAccess('system_owner', 'website_admin')).toBe(true)
    expect(canAccess('developer', 'website_admin')).toBe(true)
    expect(canAccess('operator', 'website_admin')).toBe(false)
  })
})
