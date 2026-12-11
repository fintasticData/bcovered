/** Screen + print rules for Smart Quote HTML reports (A4). */
export const QUOTE_REPORT_PRINT_CSS = `
#smart-quote-report img.bcovered-mark {
  height: 40px !important;
  max-height: 40px !important;
  width: auto !important;
  max-width: 160px !important;
  object-fit: contain !important;
}

#smart-quote-report img.insurer-mark-img {
  max-height: 36px !important;
  max-width: 96px !important;
  width: auto !important;
  height: auto !important;
  object-fit: contain !important;
}

@page {
  size: A4;
  margin: 12mm 14mm 16mm;
}

@media print {
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  body * {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  #smart-quote-report {
    display: block !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    background: #fff !important;
    color: #243665 !important;
  }

  #smart-quote-report .screen-only {
    display: none !important;
  }

  /* Keep small offer rows together; allow large sections to split across pages */
  #smart-quote-report .insurer-card,
  #smart-quote-report .asset-profile,
  #smart-quote-report .metric-card {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  #smart-quote-report .section-heading {
    break-after: avoid;
    page-break-after: avoid;
  }

  #smart-quote-report thead {
    display: table-header-group;
  }

  #smart-quote-report header {
    break-inside: avoid;
    page-break-inside: avoid;
  }
}
`

/** Build a standalone HTML document used only for printing (avoids modal overflow clipping). */
export function buildPrintDocumentHtml(reportOuterHtml: string, title: string): string {
  const stylesheets =
    typeof document === 'undefined'
      ? ''
      : Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
          .map((node) => (node as HTMLLinkElement).href)
          .filter(Boolean)
          .map((href) => `<link rel="stylesheet" href="${href}">`)
          .join('\n')

  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

  return `<!DOCTYPE html>
<html lang="en-ZA">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  ${stylesheets}
  <style>${QUOTE_REPORT_PRINT_CSS}</style>
</head>
<body style="margin:0;padding:16px;background:#fff;">
  ${reportOuterHtml}
</body>
</html>`
}

/** Open an isolated print document so modal/layout CSS cannot clip to one page. */
export async function printSmartQuoteReport(reportEl: HTMLElement, title: string): Promise<void> {
  const html = buildPrintDocumentHtml(reportEl.outerHTML, title)
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;'
  document.body.appendChild(frame)

  const win = frame.contentWindow
  const doc = frame.contentDocument
  if (!win || !doc) {
    frame.remove()
    throw new Error('Could not open print frame')
  }

  doc.open()
  doc.write(html)
  doc.close()

  await waitForPrintAssets(doc)
  win.focus()
  win.print()
  // Delay removal so the browser can snapshot the frame
  window.setTimeout(() => frame.remove(), 1000)
}

function waitForPrintAssets(doc: Document): Promise<void> {
  const images = Array.from(doc.images)
  const pending = images.map(
    (img) =>
      new Promise<void>((resolve) => {
        if (img.complete) {
          resolve()
          return
        }
        img.addEventListener('load', () => resolve(), { once: true })
        img.addEventListener('error', () => resolve(), { once: true })
      }),
  )
  return Promise.race([
    Promise.all(pending).then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
  ])
}
