import { describe, expect, it } from 'vitest'
import { canAccess } from '@/lib/access'
import { QE246927_REQUEST, QE246927_RESULT } from '@/data/qe/qe246927Reference'
import { isImageFile } from '../attachments'
import { fileProblem, formatQuoteMoney, isValidQuote, QUOTE_VALID_DAYS } from '../rules'
import { communityPrivacyProblem, redactForAva } from '../privacy'
import { formAnswersFor, COVER_FORM } from '../prefill'
import { buildProfileQuotePack, packContainsPersonalInfo } from '../avaQuotePack'
import type { QuoteGroup } from '../types'

const group = (receivedAt: string): QuoteGroup => ({
  id: 'g1', cover: 'vehicle', description: 'Car', receivedAt, offers: [],
})

describe('customer profile rules', () => {
  it('hides quotes after 30 days', () => {
    const now = new Date('2026-12-30T10:00:00Z')
    expect(QUOTE_VALID_DAYS).toBe(30)
    expect(isValidQuote(group('2026-12-10T10:00:00Z'), now)).toBe(true)
    expect(isValidQuote(group('2026-11-01T10:00:00Z'), now)).toBe(false)
  })

  it('accepts only PDF JPG PNG up to 10 MB', () => {
    expect(fileProblem(new File(['x'], 'policy.pdf', { type: 'application/pdf' }))).toBeNull()
    expect(fileProblem(new File(['x'], 'notes.txt', { type: 'text/plain' }))).toMatch(/PDF/)
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'scan.jpg', { type: 'image/jpeg' })
    expect(fileProblem(big)).toMatch(/10 MB/)
  })

  it('treats photo attachments as images', () => {
    expect(isImageFile('persian-carpet.png', 'image/png')).toBe(true)
    expect(isImageFile('scan.JPG')).toBe(true)
    expect(isImageFile('policy.pdf', 'application/pdf')).toBe(false)
  })

  it('maps profile answers onto live quote forms without skipping consent fields', () => {
    const mapped = formAnswersFor('vehicle', {
      vehicleYear: '2021', vehicleMake: 'Toyota', vehicleModel: 'Corolla', vehicleVariant: 'Cross',
      yearsInsured: '5 years', claimFree: '3 years no claim',
    }, { fullName: 'Lebo Mokoena', loginEmail: 'lebo@example.com' })
    expect(mapped.VehicleYear).toBe('2021')
    expect(mapped.Make).toBe('Toyota')
    expect(mapped.ClaimHistory).toBe('5 years')
    expect(mapped.NCBHistory).toBe('3 years no claim')
    expect(mapped.Permission).toBeUndefined()
    expect(COVER_FORM.contents.path).toContain('home-contents-insurance')
  })

  it('blocks personal details in community posts', () => {
    expect(communityPrivacyProblem('Hail season tips for drivers.')).toBeNull()
    expect(communityPrivacyProblem('Request a quote today for mobile cover.')).toBeNull()
    expect(communityPrivacyProblem('Check your policy cover before you travel.')).toBeNull()
    expect(communityPrivacyProblem('Claim process reminders for hail season.')).toBeNull()
    expect(communityPrivacyProblem('Call 0821234567 about this claim.')).toMatch(/phone/)
    expect(communityPrivacyProblem('Member ID 8001015009087')).toMatch(/ID/)
    expect(communityPrivacyProblem('Policy number ABC12345')).toMatch(/policy, claim and quote/)
    expect(communityPrivacyProblem('Quote QE246927 is ready.')).toMatch(/policy, claim and quote/)
  })

  it('redacts personal numbers before Ava uses saved chat as reference', () => {
    expect(redactForAva('Call 0821234567 about ID 8001015009087')).toMatch(/phone removed/)
    expect(redactForAva('Call 082 123 4567 today')).toMatch(/phone removed/)
    expect(redactForAva('Write to thabo@mail.bcovered.co.za')).toContain('thabo@mail.bcovered.co.za')
    expect(redactForAva('Personal mail aisha@example.com')).toMatch(/email removed/)
  })

  it('builds a labelled demo pack and hides personal details', () => {
    const pack = buildProfileQuotePack({
      request: QE246927_REQUEST,
      result: QE246927_RESULT,
      vehicleSummary: '2013 Kia Picanto 1.0 LX auto · Comprehensive · Private use · Retail value basis.',
      mode: 'qe_reference',
      requestID: 246927,
      sourceLabel: 'QE246927 reference pack',
    })
    expect(pack.demo).toBe(true)
    expect(pack.demoLabel).toMatch(/Labelled demo/)
    expect(pack.quotes.filter((q) => q.quoted).map((q) => q.insurerName)).toEqual([
      'Budget', 'Dial Direct', 'First for Women', 'Virseker',
    ])
    expect(pack.quotes.find((q) => q.insurerName === 'Budget')?.monthlyPremium).toBe(531.42)
    expect(packContainsPersonalInfo(pack, QE246927_REQUEST)).toBe(false)
    expect(JSON.stringify(pack)).not.toMatch(/9107160028084|aisha.reference@example.com|0810000000/)
    expect(formatQuoteMoney(531.42)).toBe('R531.42')
  })

  it('keeps desk and profile records on website admin only', () => {
    expect(canAccess('system_owner', 'website_admin')).toBe(true)
    expect(canAccess('developer', 'website_admin')).toBe(true)
    expect(canAccess('operator', 'website_admin')).toBe(false)
    expect(canAccess(null, 'website_admin')).toBe(false)
  })
})
