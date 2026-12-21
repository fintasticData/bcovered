import { describe, expect, it } from 'vitest'
import { buildPrintDocumentHtml, QUOTE_REPORT_PRINT_CSS } from './printCss'

describe('Smart Quote print document', () => {
  it('locks logo height and removes list bullets so print layout stays structured', () => {
    expect(QUOTE_REPORT_PRINT_CSS).toMatch(/img\.bcovered-mark/)
    expect(QUOTE_REPORT_PRINT_CSS).toMatch(/max-height:\s*40px/)
    expect(QUOTE_REPORT_PRINT_CSS).toMatch(/list-style:\s*none/)
    expect(QUOTE_REPORT_PRINT_CSS).toMatch(/sq-offer-table/)
  })

  it('builds a standalone HTML document containing the report markup', () => {
    const html = buildPrintDocumentHtml(
      '<article id="smart-quote-report"><h1>Test</h1></article>',
      'Quote QE246927',
    )
    expect(html).toContain('Quote QE246927')
    expect(html).toContain('id="smart-quote-report"')
    expect(html).toContain('Test')
    expect(html).toContain('@page')
    expect(html).toContain('sq-offer-table')
  })

  it('accepts a custom print stylesheet for other branded documents', () => {
    const html = buildPrintDocumentHtml('<article id="prospect-brief-report">Brief</article>', 'Brief', '#prospect-brief-report { color: #243665; }')
    expect(html).toContain('id="prospect-brief-report"')
    expect(html).toContain('#prospect-brief-report { color: #243665; }')
  })
})
