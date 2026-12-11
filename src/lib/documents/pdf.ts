import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import type { ClaimDetail, ClaimRow, PolicyDetail } from '@/copilot/policyClaimsApi'
import type { QeMotorRequest, QeResult } from '@/lib/qe/types'
import {
  DEFAULT_QE_QUOTE_LETTERHEAD,
  QUOTE_PACK_DISCLAIMERS,
  STATUTORY_NOTICE_PARAGRAPHS,
  buildQuotePresentation,
  formatQuoteRand,
  type QeQuoteLetterhead,
} from './qeQuoteMapping'
import { formatNotRecorded, zarOrNotRecorded } from './types'

const A4 = { width: 595.28, height: 841.89 }
const A4_LANDSCAPE = { width: 841.89, height: 595.28 }
const MARGIN = 48
const LOGO_H = 40
/** Cello Blue #243665 — matches brand.config (pdf-lib has no Arial; Helvetica is a documented deviation). */
const NAVY = rgb(36 / 255, 54 / 255, 101 / 255)
const MUTED = rgb(107 / 255, 114 / 255, 128 / 255)
const LINE = rgb(226 / 255, 229 / 255, 233 / 255)
const ACCENT = rgb(139 / 255, 216 / 255, 189 / 255)

type DrawCtx = {
  doc: PDFDocument
  page: PDFPage
  font: PDFFont
  fontBold: PDFFont
  y: number
  landscape?: boolean
  logo?: PDFImage | null
}

function pageSize(landscape?: boolean) {
  return landscape ? A4_LANDSCAPE : A4
}

function newPage(ctx: DrawCtx): DrawCtx {
  const size = pageSize(ctx.landscape)
  const page = ctx.doc.addPage([size.width, size.height])
  return { ...ctx, page, y: size.height - MARGIN }
}

function ensureSpace(ctx: DrawCtx, need: number): DrawCtx {
  if (ctx.y - need < MARGIN + 24) return newPage(ctx)
  return ctx
}

async function embedLogoImage(doc: PDFDocument, bytes?: Uint8Array | null): Promise<PDFImage | null> {
  if (!bytes?.byteLength) return null
  try {
    return await doc.embedPng(bytes)
  } catch {
    try {
      return await doc.embedJpg(bytes)
    } catch {
      return null
    }
  }
}

function drawHeader(ctx: DrawCtx, title: string, subtitle?: string): DrawCtx {
  let c = ctx
  const pageW = pageSize(c.landscape).width
  let titleMaxX = pageW - MARGIN

  if (c.logo) {
    const scale = LOGO_H / c.logo.height
    const logoW = c.logo.width * scale
    const logoX = pageW - MARGIN - logoW
    const logoY = c.y - LOGO_H + 10
    c.page.drawImage(c.logo, { x: logoX, y: logoY, width: logoW, height: LOGO_H })
    titleMaxX = logoX - 12
  }

  // Keep title clear of the logo on the right
  let titleText = title
  while (c.fontBold.widthOfTextAtSize(titleText, 16) > titleMaxX - MARGIN && titleText.length > 8) {
    titleText = `${titleText.slice(0, -2)}…`
  }
  c.page.drawText(titleText, { x: MARGIN, y: c.y, size: 16, font: c.fontBold, color: NAVY })
  c = { ...c, y: c.y - (c.logo ? Math.max(18, LOGO_H - 6) : 18) }
  if (subtitle) {
    let sub = subtitle
    while (c.font.widthOfTextAtSize(sub, 9) > pageW - MARGIN * 2 && sub.length > 12) {
      sub = `${sub.slice(0, -4)}…`
    }
    c.page.drawText(sub, { x: MARGIN, y: c.y, size: 9, font: c.font, color: MUTED })
    c = { ...c, y: c.y - 14 }
  }
  c.page.drawLine({ start: { x: MARGIN, y: c.y }, end: { x: pageW - MARGIN, y: c.y }, thickness: 1.25, color: ACCENT })
  c.page.drawLine({ start: { x: MARGIN, y: c.y - 2 }, end: { x: pageW - MARGIN, y: c.y - 2 }, thickness: 0.5, color: LINE })
  return { ...c, y: c.y - 18 }
}

