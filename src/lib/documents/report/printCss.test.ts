import { describe, expect, it } from 'vitest'
import { buildPrintDocumentHtml, QUOTE_REPORT_PRINT_CSS } from './printCss'

describe('Smart Quote print document', () => {
  it('locks logo height so print cannot expand brand marks to intrinsic PNG size', () => {
    expect(QUOTE_REPORT_PRINT_CSS).toMatch(/img\.bcovered-mark/)
    expect(QUOTE_REPORT_PRINT_CSS).toMatch(/max-height:\s*40px/)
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
  })
})
