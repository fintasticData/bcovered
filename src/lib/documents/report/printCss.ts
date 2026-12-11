/** Shared print rules for Smart Quote HTML reports (A4). */
export const QUOTE_REPORT_PRINT_CSS = `
@page {
  size: A4;
  margin: 12mm 14mm 16mm;
}

@media print {
  /*
   * Modal hosts use fixed + overflow:hidden + max-height, which clips to one
   * viewport page. Reset the tree while printing the Smart Quote document.
   */
  html,
  body,
  body.smart-quote-printing,
  body.smart-quote-printing * {
    overflow: visible !important;
    height: auto !important;
    max-height: none !important;
  }

  body.smart-quote-printing {
    background: #fff !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  body.smart-quote-printing * {
    visibility: hidden !important;
  }

  body.smart-quote-printing #smart-quote-report,
  body.smart-quote-printing #smart-quote-report * {
    visibility: visible !important;
  }

  body.smart-quote-printing .screen-only,
  body.smart-quote-printing .smart-quote-print-chrome {
    display: none !important;
    visibility: hidden !important;
  }

  body.smart-quote-printing .smart-quote-print-host,
  body.smart-quote-printing .smart-quote-print-host * {
    position: static !important;
    inset: auto !important;
    transform: none !important;
    box-shadow: none !important;
    background: transparent !important;
  }

  /* Unclip common app shells (sidebar layouts, drawers) while printing */
  body.smart-quote-printing #root,
  body.smart-quote-printing #root > *,
  body.smart-quote-printing main,
  body.smart-quote-printing .scroll-area {
    overflow: visible !important;
    height: auto !important;
    max-height: none !important;
    position: static !important;
  }

  body.smart-quote-printing #smart-quote-report {
    display: block !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    background: #fff !important;
    color: #243665 !important;
  }

  body.smart-quote-printing #smart-quote-report .insurer-card,
  body.smart-quote-printing #smart-quote-report .summary-block,
  body.smart-quote-printing #smart-quote-report .asset-profile {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  body.smart-quote-printing #smart-quote-report .section-heading {
    break-after: avoid;
    page-break-after: avoid;
  }

  body.smart-quote-printing #smart-quote-report thead {
    display: table-header-group;
  }

  body.smart-quote-printing #smart-quote-report header.summary-block {
    /* Tall hero may span; allow split rather than clipping the pack */
    break-inside: auto;
    page-break-inside: auto;
  }

  body {
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
}
`