function drawField(ctx: DrawCtx, label: string, value: string, x = MARGIN, _width = 240): DrawCtx {
  let c = ensureSpace(ctx, 28)
  c.page.drawText(label.toUpperCase(), { x, y: c.y, size: 7, font: c.fontBold, color: MUTED })
  c.page.drawText(value.slice(0, 80), { x, y: c.y - 12, size: 10, font: c.font, color: NAVY })
  return c
}

function drawRow(ctx: DrawCtx, pairs: Array<[string, string]>): DrawCtx {
  let c = ensureSpace(ctx, 36)
  const colW = (pageSize(c.landscape).width - MARGIN * 2) / Math.max(pairs.length, 1)
  pairs.forEach(([label, value], i) => {
    drawField(c, label, value, MARGIN + i * colW, colW - 8)
  })
  return { ...c, y: c.y - 36 }
}

function drawParagraph(ctx: DrawCtx, text: string, size = 10): DrawCtx {
  let c = ctx
  const maxWidth = pageSize(c.landscape).width - MARGIN * 2
  const words = pdfSafe(text).split(/\s+/)
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (c.font.widthOfTextAtSize(next, size) > maxWidth) {
      c = ensureSpace(c, size + 4)
      c.page.drawText(line, { x: MARGIN, y: c.y, size, font: c.font, color: NAVY })
      c = { ...c, y: c.y - (size + 4) }
      line = word
    } else {
      line = next
    }
  }
  if (line) {
    c = ensureSpace(c, size + 4)
    c.page.drawText(line, { x: MARGIN, y: c.y, size, font: c.font, color: NAVY })
    c = { ...c, y: c.y - (size + 6) }
  }
  return c
}

function drawSectionTitle(ctx: DrawCtx, title: string): DrawCtx {
  let c = ensureSpace(ctx, 22)
  c.page.drawText(title, { x: MARGIN, y: c.y, size: 11, font: c.fontBold, color: NAVY })
  return { ...c, y: c.y - 16 }
}

function stampPages(doc: PDFDocument, font: PDFFont, landscape?: boolean) {
  const pages = doc.getPages()
  const size = pageSize(landscape)
  pages.forEach((page, i) => {
    const label = `Page ${i + 1} of ${pages.length}`
    const w = font.widthOfTextAtSize(label, 8)
    page.drawText(label, {
      x: size.width - MARGIN - w,
      y: 22,
      size: 8,
      font,
      color: MUTED,
    })
  })
}

async function baseDoc(landscape = false, logoBytes?: Uint8Array | null) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const logo = await embedLogoImage(doc, logoBytes)
  const size = pageSize(landscape)
  const page = doc.addPage([size.width, size.height])
  const ctx: DrawCtx = { doc, page, font, fontBold, y: size.height - MARGIN, landscape, logo }
  return ctx
}

function siteKey(item: { item_type: string; display_label: string; details?: Record<string, unknown>; item_terms?: Record<string, unknown> | null }) {
  const d = item.details ?? {}
  const terms = item.item_terms ?? {}
  const mobility = String(d.mobility_type ?? terms.mobility_type ?? '').toLowerCase()
  if (mobility === 'portable' || String(terms.scope ?? '').toLowerCase().includes('portable')) {
    return '__portable__'
  }
  const addr =
    (typeof d.risk_address === 'string' && d.risk_address) ||
    (typeof d.location === 'string' && d.location) ||
    (typeof d.site === 'string' && d.site) ||
    (typeof d.branch === 'string' && d.branch) ||
    null
  if (addr) return addr
  if (item.item_type === 'vehicle' || item.item_type === 'equipment') return '__portable__'
  return 'Primary risk'
}

function groupItems(items: PolicyDetail['items']) {
  const groups = new Map<string, typeof items>()
  for (const item of items) {
    const key = siteKey(item)
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }
  return groups
}

