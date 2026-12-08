# End-to-end insurance platform audit

**Project:** BCovered (`cgwgmzpcrvimoqaxgoop`)  
**Date:** 2026-11-23  
**Method:** Code inventory + Supabase MCP verification (`list_migrations`, `list_tables`, targeted SQL)  
**Scope:** Short-term personal and commercial lines operating platform  
**Related:** [policy-claims-handover.md](../policy-claims-handover.md)

Status key: **Working** | **Partial** | **UI Only** | **Backend Only** | **Broken** | **Missing** | **Not Verified**

Statuses below are **code + schema evidence**. Runtime UI walkthroughs of every screen were not executed in this pass; sample seed rows were confirmed present in the live DB.

---

## 1. Architecture map — dual stacks

| Stack | Entry points | Persistence | Role |
|---|---|---|---|
| **A — Supabase RPC** | `src/copilot/policyClaimsApi.ts`, `salesApi.ts`, `brokerFinancialsApi.ts`, `src/api/customerPage.ts`, `businessPage.ts`, `src/lib/documents/api.ts`, `broker/workboard/workboardApi.ts` | Postgres + Storage (RLS, `data_category`) | Authoritative short-term journey: customers, items, policies, claims, docs, commissions |
| **B — Local browser** | `src/server/api.ts` → `db/store.ts` (+ commercial/life/controls APIs) | `localStorage` (+ optional sync for a subset of modules) | Assist, leads/quotes (legacy), approvals/jobs, personal lines page, life/funds/controls, Risk Twin |

Do not treat Stack B personal-lines or portal-proposal pages as the production PAS. Connect Journey A on Stack A only.

```mermaid
flowchart TB
  subgraph stackA [Stack_A_Supabase]
    CustArea[Customer_Area_sales]
    MyPage[My_Page_customer_page]
    Policies[pc_policies_claims]
    Docs[customer_documents]
    Fin[bf_financials]
  end
  subgraph stackB [Stack_B_Local]
    Leads[Leads_Quotes]
    Personal[Personal_lines_page]
    Assist[Assist_Chat]
    Life[Life_Controls_Funds]
  end
  BrokerUI[Broker_and_customer_UI] --> stackA
  BrokerUI --> stackB
```

### Live DB snapshot (verified 2026-11-23)

| Object | Rows / note |
|---|---|
| `organisations` | 9 |
| `persons` | 153 |
| `policies` | 26 |
| `policy_cover` | 12 |
| `insured_items` | 22 |
| `claims` | 9 |
| `customer_quote_requests` | 3 |
| `sales_offers` / `sales_records` | 5 / 4 |
| `policy_premium_rates` / `policy_transactions` | 5 / 3 |
| `commission_earnings` | 2 |
| `customer_documents` | **0** (schema + RPCs applied; no sample docs yet) |
| `quotes` / `quote_options` | **0** (legacy tables unused by sample motor UI) |
| `policies` columns | Has `inception_date`, `anniversary_month`, `premium_amount` — **no `expiry_date` / `renewal_date`** |

Migrations through `customer_documents`, `workboard_live_wire`, and `claim_amount_claimed_in_rpcs` are applied. Repo file numbers collide in several places (0020, 0068–0075, 0081); applied history uses unique version timestamps — treat collisions as hygiene risk, not as “missing apply”.

---

## 2. Capability matrix

Each row: route · components · API · tables · behaviour · gaps · severity · action · verify.

### 2.1 Customers and brokerage

| Capability | Status | Route / UI | API / RPC | Tables | Current behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Broker Customer Area | Working | `/broker/customers`, `/broker/book` | `sales_client_record`, `sales_book_grid`, `ensure_client_profile` | `persons`, `customers`, `sales_*` | Person-first client record with offers/comms | Unify with local `customers` mental model | P2 | Reuse sales book; avoid second customer entity | Demo CL-S1001 |
| Multi-brokerage / tenant | Partial | `/brokers/*`, settings | `sales_setup_workspace`, `switch_workspace` | `organisations`, memberships | RLS + `tenant_id` / `data_category` | Full onboarding still partly local | P1 | Keep RLS; sync onboarding carefully | Two orgs isolation test |
| Lead as lifecycle stage | Partial | `/broker/leads` (local) + sales enquiries | Local leads + `sales_capture_enquiry` | `leads`, `sales_enquiries` | Dual lead models | One lifecycle classification | P1 | Prefer sales/enquiry + person; deprecate duplicate | Create enquiry → person |

### 2.2 Assets / risk register

