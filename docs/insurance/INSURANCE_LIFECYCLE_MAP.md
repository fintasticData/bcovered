# Insurance lifecycle map

Maps the Master Brief 15-step broker success path to **actual** routes, RPCs, and gaps.

Related: [END_TO_END_PLATFORM_AUDIT.md](./END_TO_END_PLATFORM_AUDIT.md) · [IMPLEMENTATION_BACKLOG.md](./IMPLEMENTATION_BACKLOG.md)

---

## Journey A — Individual short-term (target spine)

```mermaid
flowchart TD
  S1[1_Register_or_select_customer]
  S2[2_Capture_assets]
  S3[3_Obtain_quotations]
  S4[4_Compare_present]
  S5[5_Record_decision]
  S6[6_Insurer_acceptance]
  S7[7_Capture_policy]
  S8[8_Documents]
  S9[9_Premiums_commissions]
  S10[10_Endorsements]
  S11[11_Renewals]
  S12[12_Claims]
  S13[13_Service_providers]
  S14[14_Reports]
  S15[15_Customer_portal]

  S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9
  S7 --> S10 --> S11
  S7 --> S12 --> S13
  S9 --> S14
  S7 --> S15
```

| Step | Target | Actual path today | Status | Gap |
|---|---|---|---|---|
| 1 | Register / select customer | `/broker/customers` · `sales_client_record` / `ensure_client_profile` | Working | Dual lead models |
| 2 | Capture assets | `/my` or Your Page · `customer_page_request_item` | Partial | Status lifecycle incomplete |
| 3 | Obtain quotations | Sample motor UI **or** `customer_page_request_quote` | Broken / Partial | Live QE off; customer request dead-end; sample not persisted |
| 4 | Compare / present | `QeQuoteComparison` / manual offer | Partial | Manual re-create offer from sample |
| 5 | Record decision | `sales_record_acceptance` | Working | No customer self-serve accept |
| 6 | Insurer acceptance / bind | Manual broker process | Partial | No insurer bind API; do not treat quote as policy |
| 7 | Capture issued policy | Route `policySetup` · `pc_file_policy` | Partial | Separate from sale; may duplicate item |
| 8 | Documents | `CustomerDocumentsPanel` · PDF workbenches | Working | 0 seeded docs; wording manual |
| 9 | Premiums / payments / commissions | Rates tabs + `/broker/financials` | Partial | Writers unused; no auto earn on file |
| 10 | Endorsements | Vehicle replacement + endorsement RPCs | Working (narrow) | Broader change types |
| 11 | Renewals | Demo page + `pc_create_renewal` | UI Only / Partial | No expiry fields; no term rollover |
| 12 | Claims | `/broker/claims`, `/my` claims | Working | Manual insurer steps (by design) |
| 13 | Service providers | Concierge providers + claim jobs | Working | — |
| 14 | Reports | PDF/export slices | Partial | No full portfolio pack |
| 15 | Customer portal | `/my` | Partial | Quote accept / full manage weak |

---

## Journey B — Commercial

| Stage | Actual | Status |
|---|---|---|
| Business + locations | `business_profiles`, locations, `/my/business` | Partial |
| Assets | `commercial_assets`, mobility, floor plan | Partial |
| Quote eligible items | No commercial QE (Business Motor only in docs; live off) | Missing / Partial |
| Policies / portfolio | Mix of local commercial + Stack A policies | Disconnected |
| Risk Twin | Local commercial module | Partial (assessment tooling) |

---

## Journey C — Claim

| Stage | RPC / UI | Status |
|---|---|---|
| Report / register | `pc_create_claim` / `pc_customer_create_claim` | Working |
| Cover verify | Loss-date version resolve | Working |
| Docs / evidence | Evidence panels + attachments | Working |
| Insurer notify / decision | Manual record RPCs | Working (manual) |
| Provider / repair | `service_jobs`, claim quotes | Working |
| Settlement | `claim_transactions` | Working |
| Close | Transitions | Working |

---

## Journey D — Renewal

| Stage | Actual | Status |
|---|---|---|
| Identify upcoming | `RENEWAL_DEMO` / anniversary_month only | Broken for ops |
| Prepare / compare | Russ aspirational; no live queue | Missing |
| Decision / confirm | `pc_create_renewal` → service request | Partial |
| New term / docs / premium | Not implemented | Missing |

---

## Journey E — Financial reconciliation

| Stage | Actual | Status |
|---|---|---|
| Commission statement match | `bf_match_statement_line`, exceptions | Partial |
| Premium vs payment | `policy_transactions` sparse | Partial |
| Import CSV/XLSX insurer statements | Not short-term premium importer | Missing |
| Controls module | Group/life style local reconciliations | Different domain |

---

## Journey F — Bulk AI

| Stage | Actual | Status |
|---|---|---|
| Multi-select claims + Russ | Claims Russ slideout | Partial |
| Bulk renewals via Russ | Not wired | Missing |
| Approve → execute → audit | `copilot_actions` / approvals sparse | Partial |

---

## Route definitions (guided)

Defined under `src/routes/` (engine + definitions):

| Route id | Purpose | Key RPCs |
|---|---|---|
| Policy setup | File issued policy | `pc_file_policy`, `pc_sync_cover_confirmation` |
| Policy change / vehicle replacement | Endorsement | `pc_create/confirm_*` |
| Policy renew | Start renewal | `pc_create_renewal` |
| Policy cancel | Start cancellation | `pc_create_cancellation` |
| Report claim | Intake | `pc_create_claim` |
| Motor quotes | Prep notes / follow-ups | Mostly port notes (no live QE) |

---

## Where to review

- Full claim/policy walkthrough: [policy-claims-handover.md](../policy-claims-handover.md)  
- Lifecycle gaps: `/my?tab=quotes`, `/broker/renewals`, `/broker/routes` (file after sale), `/broker/financials`