function formatItemLine(item: {
  item_type: string
  display_label: string
  details?: Record<string, unknown>
  item_terms?: Record<string, unknown> | null
}): string {
  const d = item.details ?? {}
  const terms = item.item_terms ?? {}
  const bits: string[] = [item.display_label, item.item_type]
  if (item.item_type === 'vehicle') {
    const vehicle = [d.make, d.model, d.year].filter(Boolean).join(' ')
    if (vehicle) bits.push(vehicle)
    if (d.registration) bits.push(`Reg ${String(d.registration)}`)
    if (d.use) bits.push(String(d.use))
  }
  if (terms.section) bits.push(String(terms.section))
  if (terms.excess != null) bits.push(`Excess ${zarOrNotRecorded(Number(terms.excess))}`)
  else if (d.excess != null) bits.push(`Excess ${zarOrNotRecorded(Number(d.excess))}`)
  return bits.join(' · ')
}

export async function buildPolicySchedulePdf(a: {
  policy: PolicyDetail
  versionId?: string | null
  asOf?: string | null
  draft?: boolean
  brokerName?: string | null
  logoBytes?: Uint8Array | null
}): Promise<Uint8Array> {
  const versions = a.policy.versions ?? []
  const version =
    (a.versionId && versions.find((v) => v.id === a.versionId)) ||
    (a.asOf &&
      versions.find((v) => {
        const from = new Date(v.effective_at).getTime()
        const to = v.superseded_at ? new Date(v.superseded_at).getTime() : Number.POSITIVE_INFINITY
        const at = new Date(a.asOf!).getTime()
        return at >= from && at < to
      })) ||
    a.policy.current_version ||
    versions[0] ||
    null

  const versionNo = version && 'version_no' in version ? version.version_no : a.policy.current_version?.version_no
  const terms = (version && 'terms' in version ? version.terms : a.policy.current_version?.terms) ?? {}
  const liveById = new Map((a.policy.items ?? []).map((i) => [i.id, i]))
  const items =
    (version && 'items' in version && version.items?.length
      ? version.items.map((it) => {
          const live = liveById.get(it.id)
          const terms = (it.item_terms ?? live?.item_terms ?? {}) as Record<string, unknown>
          // Version snapshots often keep site/vehicle fields on item_terms; merge so
          // commercial grouping and motor lines still work when live details are empty.
          const fromTerms: Record<string, unknown> = {}
          for (const key of [
            'risk_address',
            'location',
            'site',
            'branch',
            'mobility_type',
            'make',
            'model',
            'year',
            'registration',
            'use',
            'excess',
          ] as const) {
            if (terms[key] != null && terms[key] !== '') fromTerms[key] = terms[key]
          }
          return {
            id: it.id,
            item_type: it.item_type,
            status: 'covered' as const,
            display_label: it.display_label,
            details: { ...fromTerms, ...(live?.details ?? {}) },
            item_terms: it.item_terms ?? live?.item_terms ?? undefined,
          }
        })
      : a.policy.items) ?? []

  let ctx = await baseDoc(false, a.logoBytes)
  const genDate = new Date().toISOString().slice(0, 10)
  const showDraft = a.draft === true

  ctx = drawHeader(
    ctx,
    'Policy schedule',
    `${a.policy.policy_number ?? a.policy.reference ?? 'Policy'} · Version ${formatNotRecorded(versionNo)} · Effective ${formatNotRecorded(version?.effective_at?.slice(0, 10))} · Generated ${genDate}`,
  )

  if (showDraft) {
    ctx = ensureSpace(ctx, 18)
    ctx.page.drawText('DRAFT — not issued', { x: MARGIN, y: ctx.y, size: 11, font: ctx.fontBold, color: rgb(0.75, 0.35, 0.1) })
    ctx = { ...ctx, y: ctx.y - 18 }
  }

  ctx = drawRow(ctx, [
    ['Policyholder', formatNotRecorded(a.policy.customer_name)],
    ['Insurer', formatNotRecorded(a.policy.insurer_name)],
    ['Broker', formatNotRecorded(a.brokerName)],
  ])
  ctx = drawRow(ctx, [
    ['Policy number', formatNotRecorded(a.policy.policy_number ?? a.policy.reference)],
    ['Cover type', formatNotRecorded(a.policy.cover_type)],
    ['Inception', formatNotRecorded(a.policy.inception_date)],
  ])
  ctx = drawRow(ctx, [
    ['Premium', zarOrNotRecorded(typeof terms.premium === 'number' ? terms.premium : a.policy.premium_amount)],
    ['Payment frequency', formatNotRecorded(a.policy.premium_frequency ?? 'monthly')],
    ['Policy excess', zarOrNotRecorded(typeof terms.excess === 'number' ? terms.excess : null)],
  ])
  ctx = drawRow(ctx, [
    ['Sum insured', zarOrNotRecorded(typeof terms.sum_insured === 'number' ? terms.sum_insured : null)],
    ['Schedule label', formatNotRecorded(typeof terms.schedule === 'string' ? terms.schedule : null)],
    ['Client number', formatNotRecorded(a.policy.client_number)],
  ])

  ctx = drawSectionTitle(ctx, 'Covered items / sections')
  const groups = groupItems(items as PolicyDetail['items'])
  const portable = groups.get('__portable__')
  if (portable?.length) {
    ctx = drawParagraph(ctx, 'Portable / multi-site items (listed once under recorded scope)', 9)
    for (const item of portable) {
      ctx = drawParagraph(ctx, `• ${formatItemLine(item)}`, 9)
    }
    groups.delete('__portable__')
  }
  for (const [site, siteItems] of groups) {
    ctx = drawParagraph(ctx, `Site / branch: ${site}`, 10)
    for (const item of siteItems) {
      ctx = drawParagraph(ctx, `• ${formatItemLine(item)}`, 9)
    }
  }

  if (!items.length) {
    ctx = drawParagraph(ctx, 'No insured items recorded on this version.', 9)
  }

  ctx = drawSectionTitle(ctx, 'Endorsements / special conditions')
  const scheduleNote = typeof terms.schedule === 'string' ? terms.schedule : null
  ctx = drawParagraph(ctx, scheduleNote ? `Recorded conditions: ${scheduleNote}` : 'Not recorded', 9)

  stampPages(ctx.doc, ctx.font, false)
  return ctx.doc.save()
}

