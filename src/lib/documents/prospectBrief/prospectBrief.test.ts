import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { buildProspectBriefPdf } from './buildProspectBriefPdf'
import { buildUsageGuidePdf } from './buildUsageGuidePdf'
import { prospectBriefEmailDraft } from './emailProspectBrief'
import { buildProspectBriefPresentation, prospectBriefFileName } from './mapProspectBrief'

const logoFixture = new Uint8Array(readFileSync(resolve(process.cwd(), 'public/branding/bcovered-logo.png')))

const enrichedProspect = {
  id: 'aa43d7d1-1111-2222-3333-444455556666',
  business_name: 'Fastway Couriers',
  industry: 'Logistics & transport',
  area: 'Gauteng',
  website: 'https://www.fastway.co.za',
  email: 'ops@example.co.za',
  phone: '011 000 0000',
  address: 'Johannesburg',
  business_function: 'Courier and last-mile delivery',
  research: {
    broker_brief: {
      company_overview: 'Regional courier operator serving Gauteng businesses with parcel and pallet work.',
      what_they_do: 'Last-mile courier and freight collection',
      fleet_or_assets: 'Light commercial vehicles and a small depot fleet',
      locations: 'Gauteng depots',
      size_signals: 'Regional SME with multiple drivers',
      insurance_outlook: 'Commercial motor, goods in transit and public liability are the first covers to discuss.',
      recommended_covers: ['Commercial motor', 'Goods in transit', 'Public liability'],
      market_summary: 'Gauteng courier market is competitive, with national brands and local specialists.',
      competitors: [{ name: 'The Courier Guy', note: 'National parcel network' }],
      broker_talking_points: ['Confirm vehicle count and driver profile', 'Ask about goods in transit limits'],
      citations: ['https://www.fastway.co.za'],
      confidence: 0.72,
    },
  },
}

describe('prospect brief pack', () => {
  it('maps Deep enrich research into a client briefing', () => {
    const view = buildProspectBriefPresentation({ prospect: enrichedProspect, brokerageName: 'B Covered' })
    expect(view.businessName).toBe('Fastway Couriers')
    expect(view.hasEnrichment).toBe(true)
    expect(view.recommendedCovers).toContain('Commercial motor')
    expect(view.discussionPoints.length).toBeGreaterThan(0)
    expect(prospectBriefFileName(view)).toMatch(/^BCovered-Brief-Fastway-Couriers-BC-/)
  })

  it('builds a downloadable client PDF from research', async () => {
    const view = buildProspectBriefPresentation({ prospect: enrichedProspect })
    const bytes = await buildProspectBriefPdf({ view, logoBytes: logoFixture })
    expect(bytes.byteLength).toBeGreaterThan(1500)
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(1)
    const draft = prospectBriefEmailDraft(view, prospectBriefFileName(view))
    expect(draft.subject).toContain('Fastway Couriers')
    expect(draft.to).toBe('ops@example.co.za')
  })

  it('builds the broker usage guide PDF', async () => {
    const bytes = await buildUsageGuidePdf({ logoBytes: logoFixture })
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(1)
  })
})
