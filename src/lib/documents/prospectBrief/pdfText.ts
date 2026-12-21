import type { PDFFont } from 'pdf-lib'

/** Helvetica (WinAnsi) cannot encode em dashes / NBSP — map to ASCII before draw. */
export function pdfSafe(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[—–−]/g, '-')
    .replace(/[·•∙]/g, '|')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '-')
}

export function wrapPdfText(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}