export async function buildClaimReportPdf(a: {
  claim: ClaimDetail
  audience: 'broker' | 'customer'
  logoBytes?: Uint8Array | null
}): Promise<Uint8Array> {
  let ctx = await baseDoc(false, a.logoBytes)
  const genDate = new Date().toISOString().slice(0, 10)
  ctx = drawHeader(
    ctx,
    a.audience === 'customer' ? 'Claim report' : 'Claim report (internal)',
    `${a.claim.reference} · Generated ${genDate}`,
  )

  ctx = drawRow(ctx, [
    ['Claim reference', formatNotRecorded(a.claim.reference)],
    ['Customer', formatNotRecorded(a.claim.customer_name)],
    ['Status', formatNotRecorded(a.claim.status?.replace(/_/g, ' '))],
  ])
  ctx = drawRow(ctx, [
    ['Incident date', formatNotRecorded(a.claim.incident_at?.slice(0, 10))],
    ['Notified', formatNotRecorded(a.claim.submitted_at?.slice(0, 10) ?? a.claim.created_at?.slice(0, 10))],
    ['Insurer', formatNotRecorded(a.claim.insurer_name)],
  ])
  ctx = drawRow(ctx, [
    ['Insured item / site', formatNotRecorded(a.claim.affected_summary)],
    ['Incident type', formatNotRecorded(a.claim.incident_type?.replace(/_/g, ' '))],
    ['Policy', formatNotRecorded(a.claim.policy_id)],
  ])

  ctx = drawSectionTitle(ctx, 'Description')
  ctx = drawParagraph(ctx, formatNotRecorded(a.claim.description), 9)

  ctx = drawSectionTitle(ctx, 'Financial amounts')
  ctx = drawRow(ctx, [
    ['Claimed', zarOrNotRecorded(a.claim.amount_claimed ?? null)],
    ['Approved', zarOrNotRecorded(a.claim.approved_settlement ?? a.claim.settlement_amount)],
    ['Paid', zarOrNotRecorded(a.claim.confirmed_payments)],
  ])
  if (a.audience === 'broker') {
    ctx = drawRow(ctx, [
      ['Outstanding', zarOrNotRecorded(a.claim.outstanding)],
      ['Recoveries', zarOrNotRecorded(a.claim.recoveries)],
      ['As-of excess', zarOrNotRecorded(a.claim.as_of_excess)],
    ])
  }

  ctx = drawSectionTitle(ctx, 'Progress history')
  const events =
    a.audience === 'customer'
      ? (a.claim.events ?? []).filter((e) => e.visibility !== 'internal')
      : a.claim.events ?? []
  if (!events.length) {
    ctx = drawParagraph(ctx, 'Not recorded', 9)
  } else {
    for (const ev of events) {
      ctx = drawParagraph(
        ctx,
        `${ev.created_at.slice(0, 16).replace('T', ' ')} · ${ev.event_type}${ev.to_status ? ` → ${ev.to_status}` : ''}${ev.note ? ` — ${ev.note}` : ''}`,
        8,
      )
    }
  }

  ctx = drawSectionTitle(ctx, 'Outstanding requirements')
  const openEv = (a.claim.evidence ?? []).filter((e) => e.status !== 'received' && e.status !== 'waived')
  if (!openEv.length) ctx = drawParagraph(ctx, 'None recorded', 9)
  else for (const e of openEv) ctx = drawParagraph(ctx, `• ${e.label} · ${e.status}`, 9)

  stampPages(ctx.doc, ctx.font, false)
  return ctx.doc.save()
}

