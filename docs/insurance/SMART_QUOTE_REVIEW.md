# Fintastic Smart Quote — where to review (P0–P2)

## What shipped

| Phase | Outcome |
|---|---|
| P0 | Customer PDF no longer prints FSP/config warnings; ASCII separators; tighter pagination; download CTAs show `QE{requestID}` |
| P1 | Shared report model (`metrics`, annualised, bars, sections) + React `QuoteReportDocument` with print CSS |
| P2 | Styles: Classic, Executive (default), Fintastic, Quick Quote + Prepare quote pack panel |

PDF tech: Classic automated download still uses `pdf-lib`. Styled packs use HTML preview + browser **Print / Save PDF**.

## Review screens

1. **Broker sample motor** — `/broker/quotes/sample-motor`  
   Run Demo or **Preview QE246927 reference** → results → **Export quote pack · QE…** → switch styles → Print / Save PDF.  
   Classic PDF button still downloads the compact pack for the same `requestID`.

2. **Routes** — Broker Routes → Prepare motor quotes → Compare → **Export quote pack**.

3. **Ava Quotes** — `/migration/ava/quotes` → generate or preview → chat card **Export · QE…**.

4. **Electronic Classic vs Fintastic** — same results screen; workspace `ViewModeToggle` is independent of document style.

5. **Brand** — `/broker/admin/design-system` (Cello `#243665`, Vista `#8BD8BD`).

## Acceptance checks

- Electronic comparison and Export preview show the same `QE{requestID}`.
- Customer Classic PDF text does not contain `Broker configuration incomplete`.
- Executive first page: headline, vehicle, three metrics, premium bars.
- Fintastic: insurer offer cards with annualised / excess / Sasria.
- Disclosures cannot be unchecked in Prepare quote pack.
- Missing `insurerImage` falls back to initials (no broken image).
