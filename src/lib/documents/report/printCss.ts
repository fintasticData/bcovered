/** Shared print rules for Smart Quote HTML reports (A4). */
export const QUOTE_REPORT_PRINT_CSS = `
@page {
  size: A4;
  margin: 12mm 14mm 16mm;
}

@media print {
  body * { visibility: hidden !important; }
  #smart-quote-report, #smart-quote-report * { visibility: visible !important; }
  #smart-quote-report {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    max-width: none !important;
    padding: 0 !important;
    margin: 0 !important;
    box-shadow: none !important;
    background: #fff !important;
    color: #243665 !important;
  }
  #smart-quote-report .screen-only { display: none !important; }
  #smart-quote-report .insurer-card,
  #smart-quote-report .summary-block,
  #smart-quote-report .asset-profile {
    break-inside: avoid;
  }
  #smart-quote-report .section-heading {
    break-after: avoid;
  }
  #smart-quote-report thead {
    display: table-header-group;
  }
  body {
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
}
`
