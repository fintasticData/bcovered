import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import { pdfSafe, wrapPdfText } from './pdfText'
import {
  USAGE_GUIDE_NOT,
  USAGE_GUIDE_PACK_CONTENTS,
  USAGE_GUIDE_STEPS,
  USAGE_GUIDE_WHY,
} from './usageGuide'

const A4 = { width: 595.28, height: 841.89 }
const MARGIN = 42
const CONTENT_W = A4.width - MARGIN * 2
const NAVY = rgb(36 / 255, 54 / 255, 101 / 255)
const WHITE = rgb(1, 1, 1)
const MINT = rgb(139 / 255, 216 / 255, 189 / 255)
const BODY = rgb(37 / 255, 37 / 255, 37 / 255)
const MUTED = rgb(107 / 255, 114 / 255, 128 / 255)

type Ctx = {
  doc: PDFDocument
  page: PDFPage
  font: PDFFont
  fontBold: PDFFont
  y: number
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

function newPage(ctx: Ctx): Ctx {
  const page = ctx.doc.addPage([A4.width, A4.height])
  page.drawRectangle({ x: 0, y: A4.height - 28, width: A4.width, height: 28, color: NAVY })
  page.drawText('B Covered  |  Broker usage guide', {
    x: MARGIN,
    y: A4.height - 18,
    size: 8,
    font: ctx.fontBold,
    color: MINT,
  })
  return { ...ctx, page, y: A4.height - 48 }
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
  let c = ctx
  for (const line of wrapPdfText(font, text, size, CONTENT_W - indent)) {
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

function heading(ctx: Ctx, title: string): Ctx {
  let c = ensure(ctx, 22)
  c.page.drawText(pdfSafe(title.toUpperCase()), { x: MARGIN, y: c.y, size: 9, font: c.fontBold, color: NAVY })
  c.page.drawLine({
    start: { x: MARGIN, y: c.y - 4 },
    end: { x: MARGIN + 80, y: c.y - 4 },
    thickness: 1.5,
    color: MINT,
  })
  return { ...c, y: c.y - 16 }
}

export const USAGE_GUIDE_FILE_NAME = 'BCovered-Lead-Intelligence-Broker-Guide.pdf'

/** Broker-facing usage guide PDF: why this exists, how to run it, how to email the client pack. */
export async function buildUsageGuidePdf(opts: { logoBytes?: Uint8Array | null } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const logo = await embedLogo(doc, opts.logoBytes)
  const page = doc.addPage([A4.width, A4.height])

  const HEADER_H = 136
  page.drawRectangle({ x: 0, y: A4.height - HEADER_H, width: A4.width, height: HEADER_H, color: NAVY })
  page.drawRectangle({ x: 0, y: A4.height - HEADER_H - 4, width: A4.width, height: 4, color: MINT })
  if (logo) {
    const h = 52
    const scale = h / logo.height
    const w = Math.min(logo.width * scale, 92)
    page.drawRectangle({ x: MARGIN - 4, y: A4.height - 64, width: w + 12, height: h + 8, color: WHITE })
    page.drawImage(logo, { x: MARGIN + 2, y: A4.height - 60, width: w, height: h })
  }
  page.drawText('BROKER USAGE GUIDE', {
    x: MARGIN,
    y: A4.height - 84,
    size: 8,
    font: fontBold,
    color: MINT,
  })
  page.drawText('Why brokers need Lead Intelligence', {
    x: MARGIN,
    y: A4.height - 108,
    size: 18,
    font: fontBold,
    color: WHITE,
  })

  let ctx: Ctx = { doc, page, font, fontBold, y: A4.height - 156 }
  ctx = drawWrapped(
    ctx,
    'Lead Intelligence helps B Covered brokers find real businesses, understand their operation, and email a branded research briefing before the cover conversation. This guide explains why that matters and how to use it.',
    { size: 10, gap: 10 },
  )

  ctx = heading(ctx, 'Why brokers need this')
  USAGE_GUIDE_WHY.forEach((item, i) => {
    ctx = drawWrapped(ctx, `${i + 1}. ${item.title}`, { size: 11, bold: true, color: NAVY, gap: 2 })
    ctx = drawWrapped(ctx, item.body, { size: 10, gap: 8 })
  })

  ctx = heading(ctx, 'How to use it')
  USAGE_GUIDE_STEPS.forEach((step, i) => {
    ctx = drawWrapped(ctx, `${i + 1}. ${step.title}`, { size: 11, bold: true, color: NAVY, gap: 2 })
    ctx = drawWrapped(ctx, step.body, { size: 10, gap: 8 })
  })

  ctx = heading(ctx, 'What the emailed PDF contains')
  for (const line of USAGE_GUIDE_PACK_CONTENTS) {
    ctx = ensure(ctx, 16)
    ctx.page.drawCircle({ x: MARGIN + 4, y: ctx.y + 3, size: 2.4, color: MINT })
    ctx = drawWrapped(ctx, line, { size: 10, indent: 14, gap: 3 })
  }

  ctx = heading(ctx, 'What this is not')
  for (const line of USAGE_GUIDE_NOT) {
    ctx = ensure(ctx, 16)
    ctx.page.drawCircle({ x: MARGIN + 4, y: ctx.y + 3, size: 2.4, color: MINT })
    ctx = drawWrapped(ctx, line, { size: 10, indent: 14, gap: 3 })
  }

  ctx = ensure(ctx, 40)
  ctx.page.drawLine({
    start: { x: MARGIN, y: ctx.y },
    end: { x: A4.width - MARGIN, y: ctx.y },
    thickness: 1.5,
    color: MINT,
  })
  ctx = { ...ctx, y: ctx.y - 14 }
  ctx = drawWrapped(
    ctx,
    'Open Lead Intelligence at /broker/lead-intelligence. Review prospects, Deep enrich, then Client briefing. This guide is for brokers. The company briefing PDF is the document you email to the client.',
    { size: 8, color: MUTED },
  )

  const pages = doc.getPages()
  pages.forEach((p, i) => {
    p.drawText(`Broker usage guide  |  Page ${i + 1} of ${pages.length}`, {
      x: MARGIN,
      y: 22,
      size: 8,
      font,
      color: MUTED,
    })
  })

  return doc.save()
}
