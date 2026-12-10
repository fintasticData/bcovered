import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { SAMPLE_MOTOR_REQUEST } from '@/data/qe/sampleMotorRequest'
import { getSampleQuotes } from '@/lib/qe/sampleQuotes'
import { vehicleItem } from '@/lib/qe/sampleQuotes'
import { buildPolicySchedulePdf, buildQeQuoteComparisonPdf, mergePolicyPack } from './pdf'
import { buildComparisonRows, formatQuoteRand, sasriaFromItem } from './qeQuoteMapping'
import type { PolicyDetail } from '@/copilot/policyClaimsApi'

const logoFixture = new Uint8Array(readFileSync(resolve(process.cwd(), 'public/branding/bcovered-logo.png')))

const basePolicy: PolicyDetail = {
  policy_id: '00000000-0000-0000-0000-000000000001',
  person_id: '00000000-0000-0000-0000-000000000002',
  client_number: 'CL-S1',
  customer_name: 'Test Customer',
  insurer_name: 'Karoo Mutual',
  policy_number: 'PRO-MV-220145',
  reference: 'PL-S1',
  status: 'active',
  inception_date: '2025-01-01',
  premium_amount: 850,
  premium_frequency: 'monthly',
  cover_type: 'motor',
  current_version: {
    id: '00000000-0000-0000-0000-000000000003',
    version_no: 1,
    effective_at: '2025-01-01T00:00:00Z',
    terms: { premium: 850, excess: 5000, sum_insured: 280000, schedule: 'Comprehensive motor' },
  },
  items: [
    {
      id: 'i1',
      item_type: 'building',
      status: 'covered',
      display_label: 'Branch A building',
      details: { risk_address: 'Branch A — Cape Town' },
      item_terms: { excess: 2500, section: 'Buildings' },
    },
    {
      id: 'i2',
      item_type: 'building',
      status: 'covered',
      display_label: 'Branch B building',
      details: { risk_address: 'Branch B — Johannesburg' },
      item_terms: { excess: 2500, section: 'Buildings' },
    },
    {
      id: 'i3',
      item_type: 'equipment',
      status: 'covered',
      display_label: 'Portable laptop kit',
      details: { mobility_type: 'portable' },
      item_terms: { excess: 1000, scope: 'portable' },
    },
  ],
  versions: [
    {
      id: '00000000-0000-0000-0000-000000000003',
      version_no: 1,
      effective_at: '2025-01-01T00:00:00Z',
      superseded_at: null,
      terms: { premium: 850, excess: 5000, sum_insured: 280000, schedule: 'Comprehensive motor' },
    },
  ],
  open_requests: [],
  related_claims: [],
}

describe('policy schedule PDF', () => {
  it('builds a non-empty schedule PDF for a multi-site policy', async () => {
    const bytes = await buildPolicySchedulePdf({ policy: basePolicy, draft: true, brokerName: 'Demo Broker' })
    expect(bytes.byteLength).toBeGreaterThan(500)
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1)
  })

  it('embeds brokerage logo in the schedule header', async () => {
    const without = await buildPolicySchedulePdf({ policy: basePolicy, draft: false })
    const withLogo = await buildPolicySchedulePdf({ policy: basePolicy, draft: false, logoBytes: logoFixture })
    expect(withLogo.byteLength).toBeGreaterThan(without.byteLength)
  })

  it('issued schedule is smaller or equal than draft (no DRAFT watermark overhead alone)', async () => {
    const draft = await buildPolicySchedulePdf({ policy: basePolicy, draft: true })
    const issued = await buildPolicySchedulePdf({ policy: basePolicy, draft: false })
    expect(issued.byteLength).toBeGreaterThan(500)
    expect(draft.byteLength).toBeGreaterThan(issued.byteLength - 50)
  })

  it('groups commercial sites from version item_terms when live details are empty', async () => {
    const policy: PolicyDetail = {
      ...basePolicy,
      items: [],
      versions: [
        {
          id: '00000000-0000-0000-0000-000000000003',
          version_no: 1,
          effective_at: '2025-01-01T00:00:00Z',
          superseded_at: null,
          terms: basePolicy.current_version!.terms,
          items: [
            {
              id: 'v1',
              display_label: 'Shop floor stock',
              item_type: 'contents',
              item_terms: { risk_address: 'Site North — Durban', section: 'Contents', excess: 1500 },
            },
            {
              id: 'v2',
              display_label: '2022 Toyota Hilux',
              item_type: 'vehicle',
              item_terms: {
                make: 'Toyota',
                model: 'Hilux',
                year: 2022,
                registration: 'CA 123-456',
                use: 'business',
                excess: 5000,
              },
            },
          ],
        },
      ],
    }
    const bytes = await buildPolicySchedulePdf({ policy, versionId: policy.versions[0].id, draft: false })
    expect(bytes.byteLength).toBeGreaterThan(500)
  })

  it('marks pack incomplete when wording is missing', async () => {
    const schedule = await buildPolicySchedulePdf({ policy: basePolicy, draft: false })
    const merged = await mergePolicyPack(schedule, null)
    expect(merged.complete).toBe(false)
    expect(merged.pdf.byteLength).toBe(schedule.byteLength)
  })
})

describe('QE quote comparison PDF', () => {
  const NOW = new Date(2026, 11, 10, 14, 24, 0)

  it('formats money with currency beside the amount', () => {
    expect(formatQuoteRand(531.42)).toBe('R531.42')
    expect(formatQuoteRand(6600)).toBe('R6 600.00')
    expect(formatQuoteRand(null)).toBe('Not supplied')
  })

  it('maps Sasria from item breakdown and builds comparison rows', () => {
    const result = getSampleQuotes(SAMPLE_MOTOR_REQUEST, NOW)
    const quoted = result.quotes!.find((q) => q.hasQuote)!
    expect(sasriaFromItem(vehicleItem(quoted))).toBe(2.62)
    const rows = buildComparisonRows(SAMPLE_MOTOR_REQUEST, result)
    expect(rows.filter((r) => r.quoted).length).toBe(3)
    expect(rows.filter((r) => r.quoted).every((r) => r.sasria === 2.62)).toBe(true)
  })

  it('builds a decision-first quote pack PDF', async () => {
    const result = getSampleQuotes(SAMPLE_MOTOR_REQUEST, NOW)
    const bytes = await buildQeQuoteComparisonPdf({
      request: SAMPLE_MOTOR_REQUEST,
      result,
      generatedAt: NOW,
      sampleLabel: 'Demo · Sample quotes',
      logoBytes: logoFixture,
    })
    expect(bytes.byteLength).toBeGreaterThan(1500)
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2)
  })
})
