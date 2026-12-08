# Financial administration gaps

Short-term brokerage financials must go beyond displaying a monthly premium. This review maps existing ledgers to gaps.

Related: [END_TO_END_PLATFORM_AUDIT.md](./END_TO_END_PLATFORM_AUDIT.md) · migrations `0052`, `0060`–`0064`, `0084`

---

## 1. Ledgers in place (verified)

| Ledger | Tables | RPCs | Live rows (approx.) |
|---|---|---|---|
| Premium rates | `policy_premium_rates` | `pc_record_premium_rate` | 5 |
| Policy money movements | `policy_transactions` | `pc_record_policy_transaction` | 3 |
| Claim money | `claim_transactions` | `pc_record_claim_transaction` | 4 |
| Commission config | `commission_scales`, versions, split lines | `bf_upsert_scale_version`, `bf_resolve_scale`, preview | 3 scales |
| Commission earn | `commission_earnings`, allocations | `bf_post_earning`, `bf_preview_commission` | 2 earnings |
| Statements | `commission_statement_*` | `bf_match_statement_line`, `bf_resolve_statement_exception` | 2 batches / 2 lines |
| Receipts / payouts | `commission_receipts*`, `commission_payouts` | `bf_record_receipt`, `bf_record_payout` | 0 |
| Scenario helper | `broker_financials_scenario_state` | `bf_set_scenario_step`, reset | Demo |

UI: [`/broker/financials`](../../src/broker/financials/BrokerFinancialsPage.tsx), [`CommissionScalesPage`](../../src/broker/financials/CommissionScalesPage.tsx), policy Rates/Transactions tabs, Your Page Values & Payments (customer sees policy txns; **not** commission).

---

## 2. Metric definitions (do not mix)

| Metric | Definition in BCovered | Source |
|---|---|---|
| Quoted premium | Non-binding sample/manual/QE quote | UI / future QE store — **not** policy ledger |
| Issued premium | Premium on filed policy | `policies.premium_amount` + rate rows |
| Premium due | Expected collection | `policy_transactions` type `due` |
| Premium received | Collection recorded | type `collection` |
| Outstanding premium | Due − collected − adjustments | Derived |
| Commission earned | Broker entitlement posted | `commission_earnings` |
| Commission received | Matched receipts | `commission_receipts*` |
| Claims paid | Claim settlements | `claim_transactions` — **separate** from premium |

---

## 3. Gaps

| Gap | Severity | Detail |
|---|---|---|
| File policy rate / due / commission | Done (P0) | `pc_file_policy` writes rate + due + best-effort `bf_post_earning` (`new_business`) |
| Premium write RPCs / UI | Partial (P2) | Policy Transactions tab records collection/reversal via `pc_record_policy_transaction`; rates stay RPC-driven on file/renew |
| Vehicle replacement vs new business | Improved | File + renew + replacement all post rates; renewals also post due + commission |
| Auto commission on new business | Done (P0) | Staff can post on live; missing scale → held, file still succeeds |
| Renewal premium + due + commission | Done (P2) | `pc_confirm_renewal` posts rate, due, `bf_post_earning` (`renewal`); UI Confirm on `/broker/renewals` |
| Insurer vs brokerage collection distinction | P1 | Not modelled as first-class flag |
| Premium payment gateway / debit order | P3 | Out of scope until authorised; do not fake |
| Premium statement import (CSV/XLSX) | P2 | Commission statement path exists; premium insurer statements do not |
| Claim settlements ↔ policy/commission books | P2 | Intentionally separate today; no cross-post |
| Controls `/broker/controls` | P2 | Group/life reconciliations — **not** short-term PAS |
| Hardcoded rates | — | Avoid; scales exist — keep configurable |
| SA regulatory limits | P1 | Validate contractually; software supports config, not legal compliance claim |

---

## 4. What works today

- Read premium history on walkthrough policy (seeded R850 → R920 style)  
- Claim settlement ledger with payments / recovery  
- Commission scale versions + preview + statement matching + exception resolve  
- Executive short-term RPC `bf_executive_short_term`  
- Customer Values & Payments reads policy transactions (no commission leakage)

---

## 5. First financial wiring — status (Phase 1–2 cut)

Shipped:

1. `pc_file_policy` → rate + due + best-effort commission.  
2. `pc_confirm_renewal` → rate + due + best-effort commission (`renewal`).  
3. Policy detail Transactions tab → collection / reversal writers.  
4. `/broker/financials` Held filter for missing-scale / held earnings.

Still later: premium insurer statement import, payment gateway, claim↔books cross-post.

**Do not** assume BCovered holds premiums. Label collection source (insurer-collected vs brokerage-collected) when modelled.

---

## 6. Database

No DDL in Phase 0. Future alters only if collection-source / expiry fields are approved.

Example (implementation sprint — not run now):

```sql
-- Example only
alter table public.policy_transactions
  add column if not exists collection_channel text;
```

Open when implementing: [`supabase/migrations/20261119_0052_pc_rates_transactions_russ.sql`](../../supabase/migrations/20261119_0052_pc_rates_transactions_russ.sql), [`20261119_0060_broker_financials.sql`](../../supabase/migrations/20261119_0060_broker_financials.sql).

---

## 7. Where to review

1. `/broker/policies` → PRO-MV-220145 → Rates / Transactions  
2. `/broker/financials`  
3. `/broker/settings/commission-scales`  
4. `/my` → Values & payments (no commission lines)  
5. Claim settlement panel on seeded settlement claim