| Capability | Status | Route / UI | API / RPC | Tables | Behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Personal items | Partial | `/my`, Your Page | `customer_page_request_item`, `customer_page_get` | `insured_items` | Add item → `awaiting_cover` | Promote to covered on policy file | P0 | Link file-policy to existing item | Add item → file policy → same id |
| Cover status vocabulary | Partial | Item cards / asset map | Item details JSON | `insured_items.details` | Some statuses in UI | Full register states not enforced | P1 | Shared status enum | Status transitions |
| Commercial assets | Partial | `/my/business`, commercial | `business_page_get`, local commercial | `commercial_assets`, valuations | Local + some Supabase | Not insurer-bound | P2 | Keep; connect later to policy items | Business page assets |
| Valuations history | Partial | Values & payments | valuations tables | `insured_item_valuations` (0 rows), commercial valuations | Schema exists | Little UI write path | P2 | Wire valuation writes | Insert valuation |

### 2.3 Quotations / QE

| Capability | Status | Route / UI | API / RPC | Tables | Behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Sample motor comparison | Partial | `/broker/quotes/sample-motor` | Client sample/fal only | None persisted | Comparison in component state | Persist + link to offer/item | P0 | Persist sample/manual results | Generate → refresh → still there |
| Live QE API | Missing | Source `live` disabled | — | — | `isQuoteSourceEnabled` excludes live | Server adapter, keys, poll | P1 | Server-side only when approved | Partner sandbox |
| Customer quote request | Broken | `/my?tab=quotes` | `customer_page_request_quote` | `customer_quote_requests` | Inserts `submitted`; 3 rows live | No broker intake; `released_quote_id` never set | P0 | Bridge to workboard/lead | Request → appears for broker |
| Manual offer | Working | Client record / QeOfferDialog | `sales_create_offer` … `sales_record_sale` | `sales_offers`, `sales_records` | Offer → sent → accept → sale | Sale ≠ policy; no item ids on offer | P0 | Link sale → file policy + item | Offer → sale → policy |

### 2.4 Policies and servicing

| Capability | Status | Route / UI | API / RPC | Tables | Behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Policy queue / detail | Working | `/broker/policies`, `/:id` | `pc_list_policy_covers`, `pc_policy_detail` | `policies`, `policy_cover`, versions | Tabs: overview, schedule, rates, txns, claims, docs | — | — | Reuse | PRO-MV-220145 |
| File policy (Route) | Partial | `/broker/routes` policy setup | `pc_file_policy`, `pc_sync_cover_confirmation` | policies, versions, items | Creates policy + **new** insured item | Existing item param; premium rate/commission | P0 | Extend `pc_file_policy` | File without duplicating item |
| Vehicle replacement | Working | Service requests | `pc_create/confirm_vehicle_replacement` | versions, rates | New version + premium rate | Broader endorsements | P1 | Reuse pattern for other changes | Replacement walkthrough |
| Endorsement confirm | Working | Service request detail | `pc_confirm_endorsement` | `policy_endorsements`, versions | Creates version | — | P1 | Reuse | Endorsement route |
| Renewal UI | UI Only | `/broker/renewals` | None | — | `RENEWAL_DEMO` static | Live queue from policies | P0 | Replace demo with RPC list | Open renewals — must show real policies |
| Renewal RPC | Partial | Route `policy_renew` | `pc_create_renewal` | `policy_service_requests` | Inserts request only | No term rollover; no status change | P0 | Complete renewal confirm | Renew → new term/version |
| Cancellation | Partial | Route `policy_cancel` | `pc_create_cancellation` | service requests | Request only | Policy status never cancelled | P1 | Confirm → status + history | Cancel → policy cancelled |
| Parallel personal lines | Partial | `/broker/personal` | Local shortTermApi | local policies | Separate dataset | Confusion with `/broker/policies` | P2 | Label Stack B; prefer Stack A | Compare both pages |

### 2.5 Claims

| Capability | Status | Route / UI | API / RPC | Tables | Behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Broker claims lifecycle | Working | `/broker/claims*` | `pc_create/transition/decision/transaction` | `claims`, events, evidence, txns | Strongest module; manual insurer steps | Auto insurer API | — | Reuse; extend carefully | CLM-S1001/1002/1006/1007 |
| Customer claim | Working | `/my` claims, `/my/claims/new` | `pc_customer_create_claim` | claims + photos | Creates claim + alerts | — | — | Reuse | Customer report |
| Cover on loss date | Working | Claim intake | `pc_resolve_policy_version` + client helper | versions | Excess/version as-of loss | — | — | Reuse | 28 Oct vs 1 Nov |
| Claim ↔ premium/commission | Missing | — | — | Separate ledgers | Settlements not in policy/bf books | Cross-ledger rules | P2 | Explicit design later | Settlement → books |
| Booking dual-write | Partial | Claim detail | `pc_confirm_claim_booking` + localStorage | service_jobs + browser | Can diverge | Single source of truth | P1 | Prefer DB; drop local as primary | Confirm booking on two browsers |

