import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { BCOVERED_BRAND } from '@/themes/bcovered/brand.config'
import { comparisonRows, type CompareColumn } from './comparison'

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255)
const NAVY = hex(BCOVERED_BRAND.colors.primary)
const MINT = hex(BCOVERED_BRAND.colors.accent)
const GREY = rgb(0.35, 0.38, 0.45)
const LINE = rgb(0.85, 0.87, 0.9)

/** Standard PDF fonts only cover WinAnsi. */
const clean = (s: string) =>
  s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of clean(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) <= width || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines
}

export async function buildComparisonPdf(cols: CompareColumn[], opts: { demo: boolean; subtitle?: string }) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const W = 842
  const H = 595
  const M = 36
  const labelW = 130
  const colW = (W - M * 2 - labelW) / Math.max(1, cols.length)
  const size = 8.5
  let page: PDFPage
  let y = 0

  const newPage = () => {
    page = doc.addPage([W, H])
    page.drawRectangle({ x: 0, y: H - 64, width: W, height: 64, color: NAVY })
    page.drawText('B-Covered Pets comparison', { x: M, y: H - 32, size: 18, font: bold, color: rgb(1, 1, 1) })
    const sub = [opts.subtitle, new Date().toLocaleDateString('en-ZA')].filter(Boolean).join(' | ')
    page.drawText(clean(sub), { x: M, y: H - 50, size: 9, font, color: MINT })
    y = H - 84
    if (opts.demo) {
      page.drawText('DEMO DATA: fictional insurers and simulated premiums for illustration only.', { x: M, y, size: 9, font: bold, color: rgb(0.7, 0.1, 0.1) })
      y -= 18
    }
    let used = 0
    cols.forEach((c, i) => {
      const x = M + labelW + i * colW
      const lines = [...wrap(c.product.product_name, bold, 10, colW - 8).map((l) => [l, true] as const), ...wrap(c.product.insurer_name, font, 8, colW - 8).map((l) => [l, false] as const)]
      lines.forEach(([l, b], n) => page.drawText(l, { x: x + 4, y: y - n * 12, size: b ? 10 : 8, font: b ? bold : font, color: b ? NAVY : GREY }))
      used = Math.max(used, lines.length * 12)
    })
    y -= used + 6
    page.drawText('This comparison is information only. It is not advice or a recommendation. Check the policy wording before you apply.', {
      x: M, y: 20, size: 8, font, color: GREY,
    })
  }
  newPage()

  for (const r of comparisonRows(cols)) {
    const label = wrap(r.label, bold, size, labelW - 8)
    const cells = r.values.map((v) => wrap(v, font, size, colW - 8))
    const h = Math.max(label.length, ...cells.map((c) => c.length)) * 11 + 8
    if (y - h < 40) newPage()
    page!.drawLine({ start: { x: M, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 0.5, color: LINE })
    label.forEach((l, n) => page!.drawText(l, { x: M, y: y - n * 11, size, font: bold, color: NAVY }))
    cells.forEach((c, i) => c.forEach((l, n) => page!.drawText(l, { x: M + labelW + i * colW + 4, y: y - n * 11, size, font, color: rgb(0.1, 0.1, 0.15) })))
    y -= h
  }
  return doc.save()
}

export async function downloadComparisonPdf(cols: CompareColumn[], opts: { demo: boolean; subtitle?: string }) {
  const bytes = await buildComparisonPdf(cols, opts)
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'bcovered-pets-comparison.pdf'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
