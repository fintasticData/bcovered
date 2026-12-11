# QE integration review

**QE role:** External quotation provider only — not BCovered PAS, claims, or finance.  
**Live status:** **Unlocked** by default (set `QE_LIVE_ENABLED=false` to re-lock). Still requires **Live book** category — sample book cannot call Live. **Test mode:** available via broker quote UI when Edge secrets are set.

Related: [END_TO_END_PLATFORM_AUDIT.md](./END_TO_END_PLATFORM_AUDIT.md) · `src/lib/qe/*` · `src/lib/quotes/*`

---

## 1. Documented API (target)

Per Master Brief / QE External Quote docs:

| Item | Expected |
|---|---|
| Auth | Partner base URL + `X-Api-Key` (**server-side only**) |
| Submit | `POST {partner}/QE/api/v1/request/external/generate` |
| Result | `GET {partner}/QE/api/v1/request/external/result/{requestID}` |
| Mode | Asynchronous — poll until complete |
| Lines | Personal lines and Business Motor in **separate** requests |
| Scope | Do not assume all commercial classes |
| Business Motor | Types + hold rules in [`src/lib/qe/businessMotor.ts`](../../src/lib/qe/businessMotor.ts) — **live gated** (`VITE_QE_BUSINESS_MOTOR_LIVE`). Use `businessVehicles`, coverType A/B/C, `averageKms` bands; never map odometer → averageKms. Fleet UI: `/migration/business/fleet` |

Secrets (names only): `QE_API_URL`, `QE_API_KEY`, optional `QE_LIVE_ENABLED`.

---

## 2. What exists in code

| Asset | Path | Role |
|---|---|---|
| Edge proxy | [`supabase/functions/qe-proxy`](../../supabase/functions/qe-proxy) | validate / generate / result / health |
| Client API | [`src/lib/qe/api.ts`](../../src/lib/qe/api.ts) | Browser → Edge only; never sees the key |
| Persistence | `qe_external_requests` + RPCs | requestID, poll state, sanitised payloads |
| Types (motor subset) | [`src/lib/qe/types.ts`](../../src/lib/qe/types.ts) | Request/response shapes |
| Sample generator | [`src/lib/qe/sampleQuotes.ts`](../../src/lib/qe/sampleQuotes.ts) | Deterministic fictional insurers (Demo) |
| Source flags | [`src/lib/quotes/sources.ts`](../../src/lib/quotes/sources.ts) | Demo / Manual / QE Test / QE Live (UI unlocked) |
| UI flow | [`src/broker/quotes/QuoteFlowPanel.tsx`](../../src/broker/quotes/QuoteFlowPanel.tsx) | Demo + Test + Live (Live book only) |
| Ava Quotes | [`/migration/ava/quotes`](../../src/pages/migration/ava/AvaQuotesPage.tsx) | Chat fill + optional form; Live when Live book |
| Admin | [`src/broker/systems/QeIntegrationPanel.tsx`](../../src/broker/systems/QeIntegrationPanel.tsx) | `/broker/systems/integrations` |
| Comparison | [`src/broker/quotes/QeQuoteComparison.tsx`](../../src/broker/quotes/QeQuoteComparison.tsx) | Insurer, premium, excess, messages |
| Quote pack PDF | [`src/lib/documents/pdf.ts`](../../src/lib/documents/pdf.ts) `buildQeQuoteComparisonPdf` | Classic compact pack (shared model; customer docs omit config warnings) |
| Smart Quote HTML | [`src/lib/documents/report/`](../../src/lib/documents/report/) | Executive / Fintastic / Classic / Quick Quote preview + print CSS |
| Presentation model | [`src/lib/documents/qeQuoteMapping.ts`](../../src/lib/documents/qeQuoteMapping.ts) | Sort, unquoted reasons, deltas, metrics, bars — one map for screen + packs |
| Review guide | [`SMART_QUOTE_REVIEW.md`](./SMART_QUOTE_REVIEW.md) | Where to click after P0–P2 |
| QE246927 fixture | [`src/data/qe/qe246927Reference.ts`](../../src/data/qe/qe246927Reference.ts) | Anonymised DoD reference (figures at quotation time only) |
| Ava capabilities | capability registry | `qe.*` registered **disabled** / in_development |

Public `/migration/*` site stays enquiry-only and does **not** call QE.

---

## 3. Modes

| Mode | Calls QE? | Notes |
|---|---|---|
| Demo (`sample_fixed` / `sample_ai`) | No | Fictional SAMPLE premiums |
| Manual | No | Broker-typed offer |
| QE Test | Yes | Allowed on sample book; use QE-approved test records |
| QE Live | Yes (default unlocked) | Blocked for sample book; re-lock with `QE_LIVE_ENABLED=false` |

---

## 4. Where to review

1. `/broker/quotes/sample-motor` — choose **QE · Test** (or Demo) → results → **Download quote pack**
2. `/broker/systems/integrations` — credentials Yes/No, retrieve by request ID
3. Customer Area → person → Get quotes
4. Routes → Prepare motor quotes → Compare → **Download quote pack**
5. `/migration` — must remain marketing / sample enquiry only

---

## 5. Approved QE · Test case (Shareen)

Use **Load Shareen QE test** on `/broker/quotes/sample-motor` (QE · Test). Fixture: [`src/data/qe/shareenQeTestRequest.ts`](../../src/data/qe/shareenQeTestRequest.ts).

| Field | Value |
|---|---|
| Client | Shareen Boughan · ID `9107160028084` |
| Vehicle | 2013 · M&M `32105040` · White · Comprehensive |
| Night / risk address | 1 Stoneridge drive, **Greenstone Hill**, **1609** |

**Do not** pair Greenstone Hill with postal `3629` (Westville) — QE returns **QR037** (night parking suburb/postal invalid). Prefer suburb typeahead so postal is filled from the catalog. Fictional Lerato ID often fails ITC scoring.

`POST …/external/generate` accepts only the **thin** payload (policyholder + licence/noClaim + vehicle mead/year/colour/cover). Extra portal fields caused ASP.NET **400 One or more validation errors occurred**. Client + `qe-proxy` strip via `toQeExternalGenerateRequest` / `thinExternalRequest`.

## 6. Still to confirm with QE

- Test vs production credentials  
- Insurers activated for B-Covered  
- Vehicle M&M lookup facility / parking **option codes** (labels vs codes)  
- Live connectivity (first authorised test quote)

Do not enable production quoting until those are confirmed.
