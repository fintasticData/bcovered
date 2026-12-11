import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { QE246927_REQUEST, QE246927_RESULT, QE246927_VEHICLE_LINE } from '@/data/qe/qe246927Reference'
import { buildQeQuoteComparisonPdf } from './pdf'
import {
  buildQuotePresentation,
  classifyOffer,
  formatQuoteRand,
} from './qeQuoteMapping'
import type { QeInsurerQuote } from '@/lib/qe/types'

/** Inflate content streams and decode pdf-lib hex string literals (`<...> Tj`). */
function pdfPlainText(bytes: Uint8Array): string {
  const buf = Buffer.from(bytes)
  const parts: string[] = []
  const marker = Buffer.from('stream')
  const endMarker = Buffer.from('endstream')
  let pos = 0
  while (pos < buf.length) {
    const start = buf.indexOf(marker, pos)
    if (start < 0) break
    let dataStart = start + marker.length
    if (buf[dataStart] === 0x0d) dataStart += 1
    if (buf[dataStart] === 0x0a) dataStart += 1
    const end = buf.indexOf(endMarker, dataStart)
    if (end < 0) break
    let dataEnd = end
    if (buf[dataEnd - 1] === 0x0a) dataEnd -= 1
    if (buf[dataEnd - 1] === 0x0d) dataEnd -= 1
    try {
      const content = inflateSync(buf.subarray(dataStart, dataEnd)).toString('latin1')
      parts.push(content)
      for (const hex of content.matchAll(/<([0-9A-Fa-f]+)>/g)) {
        parts.push(Buffer.from(hex[1], 'hex').toString('latin1'))
      }
    } catch {
      /* image or non-flate stream */
    }
    pos = end + endMarker.length
  }
  return parts.join('\n')
}

describe('QE246927 presentation DoD', () => {
  const view = buildQuotePresentation({
    request: QE246927_REQUEST,
    result: QE246927_RESULT,
    quoteDate: '2026-12-09T21:24:00',
    vehicleSummaryOverride: QE246927_VEHICLE_LINE,
  })

  it('renders four priced offers in ascending premium order and one unquoted', () => {
    expect(view.priced.map((p) => [p.displayName, p.monthlyPremium, p.basicExcess])).toEqual([
      ['Budget', 531.42, 6600],
      ['Dial Direct', 554.45, 6350],
      ['First for Women', 573.81, 6350],
      ['Virseker', 591.48, 6350],
    ])
    expect(view.unquoted).toHaveLength(1)
    expect(view.unquoted[0].displayName).toMatch(/Auto & General/i)
    expect(view.unquoted[0].reason).toMatch(/active policy with the same brand/i)
    expect(view.priced.every((p) => p.selectable)).toBe(true)
    expect(view.unquoted[0].selectable).toBe(false)
  })

  it('keeps Budget at R531.42 with Sasria R2.62 and fees R0.00', () => {
    const budget = view.priced[0]
    expect(budget.monthlyPremium).toBe(531.42)
    expect(budget.sasria).toBe(2.62)
    expect(budget.fees).toBe(0)
    expect(formatQuoteRand(budget.monthlyPremium)).toBe('R531.42')
  })

  it('reconciles Dial Direct vs Budget to R23.03 and R250.00', () => {
    expect(view.comparisonHint).toBe(
      'Dial Direct costs R23.03 more per month than Budget and lists a vehicle excess R250.00 lower.',
    )
    expect(view.lowestPremiumLabel).toMatch(/Budget/)
  })

  it('never shows R0.00 for Auto & General on the comparison sheet', () => {
    const names = [...view.priced.map((p) => p.displayName), ...view.unquoted.map((u) => u.displayName)]
    expect(names.filter((n) => /Auto & General/i.test(n))).toHaveLength(1)
    expect(view.unquoted[0].kind).toBe('unquoted')
  })

  it('builds a multi-page decision-first PDF without inventing FSP', async () => {
    const bytes = await buildQeQuoteComparisonPdf({
      request: QE246927_REQUEST,
      result: QE246927_RESULT,
      generatedAt: new Date('2026-12-09T21:24:00'),
      vehicleSummaryOverride: QE246927_VEHICLE_LINE,
      sampleLabel: 'Demo · Sample quotes',
    })
    expect(bytes.byteLength).toBeGreaterThan(2000)
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2)
  })

  it('customer PDF omits broker configuration warnings and keeps QE246927 reference', async () => {
    const bytes = await buildQeQuoteComparisonPdf({
      request: QE246927_REQUEST,
      result: QE246927_RESULT,
      generatedAt: new Date('2026-12-09T21:24:00'),
      vehicleSummaryOverride: QE246927_VEHICLE_LINE,
      letterhead: { fspNumber: '', telephone: '', email: '' },
    })
    const text = pdfPlainText(bytes)
    expect(text).not.toMatch(/Broker configuration incomplete/i)
    expect(text).not.toMatch(/FSP number is not configured/i)
    expect(text).toContain('QE246927')
    expect(view.reference).toBe('QE246927')
    expect(view.brokerMissing.length).toBeGreaterThan(0)
  })
})

describe('offer classification edge cases', () => {
  const base = QE246927_RESULT.quotes![1]

  it('treats Appendix B.3 quoted-item + zero total as broker review', () => {
    const conflict = structuredClone(base) as QeInsurerQuote
    conflict.hasQuote = true
    conflict.totalPremium = 0
    conflict.items[0].status = 'Quoted'
    conflict.items[0].premium = 0
    conflict.items[0].excess = [{ name: 'Basic', description: 'Basic excess', value: 0 }]
    const view = classifyOffer(conflict)
    expect(view.kind).toBe('unquoted')
    if (view.kind === 'unquoted') expect(view.outcome).toBe('review')
  })

  it('preserves a legitimate zero excess on a priced offer', () => {
    const zeroExcess = structuredClone(base) as QeInsurerQuote
    zeroExcess.items[0].excess = [{ name: 'Basic', description: 'Basic excess', value: 0 }]
    const view = classifyOffer(zeroExcess)
    expect(view.kind).toBe('quoted')
    if (view.kind === 'quoted') expect(view.basicExcess).toBe(0)
  })

  it('marks missing excess as Not supplied path (null)', () => {
    const missing = structuredClone(base) as QeInsurerQuote
    missing.items[0].excess = []
    const view = classifyOffer(missing)
    expect(view.kind).toBe('quoted')
    if (view.kind === 'quoted') expect(view.basicExcess).toBeNull()
  })

  it('excludes expired offers from selectable priced list', () => {
    const expired = structuredClone(QE246927_RESULT) as typeof QE246927_RESULT
    const mutable = structuredClone(expired.quotes!) as QeInsurerQuote[]
    mutable[1].hasExpired = true
    const result = { ...expired, quotes: mutable }
    const view = buildQuotePresentation({ request: QE246927_REQUEST, result })
    expect(view.priced.find((p) => p.displayName === 'Budget')).toBeUndefined()
  })
})

describe('formatQuoteRand', () => {
  it('keeps currency with amount', () => {
    expect(formatQuoteRand(531.42)).toBe('R531.42')
    expect(formatQuoteRand(6600)).toBe('R6 600.00')
    expect(formatQuoteRand(null)).toBe('Not supplied')
  })
})
