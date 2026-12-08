# Implementation backlog

Priorities from Phase 0 audit. **No implementation in Phase 0** — approve before schema/code changes.

Related: [END_TO_END_PLATFORM_AUDIT.md](./END_TO_END_PLATFORM_AUDIT.md)

---

## P0 — Critical (Journey A + data integrity)

| ID | Item | Why | Touch points |
|---|---|---|---|
| P0-1 | Customer quote → broker intake | Dead-end `customer_quote_requests` | `customer_page_request_quote`, `broker_workboard_list`, Customer Area queue UI |
| P0-2 | Persist sample/manual quote results | Comparison lost on refresh; `quotes` empty | QuoteFlowPanel, new persist RPC/table or offer draft |
| P0-3 | Link offer/sale → `pc_file_policy` + **existing** `insured_items` | Stops duplicates; closes sale→policy | `pc_file_policy`, `sales_record_sale`, Route `policySetup` |
| P0-4 | On file policy: premium rate + due txn + commission earn | Financial integrity | `pc_record_premium_rate`, `pc_record_policy_transaction`, `bf_post_earning` |
| P0-5 | Renewal foundation | Demo renewals are not operational | `policies.expiry_date`/`renewal_date` (approved DDL), replace `RENEWAL_DEMO`, complete confirm RPC |
| P0-6 | Workboard honesty | Silent demo fallback misleads | `workboardApi.ts`, `broker_workboard_list` sources (quotes/renewals) |
| P0-7 | RPC/journey tests | No automated `pc_*` / `customer_page_*` / `bf_*` coverage | `supabase/tests/`, vitest mocks |

### Locked sequence (first implementation sprint)

1. P0-1 quote intake bridge  
2. P0-3 offer/sale → policy + existing item  
3. P0-4 premium + commission on file  
4. P0-2 persist quotes (can parallel with 1 after intake contract)  
5. P0-5 renewal foundation  
6. P0-6 workboard sources + error surfacing  
7. P0-7 tests throughout  

---

## P1 — Required for complete operational lifecycle

| ID | Item | Touch points |
|---|---|---|
| P1-1 | Cancellation confirm → policy status + history | `pc_create_cancellation`, confirm path |
| P1-2 | Customer decision states (accept/decline/expire) on quotes | `customer_quote_requests`, portal proposal on Stack A |
| P1-3 | Broader endorsements beyond vehicle replacement | service requests + versions |
| P1-4 | Seed `customer_documents` for demo Journey A | seed migration |
| P1-5 | Claim booking single source of truth (DB) | drop localStorage primacy |
| P1-6 | Harden `supabaseRoutePort` persist + tests | `src/routes/port.ts` |
| P1-7 | Expand Russ/Ava tools (renewal prep, docs classify) with approve→execute | `bcovered-mcp`, planner |
| P1-8 | Tenant isolation automated tests | SQL RLS |
| P1-9 | Explicit quote consent capture | consents + quote request |
| P1-10 | Label / de-emphasise Stack B personal lines vs `/broker/policies` | nav copy |
| P1-11 | QE server adapter design + sandbox (keys approved) | Edge/API; see QE review |

---

## P2 — Efficiency, automation, UX

| ID | Item |
|---|---|
| P2-1 | Bulk actions on customers/policies/renewals with preview + audit |
| P2-2 | Premium insurer statement import + match |
| P2-3 | Portfolio / renewal / commission PDF packs saved to `customer_documents` |
| P2-4 | Unify lead models (local leads → sales/enquiry) |
| P2-5 | Commercial asset → policy item linkage |
| P2-6 | Valuation write UX for personal items |
| P2-7 | Document version history UX |
| P2-8 | Regenerate Systems live schema snapshot |
| P2-9 | Migration file numbering hygiene going forward |
| P2-10 | Cross-post rules claim settlement ↔ books (if product requires) |

---

## P3 — Advanced intelligence and visualisation

| ID | Item |
|---|---|
| P3-1 | Trix / asset map / journey views strictly over same records |
| P3-2 | Live QE production + polling worker + decline analytics |
| P3-3 | Premium collection gateway (only if authorised) |
| P3-4 | Customer concierge depth + branch-scoped business users |
| P3-5 | Advanced management reporting (GWP, retention, broker scorecards) |
| P3-6 | Document intelligence extraction with mandatory human confirm |

---

## Explicit non-goals (near term)

- Rebuild claims, Routes engine, or document register  
- Enable live QE in the browser  
- Create duplicate customer/policy/claim/document tables  
- Destructive migrations without review  
- Treat quotation acceptance as policy issuance  

---

## Suggested DDL (implementation sprint only — not applied)

```sql
alter table public.policies
  add column if not exists expiry_date date,
  add column if not exists renewal_date date;
```

New migration file under [`supabase/migrations/`](../../supabase/migrations/) with a **new unique** number (avoid collided 0068–0081 style duplicates).

---

## Where to review after each P0 item

| Item | Review |
|---|---|
| P0-1 | `/my?tab=quotes` → broker workboard / Customer Area |
| P0-3 | Sale → `/broker/routes` file policy → same item on `/my` |
| P0-4 | Policy Rates/Transactions + `/broker/financials` |
| P0-5 | `/broker/renewals` shows real policies |
| P0-6 | Live category workboard without silent demo |
| P0-7 | CI / `npm test` + supabase SQL tests |
