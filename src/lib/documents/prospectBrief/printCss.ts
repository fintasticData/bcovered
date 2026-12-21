/** Print CSS for the client Prospect Brief (self-contained — do not rely on Tailwind in the iframe). */
export const PROSPECT_BRIEF_PRINT_CSS = `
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

#prospect-brief-report {
  display: block;
  width: 100%;
  max-width: 190mm;
  margin: 0 auto;
  padding: 0;
  background: #fff;
  color: #243665;
}

#prospect-brief-report h1,
#prospect-brief-report h2,
#prospect-brief-report h3,
#prospect-brief-report p,
#prospect-brief-report ul,
#prospect-brief-report li {
  margin: 0;
  padding: 0;
}

#prospect-brief-report ul {
  list-style: none !important;
  margin: 0;
  padding: 0;
}

#prospect-brief-report img.bcovered-mark {
  display: block;
  height: 56px !important;
  max-height: 56px !important;
  width: auto !important;
  max-width: 120px !important;
  object-fit: contain !important;
}

#prospect-brief-report > header {
  background: #243665 !important;
  color: #fff !important;
  border-radius: 12px;
  padding: 18px 20px;
  margin-bottom: 14px;
  break-inside: avoid;
}

#prospect-brief-report .pb-eyebrow {
  color: #8BD8BD !important;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

#prospect-brief-report .pb-title {
  font-family: "Arial Narrow", Arial, Helvetica, sans-serif;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.15;
  margin-top: 12px !important;
  color: #fff !important;
}

#prospect-brief-report .pb-sub {
  margin-top: 6px !important;
  font-size: 13px;
  color: rgba(255,255,255,0.82) !important;
}

#prospect-brief-report .pb-meta {
  margin-top: 10px !important;
  font-size: 11px;
  color: #8BD8BD !important;
}

#prospect-brief-report .pb-section {
  border: 1px solid #e2e5e9;
  border-radius: 10px;
  padding: 12px 14px;
  margin: 0 0 10px;
  break-inside: avoid;
}

#prospect-brief-report .pb-section h2 {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #243665;
  margin-bottom: 6px !important;
}

#prospect-brief-report .pb-section p {
  font-size: 13px;
  color: #252525;
  line-height: 1.5;
}

#prospect-brief-report .pb-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

#prospect-brief-report .pb-chip {
  display: inline-block;
  background: #e8f8f2;
  color: #1e4d3f;
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 600;
}

#prospect-brief-report .pb-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 8px;
}

#prospect-brief-report .pb-fact {
  background: #f5f6f7;
  border-radius: 8px;
  padding: 8px 10px;
}

#prospect-brief-report .pb-fact span {
  display: block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #6b7280;
  margin-bottom: 2px;
}

#prospect-brief-report .pb-fact strong {
  font-size: 12px;
  font-weight: 600;
  color: #243665;
}

#prospect-brief-report .pb-comp {
  border-top: 1px solid #eef1f7;
  padding: 6px 0;
}

#prospect-brief-report .pb-comp:first-child { border-top: 0; padding-top: 0; }

#prospect-brief-report .pb-comp strong {
  display: block;
  font-size: 12px;
  color: #243665;
}

#prospect-brief-report .pb-comp span {
  font-size: 12px;
  color: #4b5563;
}

#prospect-brief-report .pb-points li {
  position: relative;
  padding-left: 14px;
  margin-bottom: 6px;
  font-size: 13px;
  color: #252525;
}

#prospect-brief-report .pb-points li::before {
  content: "";
  position: absolute;
  left: 0;
  top: 7px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #8BD8BD;
}

#prospect-brief-report footer {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 2px solid #8BD8BD;
  font-size: 10px;
  color: #6b7280;
  line-height: 1.4;
}

@media print {
  #prospect-brief-report { max-width: none; }
}
`