export async function buildClaimsRegisterPdf(a: {
  rows: ClaimRow[]
  filtersLabel: string
  dateBasis: string
  periodLabel: string
  currency?: string
  logoBytes?: Uint8Array | null
}): Promise<Uint8Array> {
  let ctx = await baseDoc(true, a.logoBytes)
  const genDate = new Date().toISOString().slice(0, 10)
  ctx = drawHeader(
    ctx,
    'Claims register',
    `Filters: ${a.filtersLabel} · Date basis: ${a.dateBasis} · Period: ${a.periodLabel} · Generated ${genDate} · Records: ${a.rows.length}`,
  )

  const headers = ['Reference', 'Customer', 'Incident', 'Status', 'Claimed', 'Insurer']
  const colX = [MARGIN, 120, 280, 360, 450, 530]
  ctx = ensureSpace(ctx, 16)
  headers.forEach((h, i) => {
    ctx.page.drawText(h, { x: colX[i], y: ctx.y, size: 8, font: ctx.fontBold, color: MUTED })
  })
  ctx = { ...ctx, y: ctx.y - 12 }

  for (const row of a.rows) {
    ctx = ensureSpace(ctx, 12)
    if (ctx.y < MARGIN + 40) {
      ctx = newPage(ctx)
      headers.forEach((h, i) => {
        ctx.page.drawText(h, { x: colX[i], y: ctx.y, size: 8, font: ctx.fontBold, color: MUTED })
      })
      ctx = { ...ctx, y: ctx.y - 12 }
    }
    const cells = [
      row.reference,
      (row.customer_name ?? '').slice(0, 24),
      row.incident_at?.slice(0, 10) ?? 'Not recorded',
      (row.status ?? '').replace(/_/g, ' ').slice(0, 14),
      zarOrNotRecorded(row.amount_claimed ?? null).slice(0, 12),
      (row.insurer_name ?? 'Not recorded').slice(0, 18),
    ]
    cells.forEach((cell, i) => {
      ctx.page.drawText(cell, { x: colX[i], y: ctx.y, size: 8, font: ctx.font, color: NAVY })
    })
    ctx = { ...ctx, y: ctx.y - 11 }
  }

  stampPages(ctx.doc, ctx.font, true)
  return ctx.doc.save()
}

