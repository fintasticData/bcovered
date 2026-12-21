import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import { citationHosts } from './mapProspectBrief'
import { pdfSafe, wrapPdfText } from './pdfText'
import type { ProspectBriefPresentation } from './types'

const A4 = { width: 595.28, height: 841.89 }
const MARGIN = 42
const CONTENT_W = A4.width - MARGIN * 2
const NAVY = rgb(36 / 255, 54 / 255, 101 / 255)
const WHITE = rgb(1, 1, 1)
const MINT = rgb(139 / 255, 216 / 255, 189 / 255)
const BODY = rgb(37 / 255, 37 / 255, 37 / 255)
const MUTED = rgb(107 / 255, 114 / 255, 128 / 255)
const FACT_BG = rgb(245 / 255, 246 / 255, 247 / 255)
const CHIP_BG = rgb(232 / 255, 248 / 255, 242 / 255)
const CHIP_FG = rgb(30 / 255, 77 / 255, 63 / 255)

type Ctx = {
  doc: PDFDocument
  page: PDFPage
  font: PDFFont
  fontBold: PDFFont
  y: number
  pageNo: number
  view: ProspectBriefPresentation
}

async function embedLogo(doc: PDFDocument, bytes?: Uint8Array | null): Promise<PDFImage | null> {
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

function stampFooter(ctx: Ctx) {
  const pages = ctx.doc.getPages()
  pages.forEach((page, i) => {
    const label = pdfSafe(`Ref ${ctx.view.reference}  |  Page ${i + 1} of ${pages.length}`)
    page.drawText(label, { x: MARGIN, y: 22, size: 8, font: ctx.font, color: MUTED })
  })
}

function newPage(ctx: Ctx): Ctx {
  const page = ctx.doc.addPage([A4.width, A4.height])
  page.drawRectangle({ x: 0, y: A4.height - 28, width: A4.width, height: 28, color: NAVY })
  page.drawText(pdfSafe('B Covered  |  Business cover briefing'), {
    x: MARGIN,
    y: A4.height - 18,
    size: 8,
    font: ctx.fontBold,
    color: MINT,
  })
  return { ...ctx, page, y: A4.height - 48, pageNo: ctx.pageNo + 1 }
}

function ensure(ctx: Ctx, need: number): Ctx {
  if (ctx.y - need < 48) return newPage(ctx)
  return ctx
}

function drawWrapped(
  ctx: Ctx,
  text: string,
  opts: { size?: number; color?: ReturnType<typeof rgb>; bold?: boolean; indent?: number; gap?: number } = {},
): Ctx {
  const size = opts.size ?? 10
  const font = opts.bold ? ctx.fontBold : ctx.font
  const indent = opts.indent ?? 0
  const maxW = CONTENT_W - indent
  let c = ctx
  for (const line of wrapPdfText(font, text, size, maxW)) {
    c = ensure(c, size + 4)
    c.page.drawText(line, {
      x: MARGIN + indent,
      y: c.y,
      size,
      font,
      color: opts.color ?? BODY,
    })
    c = { ...c, y: c.y - (size + 3) }
  }
  return { ...c, y: c.y - (opts.gap ?? 4) }
}

function sectionTitle(ctx: Ctx, title: string): Ctx {
  let c = ensure(ctx, 22)
  c.page.drawText(pdfSafe(title.toUpperCase()), {
    x: MARGIN,
    y: c.y,
    size: 9,
    font: c.fontBold,
    color: NAVY,
  })
  c.page.drawLine({
    start: { x: MARGIN, y: c.y - 4 },
    end: { x: MARGIN + 72, y: c.y - 4 },
    thickness: 1.5,
    color: MINT,
  })
  return { ...c, y: c.y - 16 }
}

function factCell(ctx: Ctx, x: number, y: number, w: number, label: string, value: string) {
  ctx.page.drawRectangle({ x, y: y - 34, width: w, height: 40, color: FACT_BG })
  ctx.page.drawText(pdfSafe(label.toUpperCase()), {
    x: x + 8,
    y: y - 4,
    size: 7,
    font: ctx.fontBold,
    color: MUTED,
  })
  const lines = wrapPdfText(ctx.font, value || '—', 9, w - 16).slice(0, 2)
  lines.forEach((line, i) => {
    ctx.page.drawText(line, { x: x + 8, y: y - 18 - i * 11, size: 9, font: ctx.font, color: NAVY })
  })
}

function drawFactGrid(ctx: Ctx, pairs: Array<[string, string]>): Ctx {
  let c = ensure(ctx, 50)
  const gap = 8
  const colW = (CONTENT_W - gap) / 2
  const rows: Array<Array<[string, string]>> = []
  for (let i = 0; i < pairs.length; i += 2) rows.push(pairs.slice(i, i + 2) as Array<[string, string]>)
  for (const row of rows) {
    c = ensure(c, 48)
    factCell(c, MARGIN, c.y, colW, row[0][0], row[0][1])
    if (row[1]) factCell(c, MARGIN + colW + gap, c.y, colW, row[1][0], row[1][1])
    c = { ...c, y: c.y - 48 }
  }
  return c
}

/** Branded A4 PDF of Deep enrich + prospect research — ready to download and attach to email. */
export async function buildProspectBriefPdf(opts: {
  view: ProspectBriefPresentation
  logoBytes?: Uint8Array | null
}): Promise<Uint8Array> {
  const view = opts.view
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const logo = await embedLogo(doc, opts.logoBytes)
  const page = doc.addPage([A4.width, A4.height])

  const HEADER_H = 148
  page.drawRectangle({ x: 0, y: A4.height - HEADER_H, width: A4.width, height: HEADER_H, color: NAVY })
  page.drawRectangle({ x: 0, y: A4.height - HEADER_H - 4, width: A4.width, height: 4, color: MINT })

  if (logo) {
    const h = 52
    const scale = h / logo.height
    const w = Math.min(logo.width * scale, 92)
    page.drawRectangle({ x: MARGIN - 4, y: A4.height - 64, width: w + 12, height: h + 8, color: WHITE })
    page.drawImage(logo, { x: MARGIN + 2, y: A4.height - 60, width: w, height: h })
  }

  page.drawText('BUSINESS COVER BRIEFING', {
    x: MARGIN,
    y: A4.height - 84,
    size: 8,
    font: fontBold,
    color: MINT,
  })

  let title = pdfSafe(view.businessName)
  while (fontBold.widthOfTextAtSize(title, 20) > CONTENT_W && title.length > 8) title = `${title.slice(0, -2)}...`
  page.drawText(title, { x: MARGIN, y: A4.height - 108, size: 20, font: fontBold, color: WHITE })

  const place = [view.industry, view.area].filter(Boolean).join('  |  ')
  if (place) {
    page.drawText(pdfSafe(place).slice(0, 90), {
      x: MARGIN,
      y: A4.height - 126,
      size: 9,
      font,
      color: rgb(0.85, 0.88, 0.94),
    })
  }

  let ctx: Ctx = { doc, page, font, fontBold, y: A4.height - 168, pageNo: 1, view }

  ctx = drawWrapped(ctx, `Prepared ${view.preparedLabel}  |  Ref ${view.reference}${view.confidenceLabel ? `  |  ${view.confidenceLabel}` : ''}`, {
    size: 8,
    color: MUTED,
    gap: 8,
  })

  if (!view.hasEnrichment) {
    ctx = drawWrapped(
      ctx,
      'This briefing uses contact details on file. Run Deep enrich in Lead Intelligence for a fuller company and insurance view before emailing.',
      { size: 9, color: NAVY, gap: 8 },
    )
  }

  ctx = sectionTitle(ctx, 'About the business')
  ctx = drawWrapped(ctx, view.companyOverview, { size: 10, gap: 8 })
  ctx = drawFactGrid(ctx, [
    ['What they do', view.whatTheyDo],
    ['Locations', view.locations],
    ['Fleet / assets', view.fleetOrAssets],
    ['Size signals', view.sizeSignals],
  ])

  ctx = sectionTitle(ctx, 'Insurance considerations')
  ctx = drawWrapped(ctx, view.insuranceOutlook, { size: 10, gap: 6 })
  if (view.recommendedCovers.length) {
    ctx = ensure(ctx, 20)
    let x = MARGIN
    for (const cover of view.recommendedCovers) {
      const label = pdfSafe(cover).slice(0, 36)
      const w = fontBold.widthOfTextAtSize(label, 8) + 12
      if (x + w > A4.width - MARGIN) {
        ctx = { ...ctx, y: ctx.y - 18 }
        ctx = ensure(ctx, 18)
        x = MARGIN
      }
      ctx.page.drawRectangle({ x, y: ctx.y - 4, width: w, height: 14, color: CHIP_BG })
      ctx.page.drawText(label, { x: x + 6, y: ctx.y, size: 8, font: fontBold, color: CHIP_FG })
      x += w + 6
    }
    ctx = { ...ctx, y: ctx.y - 22 }
  }

  ctx = sectionTitle(ctx, 'Market context')
  ctx = drawWrapped(ctx, view.marketSummary, { size: 10, gap: 6 })
  for (const cpt of view.competitors) {
    ctx = ensure(ctx, 28)
    ctx.page.drawText(pdfSafe(cpt.name).slice(0, 70), { x: MARGIN, y: ctx.y, size: 10, font: fontBold, color: NAVY })
    ctx = { ...ctx, y: ctx.y - 13 }
    if (cpt.note) ctx = drawWrapped(ctx, cpt.note, { size: 9, color: MUTED, gap: 4 })
  }

  if (view.discussionPoints.length) {
    ctx = sectionTitle(ctx, 'Points for our conversation')
    for (const pt of view.discussionPoints) {
      ctx = ensure(ctx, 16)
      ctx.page.drawCircle({ x: MARGIN + 4, y: ctx.y + 3, size: 2.4, color: MINT })
      ctx = drawWrapped(ctx, pt, { size: 10, indent: 14, gap: 3 })
    }
  }

  const contactPairs: Array<[string, string]> = []
  if (view.website) contactPairs.push(['Website', view.website])
  if (view.email) contactPairs.push(['Email', view.email])
  if (view.phone) contactPairs.push(['Phone', view.phone])
  if (view.address) contactPairs.push(['Address', view.address])
  if (contactPairs.length) {
    ctx = sectionTitle(ctx, 'Contact')
    ctx = drawFactGrid(ctx, contactPairs)
  }

  ctx = ensure(ctx, 64)
  ctx.page.drawLine({
    start: { x: MARGIN, y: ctx.y },
    end: { x: A4.width - MARGIN, y: ctx.y },
    thickness: 1.5,
    color: MINT,
  })
  ctx = { ...ctx, y: ctx.y - 14 }
  ctx = drawWrapped(
    ctx,
    `Prepared for ${view.businessName} by ${view.brokerageName}${view.brokerName ? ` | ${view.brokerName}` : ''}. This briefing summarises publicly available information and broker research to support a cover discussion. It is not a quotation, policy wording, or financial advice. Cover and premiums are confirmed only after underwriting with a licensed B Covered broker.`,
    { size: 8, color: MUTED, gap: 6 },
  )
  if (view.citations.length) {
    ctx = drawWrapped(ctx, `Sources reviewed: ${citationHosts(view.citations).join('  |  ')}`, {
      size: 8,
      color: MUTED,
    })
  }

  stampFooter(ctx)
  return doc.save()
}
