# End-to-end test plan

Tests must cover **journeys**, not only screens. Prefer mock QE; never call live insurer APIs in CI.

Related: [IMPLEMENTATION_BACKLOG.md](./IMPLEMENTATION_BACKLOG.md) · [QE_INTEGRATION_REVIEW.md](./QE_INTEGRATION_REVIEW.md)

---

## 1. Current coverage (baseline)

| Layer | What exists | Gap |
|---|---|---|
| Vitest | Sample QE, PDF schedule, cover-on-loss-date, claim note propose, routes with **fakePort**, local commercial/life/controls | No callers of real `supabaseRoutePort` |
| SQL (`supabase/tests/`) | Sales MVP, franchise, FAIS retention, leadgen | **No** `pc_*`, `bf_*`, `customer_page_*`, `broker_workboard_list` |
| E2E | None (no Playwright suite) | Journey A–F unattended |
| Smoke | `scripts/copilot-smoke.mjs` | Narrow |

---

## 2. Minimum coverage matrix

| Area | Test type | Priority | Notes |
|---|---|---|---|
| Entity create + relationships | SQL | P0 | person → item → cover → claim |
| Tenant isolation | SQL RLS | P0 | org A denied org B |
| Role permissions | SQL + API | P0 | customer vs broker |
| Asset lifecycle statuses | SQL + unit | P0 | awaiting_cover → covered |
| QE request mapping | Unit | P1 | types ↔ payload |
| QE poll / errors | Unit mock | P1 | timeout, partial, decline |
| Quote persistence | SQL + API | P0 | requestID / offer link |
| Policy create | SQL | P0 | `pc_file_policy` + existing item |
| Endorsements | SQL | P1 | vehicle replacement version |
| Renewals | SQL | P0 | term rollover when built |
| Claims | SQL | P0 | create → decide → settle |
| Documents | SQL + signed URL mock | P1 | register + authorise |
| Premium calc / rates | SQL | P0 | rate + due on file |
| Commission | SQL | P0 | `bf_post_earning` idempotent |
| Payment allocation | SQL | P1 | collection / reversal |
| Reconciliation | SQL | P2 | statement match / exception |
| Bulk actions | API | P2 | partial failure report |
| AI approval controls | Unit + SQL | P1 | no silent bind |
| Reporting | Snapshot | P2 | metric definitions |
| Audit history | SQL | P1 | actor + before/after |

---

## 3. Journey test scripts

### Journey A — New individual

| Step | Assert |
|---|---|
| Register/select person | `persons` / client record |
| Add vehicle item | `insured_items` status awaiting_cover |
| Request quote | `customer_quote_requests` submitted **and** broker visible |
| Compare (mock/sample) | Persisted options; SAMPLE labelled |
| Accept / record decision | offer acceptance / sale |
| File policy | `policies` + **same** item id covered |
| Documents | schedule registered in `customer_documents` |
| Premium | rate + due (+ commission earn) |
| Customer `/my` | Shows cover + premium dues; no commission |

### Journey B — Commercial

| Step | Assert |
|---|---|
| Business + branches | locations |
| Assets | commercial_assets |
| Quote eligible only | No invented commercial QE classes |
| Record policies | Linked portfolio |

### Journey C — Claim

| Step | Assert |
|---|---|
| Loss date cover | Correct version/excess (seeded 28 Oct / 1 Nov) |
| Evidence | Attachments |
| Decision + settlement | Ledger balances |
| Provider job | Optional claim-linked job |

### Journey D — Renewal

| Step | Assert |
|---|---|
| Upcoming list | From real `expiry_date`/`renewal_date` (when added) |
| Confirm | New term/version/rate; not demo row |

### Journey E — Financial reconciliation

| Step | Assert |
|---|---|
| Import/match statement | Exception queue |
| Approve allocation | Balances update |
| Metrics | Issued ≠ quoted ≠ collected |

### Journey F — Bulk AI

| Step | Assert |
|---|---|
| Multi-select → Russ proposal | Preview only |
| Approve → execute | Audit + idempotent retry |

---

## 4. Edge cases

| Case | Expect |
|---|---|
| Customer with no policy | Empty cover; can add item/quote |
| Item under multiple historical policies | Version history; claims as-of loss |
| Expired quote | Cannot accept; status expired |
| Insurer decline / partial quote | Stored; UI shows decline |
| Cancelled policy | No new claims against active cover |
| Mid-term endorsement | New version; old retained |
| Renewal premium increase | Rate history shows change |
| Missed premium / reversal | Transactions consistent |
| Partial claim settlement | Outstanding correct |
| Claim against expired cover | Block or flag |
| Duplicate document | Version or reject |
| Missing evidence | Russ check lists gaps |
| Unauthorised cross-tenant | Deny |
| Interrupted bulk | Partial failure report; no silent full success |

---

## 5. Mock QE contract

- Fixture: completed result with Quoted / No Quote / Declined mix  
- Fixture: in-progress (poll)  
- Fixture: timeout  
- Assert: no network to partner host in unit/CI  

---

## 6. Manual verification (until E2E exists)

Use demo Sample category:

1. [policy-claims-handover.md](../policy-claims-handover.md) motor walkthrough  
2. `/my?tab=quotes` after P0-1  
3. File policy after sale — item id stable  
4. `/broker/renewals` after P0-5 — no static-only book  
5. `/broker/financials` earning after file  

---

## 7. Exit criteria for “Journey A working”

- [ ] Automated SQL (or API) test passes for person → item → quote → offer → sale → file → rate → commission  
- [ ] Manual `/my` shows covered item without duplicate  
- [ ] No live QE required  
- [ ] Audit/copilot action or claim/policy events recorded for key writes  
- [ ] Tenant isolation test green  

Until then, do **not** mark the lifecycle Working in status reports.