### 2.6 Documents

| Capability | Status | Route / UI | API / RPC | Tables / storage | Behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Shared document register | Working | Panels on client/policy/claim/`/my` | `pc_list/register/authorize` | `customer_documents`, `media-docs` | Signed URL access; 0 rows seeded | Demo docs; generation save-back | P1 | Seed + generate→register | Upload → list → download |
| PDF generation | Partial | Policy/claim workbenches | `pdf-lib` client → register | — | Schedule/claim report gen | More report types | P2 | Extend generators | Generate schedule |
| Onboarding `documents` / `tenant-documents` | Partial | Onboarding (local) | Local + old table | `documents` (17 rows) | Parallel store | Unify metadata | P2 | Do not add third store | Compare paths |

### 2.7 Financials

| Capability | Status | Route / UI | API / RPC | Tables | Behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Premium rates / txns read | Partial | Policy Rates/Transactions | `pc_policy_detail` | rates, `policy_transactions` | Seeded walkthrough data | UI writers unused | P0 | Call record RPCs on file/renew | File policy → rate row |
| Premium write RPCs | Backend Only | — | `pc_record_premium_rate`, `pc_record_policy_transaction` | same | No UI callers | Wire UI / auto on file | P0 | Call from file policy + UI | RPC then UI |
| Commissions | Partial | `/broker/financials`, scales | `bf_*` | scales, earnings, statements | Manual post + scenario | Auto earn on new business | P0 | Post on file/renew | File → earning |
| Premium collection gateway | Missing | — | — | — | Not assumed authorised | Do not fake collector | P3 | Config later | N/A |
| Controls reconciliation | Partial | `/broker/controls` | Local | group/life style | Not short-term premium | Separate from `bf_*` | P2 | Keep separate labels | Open controls |

### 2.8 Workboard, routes, Trix

| Capability | Status | Route / UI | API / RPC | Tables | Behaviour | Missing | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|---|---|
| Workboard | Partial | `/broker/workboard` | `broker_workboard_list` + demo merge | claims, leads, jobs, commission exceptions | Live subset; renewals/quotes always demo; errors fall back to demo | Quotes, renewals, policy changes live | P0 | Extend list RPC; stop silent demo fallback | Toggle sample/live; break RPC |
| Routes engine | Partial | `/broker/routes` | `route_*` + `pc_*`/`sales_*` via port | `route_runs` (15), results 0 | Local engine; DB persist best-effort | Harden persist; test port | P1 | Keep engine; test supabase port | Run policy setup |
| Fintastic / Trix | UI Only | Workboard grid, renewals, maps | Presentation | — | Views over data / demos | Must stay same records | P3 | No separate datasets | Switch views |

### 2.9 Portals, concierge, agents

| Capability | Status | Route / UI | API / RPC | Notes | Sev | Action | Verify |
|---|---|---|---|---|---|---|---|
| Customer `/my` | Partial | `/my` | `customer_page_*`, `pc_*` | Strong read; quote accept missing | P0 | Close quote loop | Tabs |
| Business portal | Partial | `/my/business` | `business_page_get` + local | Partial commercial | P2 | Extend carefully | Business page |
| Concierge / providers | Working | `/broker/concierge*`, `/my/concierge*` | `concierge_*`, `service_*` | Jobs + claim quotes | — | Reuse | Claim → providers |
| Broker Ava/Russ (Edge) | Partial | Customer Area desks, claims Russ | `copilot-agent`, `bcovered-mcp` | Narrow tools; no renew/doc tools | P1 | Expand tool layer with approvals | Ask Russ on claims |
| Customer Ava | Partial | Your Page comms | Local scripted adapter | Cannot touch Stack A policies | P2 | Do not pretend live | Chat on `/my` |

### 2.10 Reporting, demo, tests

| Capability | Status | Notes | Sev | Action |
|---|---|---|---|---|
| Operational reports | Partial | PDF/export slices; no full GWP pack | P2 | Build on ledgers after Journey A |
| Demo environment | Partial | Sample category seeds strong for claims/policies; renewals/docs weak | P1 | Seed docs; advance journeys |
| Automated tests | Partial | Vitest for sample QE, PDF, cover-on-loss, routes (fakePort); **no SQL tests for `pc_*`/`bf_*`/`customer_page_*`** | P0 | Add journey + RPC tests |

---

## 3. Disconnect inventory (Journey A blockers)

