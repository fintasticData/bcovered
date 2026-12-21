/**
 * Self-contained Smart Quote print stylesheet.
 * Must not rely on Tailwind — Vite injects utilities via JS, so print iframes
 * often lose flex/gap and collapse text into "BudgetLowestpremium…".
 */
export const QUOTE_REPORT_PRINT_CSS = `
@page {
  size: A4;
  margin: 12mm 14mm 16mm;
}

* { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  background: #fff;
  color: #243665;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 13px;
  line-height: 1.45;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

#smart-quote-report {
  display: block;
  width: 100%;
  max-width: 190mm;
  margin: 0 auto;
  padding: 0;
  background: #fff;
  color: #243665;
}

#smart-quote-report .screen-only { display: none !important; }

#smart-quote-report h1,
#smart-quote-report h2,
#smart-quote-report h3,
#smart-quote-report p,
#smart-quote-report ul,
#smart-quote-report li,
#smart-quote-report dl,
#smart-quote-report dt,
#smart-quote-report dd {
  margin: 0;
  padding: 0;
}

#smart-quote-report ul {
  list-style: none !important;
  margin: 0;
  padding: 0;
}

#smart-quote-report li {
  list-style: none !important;
}

#smart-quote-report img.bcovered-mark {
  display: block;
  height: 40px !important;
  max-height: 40px !important;
  width: auto !important;
  max-width: 160px !important;
  object-fit: contain !important;
}

#smart-quote-report img.insurer-mark-img {
  display: block;
  max-height: 28px !important;
  max-width: 88px !important;
  width: auto !important;
  height: auto !important;
  object-fit: contain !important;
}

/* Header */
#smart-quote-report > header,
#smart-quote-report header.summary-block {
  display: block;
  background: #243665 !important;
  color: #fff !important;
  border-radius: 12px;
  padding: 18px 20px;
  margin-bottom: 14px;
  break-inside: avoid;
  page-break-inside: avoid;
}

#smart-quote-report header .sq-header-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

#smart-quote-report header .sq-eyebrow {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #8BD8BD !important;
}

#smart-quote-report header h1 {
  font-family: "Arial Narrow", Arial, Helvetica, sans-serif;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.15;
  color: #fff !important;
  margin: 0 0 6px;
}

#smart-quote-report header .sq-sub {
  color: rgba(255,255,255,0.85) !important;
  font-size: 13px;
  margin: 0 0 8px;
}

#smart-quote-report header .sq-meta {
  color: #8BD8BD !important;
  font-size: 11px;
}

#smart-quote-report .bcovered-mark-chip {
  display: inline-flex;
  background: #fff;
  border-radius: 6px;
  padding: 4px 8px;
}

/* Sections */
#smart-quote-report > * + * ,
#smart-quote-report section + section,
#smart-quote-report .asset-profile,
#smart-quote-report .sq-metrics,
#smart-quote-report .sq-offers,
#smart-quote-report .sq-insight,
#smart-quote-report .sq-details,
#smart-quote-report .sq-broker {
  margin-top: 14px;
}

#smart-quote-report .section-heading,
#smart-quote-report h2 {
  font-size: 14px;
  font-weight: 700;
  color: #243665;
  margin: 0 0 8px;
}

#smart-quote-report .asset-profile {
  border: 1px solid #E2E5E9;
  border-radius: 12px;
  background: #F5F6F7;
  padding: 12px 14px;
  break-inside: avoid;
  page-break-inside: avoid;
}

#smart-quote-report .asset-profile .sq-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #6B7280;
  margin-bottom: 4px;
}

#smart-quote-report .asset-profile .sq-vehicle {
  font-size: 15px;
  font-weight: 700;
  color: #243665;
}

/* Metrics */
#smart-quote-report .sq-metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

#smart-quote-report .metric-card {
  border: 1px solid #E2E5E9;
  border-radius: 12px;
  background: #fff;
  padding: 10px 12px;
  break-inside: avoid;
  page-break-inside: avoid;
}

#smart-quote-report .metric-card .sq-label {
  display: block;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #6B7280;
  margin-bottom: 4px;
}

#smart-quote-report .metric-card .sq-value {
  display: block;
  font-family: "Arial Narrow", Arial, Helvetica, sans-serif;
  font-size: 20px;
  font-weight: 700;
  color: #243665;
}

#smart-quote-report .metric-card .sq-value.is-accent {
  color: #15803D;
}

/* Offer rows — table layout so print never concatenates labels */
#smart-quote-report .sq-offers {
  display: block;
}

#smart-quote-report .sq-offer-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 8px;
}

#smart-quote-report .sq-offer-table th {
  text-align: left;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #6B7280;
  border-bottom: 2px solid #8BD8BD;
  padding: 6px 8px;
}

#smart-quote-report .sq-offer-table td {
  border-bottom: 1px solid #E2E5E9;
  padding: 10px 8px;
  vertical-align: middle;
  font-size: 13px;
  color: #243665;
}

#smart-quote-report .sq-offer-insurer {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
}

#smart-quote-report .sq-offer-insurer .sq-badge {
  display: inline-block;
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  background: #ECFDF5;
  color: #166534;
  font-size: 10px;
  font-weight: 700;
}

#smart-quote-report .sq-offer-premium {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

#smart-quote-report .sq-offer-premium .sq-unit {
  display: inline;
  margin-left: 4px;
  font-size: 11px;
  font-weight: 400;
  color: #6B7280;
}

#smart-quote-report .sq-offer-excess {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

#smart-quote-report .sq-bar {
  display: block;
  height: 6px;
  margin-top: 6px;
  border-radius: 999px;
  background: #E5E7EB;
  overflow: hidden;
}

#smart-quote-report .sq-bar > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: #243665;
}

#smart-quote-report .sq-bar > span.is-lowest {
  background: #8BD8BD;
}

#smart-quote-report .insurer-card,
#smart-quote-report tr.sq-offer-row {
  break-inside: avoid;
  page-break-inside: avoid;
}

#smart-quote-report .sq-insight,
#smart-quote-report .sq-broker {
  border: 1px solid #E2E5E9;
  border-radius: 12px;
  background: #F5F6F7;
  padding: 12px 14px;
}

#smart-quote-report .sq-insight p,
#smart-quote-report .sq-broker p {
  margin: 6px 0 0;
  font-size: 13px;
}

#smart-quote-report .sq-details dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 16px;
  margin-top: 8px;
}

#smart-quote-report .sq-details dt {
  font-size: 11px;
  color: #6B7280;
}

#smart-quote-report .sq-details dd {
  font-size: 13px;
  font-weight: 600;
  color: #243665;
  margin: 0;
}

#smart-quote-report footer {
  margin-top: 18px;
  padding-top: 8px;
  border-top: 1px solid #E2E5E9;
  font-size: 10px;
  color: #6B7280;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

#smart-quote-report .unquoted-banner {
  margin-top: 10px;
  border: 1px solid #E2E5E9;
  border-radius: 12px;
  background: #F5F6F7;
  padding: 10px 12px;
  break-inside: avoid;
}

@media print {
  html, body {
    background: #fff !important;
  }
  #smart-quote-report {
    max-width: none;
  }
}
`

