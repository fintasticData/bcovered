# QE integration review

**QE role:** External quotation provider only — not BCovered PAS, claims, or finance.  
**Live status:** **Locked** (`QE_LIVE_ENABLED` must be `true`). **Test mode:** available via broker quote UI when Edge secrets are set.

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
| Source flags | [`src/lib/quotes/sources.ts`](../../src/lib/quotes/sources.ts) | Demo / Manual / QE Test / QE Live (locked) |
| UI flow | [`src/broker/quotes/QuoteFlowPanel.tsx`](../../src/broker/quotes/QuoteFlowPanel.tsx) | Demo + Test wired; Live gated |
| Admin | [`src/broker/systems/QeIntegrationPanel.tsx`](../../src/broker/systems/QeIntegrationPanel.tsx) | `/broker/systems/integrations` |
| Comparison | [`src/broker/quotes/QeQuoteComparison.tsx`](../../src/broker/quotes/QeQuoteComparison.tsx) | Insurer, premium, excess, messages |
| Ava capabilities | capability registry | `qe.*` registered **disabled** / in_development |

Public `/migration/*` site stays enquiry-only and does **not** call QE.

---

## 3. Modes

| Mode | Calls QE? | Notes |
|---|---|---|
| Demo (`sample_fixed` / `sample_ai`) | No | Fictional SAMPLE premiums |
| Manual | No | Broker-typed offer |
| QE Test | Yes | Allowed on sample book; use QE-approved test records |
| QE Live | Yes when unlocked | Blocked for sample book; requires `QE_LIVE_ENABLED=true` |

---

## 4. Where to review

1. `/broker/quotes/sample-motor` — choose **QE · Test**
2. `/broker/systems/integrations` — credentials Yes/No, retrieve by request ID
3. Customer Area → person → Get quotes
4. `/migration` — must remain marketing / sample enquiry only

---

## 5. Still to confirm with QE

- Test vs production credentials  
- Insurers activated for B-Covered  
- Vehicle M&M lookup facility  
- Approved test customer details  
- Live connectivity (first authorised test quote)

Do not enable production quoting until those are confirmed.