| ID | Disconnect | Evidence |
|---|---|---|
| D1 | Customer quote → broker | `customer_page_request_quote` inserts only; no workboard source |
| D2 | Workboard demo masking | `workboardApi` merges demo; catch returns demo; renewals always demo |
| D3 | Renewals page offline | `RenewalsPage` ← `RENEWAL_DEMO` only |
| D4 | Renew/cancel no policy effect | `pc_create_renewal` / `pc_create_cancellation` → service request only |
| D5 | Claim booking dual-write | localStorage + `pc_confirm_claim_booking` |
| D6 | Route persist best-effort | `routes/port.ts` swallows errors |
| D7 | Premium writers unused | `recordPremiumRate` / `recordPolicyTransaction` no UI callers |
| D8 | Sale ≠ policy; item duplicate | `sales_record_sale` then separate `pc_file_policy` creates new item |
| D9 | Sample quotes not persisted | QuoteFlowPanel state only; `quotes` table empty |
| D10 | Dual Ava/Russ + dual policy list | Edge MCP vs local agents; `copilot_list_policies` vs `pc_list_policy_covers` |

---

## 4. What already works (reuse)

- Sales book person/client + offer/accept/sale chain  
- Policy cover model with effective-dated versions and items  
- Claims lifecycle, evidence, settlement ledger, Russ claim helpers, cover-on-loss-date  
- Shared `customer_documents` RPCs + signed URLs (`media-docs`)  
- Customer Your Page read model (`customer_page_get`)  
- Broker financials scales / match / receipt RPCs  
- Concierge + service providers + claim repair quotes  
- Routes engine definitions (policy setup, change, renew, cancel, claim, motor quotes)  
- Sample QE request/response types and comparison UI  

---

## 5. Final audit summary

| Question | Answer |
|---|---|
| What already works? | Claims, policy detail/history, documents service, sales offers, concierge, customer page reads, commission admin shell |
| What is partial? | Quote persistence, file-policy handoff, renewals, cancellations, premiums UI, workboard, agents, commercial |
| What is missing? | Live QE, customer accept/bind online, premium collection gateway, full financial reports, expiry/renewal dates on `policies` |
| What is duplicated? | Customer models (persons vs local customers); policy surfaces (pc vs personal lines); document stores (customer_documents vs onboarding documents); Ava/Russ local vs Edge |
| What is broken? | Customer quote request dead-end; renewals page as operational queue; silent workboard demo fallback |
| What is disconnected? | Quote↔offer↔item↔policy↔premium↔commission; sale↔file policy; renewals demo↔RPC |
| What blocks a complete lifecycle? | D1, D8, D7, D3/D4, D9 — see P0 backlog |
| What to reuse first? | `pc_*`, `sales_*`, `customer_page_*`, `bf_*`, `customer_documents`, Routes policy setup |
| What to implement first? | Connect Journey A on Stack A (see IMPLEMENTATION_BACKLOG P0) |
| Complexity / deps | Medium–high; mostly RPC + glue UI; QE live needs partner keys; renewals need schema field(s) |

### Complexity estimate (post-audit implementation)

| Workstream | Effort | Dependencies |
|---|---|---|
| Quote intake bridge | M | workboard RPC, statuses |
| Offer/sale → policy + existing item | M | `pc_file_policy` change |
| Premium + commission on file | S–M | existing `pc_record_*`, `bf_post_earning` |
| Renewal foundation | M–L | `expiry`/`renewal` columns + confirm RPC |
| Live QE server adapter | L | credentials, partner URL, poll worker |
| RPC/journey tests | M | mocks |

---

## 6. Where to review

1. Demo mode → Customer Area → **CL-S1001** → Policies / Claims / Items  
2. `/broker/policies` → **PRO-MV-220145** → Schedule / Rates / Transactions / Documents  
3. `/broker/claims` → CLM-S1001, CLM-S1002, CLM-S1006, CLM-S1007  
4. `/broker/routes` → Set up a policy / Renew / Cancel / Report claim  
5. `/broker/renewals` — confirm static demo (gap)  
6. `/my?tab=quotes` — customer quote request dead-end  
7. `/broker/quotes/sample-motor` — sample only; live disabled  
8. `/broker/financials` + `/broker/settings/commission-scales`  
9. `/broker/workboard` — note SAMPLE caption and demo renewals  

---

## 7. Database

No DDL applied in Phase 0. No alter required for documentation.

Likely **future** single statements (implementation sprint only, after approval):

```sql
-- Example only — do not run in Phase 0
alter table public.policies
  add column if not exists expiry_date date,
  add column if not exists renewal_date date;
```

Migration files to open when implementing: new dated file under [`supabase/migrations/`](../../supabase/migrations/) (do not reuse collided numbers).