function collectParentStyles(): string {
  if (typeof document === 'undefined') return ''
  const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((node) => (node as HTMLLinkElement).href)
    .filter(Boolean)
    .map((href) => `<link rel="stylesheet" href="${href}">`)
    .join('\n')
  // Vite injects Tailwind as <style> tags — copy them so utilities survive print.
  const inline = Array.from(document.querySelectorAll('style'))
    .map((node) => node.textContent ?? '')
    .filter((text) => text.trim().length > 0)
    .map((text) => `<style>${text}</style>`)
    .join('\n')
  return `${links}\n${inline}`
}

/** Build a standalone HTML document used only for printing (avoids modal overflow clipping). */
export function buildPrintDocumentHtml(
  reportOuterHtml: string,
  title: string,
  reportCss: string = QUOTE_REPORT_PRINT_CSS,
): string {
  const stylesheets = collectParentStyles()
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

  return `<!DOCTYPE html>
<html lang="en-ZA">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  ${stylesheets}
  <style>${reportCss}</style>
</head>
<body>
  ${reportOuterHtml}
</body>
</html>`
}

/** Open an isolated print document so modal/layout CSS cannot clip or collapse layout. */
export async function printHtmlReport(
  reportEl: HTMLElement,
  title: string,
  reportCss: string = QUOTE_REPORT_PRINT_CSS,
): Promise<void> {
  const html = buildPrintDocumentHtml(reportEl.outerHTML, title, reportCss)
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
  window.setTimeout(() => frame.remove(), 1500)
}

/** @deprecated Prefer printHtmlReport — kept for Smart Quote call sites. */
export async function printSmartQuoteReport(reportEl: HTMLElement, title: string): Promise<void> {
  return printHtmlReport(reportEl, title, QUOTE_REPORT_PRINT_CSS)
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