export async function mergePolicyPack(schedulePdf: Uint8Array, wordingPdf: Uint8Array | null): Promise<{ pdf: Uint8Array; complete: boolean }> {
  if (!wordingPdf) {
    return { pdf: schedulePdf, complete: false }
  }
  const pack = await PDFDocument.create()
  const schedule = await PDFDocument.load(schedulePdf)
  const wording = await PDFDocument.load(wordingPdf)
  const schedulePages = await pack.copyPages(schedule, schedule.getPageIndices())
  schedulePages.forEach((p) => pack.addPage(p))
  const wordingPages = await pack.copyPages(wording, wording.getPageIndices())
  wordingPages.forEach((p) => pack.addPage(p))
  return { pdf: await pack.save(), complete: true }
}

/** Helvetica (WinAnsi) cannot encode em dashes / NBSP — map to ASCII before draw. */
function pdfSafe(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[—–−]/g, '-')
    .replace(/[·•∙]/g, '|')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '-')
}

function letterheadLines(letterhead: QeQuoteLetterhead): string[] {
  const regBits = [
    letterhead.registration ? `Reg. # ${letterhead.registration}` : null,
    letterhead.vatNumber ? `Vat# ${letterhead.vatNumber}` : null,
    `FSP# ${letterhead.fspNumber?.trim() || '-'}`,
  ].filter(Boolean)
  const contactBits = [
    letterhead.telephone ? `Tel ${letterhead.telephone}` : null,
    letterhead.email ? `Email ${letterhead.email}` : null,
  ].filter(Boolean)
  return [
    letterhead.legalName,
    regBits.join(' | '),
    contactBits.join(' | '),
    letterhead.address ? `Address ${letterhead.address}` : '',
  ].filter(Boolean)
}

function formatQuotePackDate(d: Date) {
  return d.toLocaleString('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function drawRightText(ctx: DrawCtx, text: string, rightX: number, size: number, bold = false) {
  const font = bold ? ctx.fontBold : ctx.font
  const t = pdfSafe(text)
  const w = font.widthOfTextAtSize(t, size)
  ctx.page.drawText(t, { x: rightX - w, y: ctx.y, size, font, color: NAVY })
}

/** Decision-first B-Covered motor quote comparison pack (A4 portrait). */
export async function buildQeQuoteComparisonPdf(a: {
  request: Readonly<QeMotorRequest>
  result: Readonly<QeResult>
  letterhead?: Partial<QeQuoteLetterhead> | null
  generatedAt?: Date
  sampleLabel?: string | null
  vehicleSummaryOverride?: string | null
  logoBytes?: Uint8Array | null
}): Promise<Uint8Array> {
  const letterhead: QeQuoteLetterhead = { ...DEFAULT_QE_QUOTE_LETTERHEAD, ...a.letterhead }
  const view = buildQuotePresentation({
    request: a.request,
    result: a.result,
    letterhead,
    quoteDate: a.generatedAt ?? a.result.quotes?.find((q) => q.quoteDate)?.quoteDate ?? null,
    vehicleSummaryOverride: a.vehicleSummaryOverride,
  })
  const pageW = pageSize(false).width
  const rightCol = pageW - MARGIN

  let ctx = await baseDoc(false, a.logoBytes)
  ctx = drawHeader(
    ctx,
    'Your motor insurance quotes',
    pdfSafe(
      `${view.customerDisplayName} | Ref ${view.reference} | ${view.quoteDateLabel}${a.sampleLabel ? ` | ${a.sampleLabel}` : ''}`,
    ),
  )

  ctx = drawParagraph(
    ctx,
    'B-Covered is your broker. The companies below are insurers responding to this request.',
    9,
  )
  for (const line of letterheadLines(letterhead)) {
    ctx = ensureSpace(ctx, 12)
    ctx.page.drawText(pdfSafe(line).slice(0, 110), { x: MARGIN, y: ctx.y, size: 8, font: ctx.font, color: MUTED })
    ctx = { ...ctx, y: ctx.y - 11 }
  }
  // brokerMissing is internal only - never print configuration warnings on customer documents.
  ctx = { ...ctx, y: ctx.y - 6 }

  ctx = ensureSpace(ctx, 48)
  ctx = drawSectionTitle(ctx, 'What you asked us to quote')
  ctx = drawParagraph(ctx, view.vehicleSummary, 11)
  if (view.insuredAmount != null) {
    ctx = drawParagraph(ctx, `Insured amount ${formatQuoteRand(view.insuredAmount)}`, 9)
  } else {
    ctx = drawParagraph(ctx, 'Value basis shown above is not a rand valuation. No insured amount was supplied.', 8)
  }

  ctx = { ...ctx, y: ctx.y - 4 }
  const comparisonBlockH = 36 + view.priced.length * 16 + (view.comparisonHint ? 28 : 0)
  ctx = ensureSpace(ctx, Math.min(comparisonBlockH, 120))
  ctx = drawSectionTitle(ctx, 'Available quotes')
  ctx = drawParagraph(ctx, view.excessExplainer, 8)
  if (view.lowestPremiumLabel) ctx = drawParagraph(ctx, view.lowestPremiumLabel, 8)

  const colInsurer = MARGIN
  const colPremium = MARGIN + 280
  const colExcess = MARGIN + 420
  ctx = ensureSpace(ctx, 18)
  ctx.page.drawText('Insurer', { x: colInsurer, y: ctx.y, size: 8, font: ctx.fontBold, color: MUTED })
  ctx.page.drawText('Monthly premium', { x: colPremium, y: ctx.y, size: 8, font: ctx.fontBold, color: MUTED })
  ctx.page.drawText('Quoted vehicle excess', { x: colExcess, y: ctx.y, size: 8, font: ctx.fontBold, color: MUTED })
  ctx.page.drawLine({
    start: { x: MARGIN, y: ctx.y - 3 },
    end: { x: rightCol, y: ctx.y - 3 },
    thickness: 0.75,
    color: ACCENT,
  })
  ctx = { ...ctx, y: ctx.y - 16 }

  for (const row of view.priced) {
    ctx = ensureSpace(ctx, 18)
    const label = row.lowestPremium ? `${row.displayName} (lowest)` : row.displayName
    ctx.page.drawText(pdfSafe(label).slice(0, 36), { x: colInsurer, y: ctx.y, size: 10, font: ctx.fontBold, color: NAVY })
    drawRightText(ctx, formatQuoteRand(row.monthlyPremium), colPremium + 100, 10, true)
    drawRightText(
      ctx,
      row.basicExcess != null ? formatQuoteRand(row.basicExcess) : 'Not supplied',
      rightCol,
      10,
      false,
    )
    ctx = { ...ctx, y: ctx.y - 16 }
  }

  if (!view.priced.length) {
    ctx = drawParagraph(ctx, 'No available offers for this vehicle.', 9)
  }

  if (view.comparisonHint) {
    ctx = { ...ctx, y: ctx.y - 4 }
    ctx = drawParagraph(ctx, view.comparisonHint, 9)
  }

  if (view.unquoted.length) {
    ctx = { ...ctx, y: ctx.y - 6 }
    ctx = ensureSpace(ctx, 28 + view.unquoted.length * 14)
    ctx = drawSectionTitle(ctx, 'Insurer unable to quote')
    for (const u of view.unquoted) {
      ctx = drawParagraph(ctx, `${u.displayName}: ${u.reason} - No quote.`, 9)
    }
  }

  ctx = { ...ctx, y: ctx.y - 6 }
  ctx = ensureSpace(ctx, 56)
  ctx = drawSectionTitle(ctx, 'Next step')
  ctx = drawParagraph(ctx, view.nextStep, 9)
  ctx = drawParagraph(ctx, view.coverStartsNote, 8)
  for (const para of QUOTE_PACK_DISCLAIMERS.slice(1)) {
    ctx = drawParagraph(ctx, para, 8)
  }

  // Details used for your quote (redacted)
  ctx = { ...ctx, y: ctx.y - 8 }
  ctx = ensureSpace(ctx, 40 + view.askedFields.length * 12)
  ctx = drawSectionTitle(ctx, 'Details used for your quote')
  for (const f of view.askedFields) {
    ctx = ensureSpace(ctx, 14)
    ctx.page.drawText(pdfSafe(f.label), { x: MARGIN, y: ctx.y, size: 8, font: ctx.fontBold, color: MUTED })
    ctx.page.drawText(pdfSafe(f.value).slice(0, 70), { x: MARGIN + 150, y: ctx.y, size: 8, font: ctx.font, color: NAVY })
    ctx = { ...ctx, y: ctx.y - 12 }
  }
  ctx = ensureSpace(ctx, 28 + view.policyholderPublic.length * 12)
  ctx = drawSectionTitle(ctx, 'Policyholder')
  for (const f of view.policyholderPublic) {
    ctx = ensureSpace(ctx, 14)
    ctx.page.drawText(pdfSafe(f.label), { x: MARGIN, y: ctx.y, size: 8, font: ctx.fontBold, color: MUTED })
    ctx.page.drawText(pdfSafe(f.value).slice(0, 70), { x: MARGIN + 150, y: ctx.y, size: 8, font: ctx.font, color: NAVY })
    ctx = { ...ctx, y: ctx.y - 12 }
  }

  // Compact insurer offer blocks — keep heading with first content lines (avoid orphan pages)
  for (const row of view.priced) {
    ctx = ensureSpace(ctx, 96)
    ctx = drawSectionTitle(ctx, row.displayName)
    const lines: Array<[string, string]> = [
      ['Item', 'Vehicle'],
      ['Monthly premium', formatQuoteRand(row.monthlyPremium)],
      ['Quoted vehicle excess', row.basicExcess != null ? formatQuoteRand(row.basicExcess) : 'Not supplied'],
      ['Sasria (breakdown line)', row.sasria != null ? formatQuoteRand(row.sasria) : 'Not supplied'],
      ['Fees', row.fees != null ? formatQuoteRand(row.fees) : 'Not supplied'],
      ['Insurer reference', row.insurerReference || 'Not supplied'],
      ['Expires', row.quoteExpires ? formatQuotePackDate(new Date(row.quoteExpires)) : 'Not supplied'],
    ]
    for (const [k, v] of lines) {
      ctx = ensureSpace(ctx, 14)
      ctx.page.drawText(pdfSafe(k), { x: MARGIN, y: ctx.y, size: 8, font: ctx.font, color: MUTED })
      ctx.page.drawText(pdfSafe(v).slice(0, 55), { x: MARGIN + 150, y: ctx.y, size: 8, font: ctx.font, color: NAVY })
      ctx = { ...ctx, y: ctx.y - 12 }
    }
    ctx = { ...ctx, y: ctx.y - 6 }
  }

  for (const u of view.unquoted) {
    ctx = ensureSpace(ctx, 52)
    ctx = drawSectionTitle(ctx, u.displayName)
    ctx = drawParagraph(ctx, `Outcome: No quote. ${u.reason}`, 9)
    ctx = drawParagraph(ctx, `Insurer reference: ${u.insurerReference || 'Not supplied'}`, 8)
  }

  ctx = ensureSpace(ctx, 80)
  if (ctx.y < MARGIN + 200) ctx = newPage(ctx)
  ctx = drawHeader(ctx, 'Disclosures', `Ref ${view.reference}`)
  for (const para of STATUTORY_NOTICE_PARAGRAPHS) {
    const isTitle = para === para.toUpperCase() && para.length < 80
    if (isTitle) {
      ctx = ensureSpace(ctx, 36)
      ctx = drawSectionTitle(ctx, para)
    } else {
      ctx = drawParagraph(ctx, para, 8)
      ctx = { ...ctx, y: ctx.y - 4 }
    }
  }

  // Footer stamp includes page numbers; also stamp quote reference on each page.
  stampPages(ctx.doc, ctx.font, false)
  const pages = ctx.doc.getPages()
  pages.forEach((page) => {
    page.drawText(pdfSafe(`Quote ${view.reference}`), {
      x: MARGIN,
      y: 22,
      size: 8,
      font: ctx.font,
      color: MUTED,
    })
  })
  return ctx.doc.save()
}

export function uint8ToBlob(bytes: Uint8Array, mime = 'application/pdf'): Blob {
  const copy = new Uint8Array(bytes)
  return new Blob([copy.buffer], { type: mime })
}
