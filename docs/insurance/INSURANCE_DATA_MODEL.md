# Insurance data model — reuse map

**Source of truth:** Live Supabase project `cgwgmzpcrvimoqaxgoop` + `supabase/migrations/`  
**Principle:** Map logical entities to **existing** tables. Do not create parallel customer, policy, claim, or document entities.

Related: [END_TO_END_PLATFORM_AUDIT.md](./END_TO_END_PLATFORM_AUDIT.md)

---

## 1. Tenant and organisation

| Logical entity | Existing table / mechanism | Notes |
|---|---|---|
| Brokerage / organisation | `organisations` | Multi-tenant root |
| Membership | `organisation_memberships`, `sales_team_members` | Roles + sales book |
| Tenant isolation | `tenant_id` + RLS + `data_category` (`sample` / live) | Sample vs live book |
| Insurer | `insurers`, `insurer_access` | Directory; credentials separate |
| Service provider | `service_providers`, trades, areas | Concierge / claims |

**Reuse:** Keep `tenant_id` + `data_category` composite patterns already used on policy/claim tables.

---

## 2. Customer

| Logical entity | Existing | Notes |
|---|---|---|
| Customer / person | `persons`, `customers`, `customer_persons` | Prefer **person-first** sales/customer area |
| Business | `business_profiles`, locations, legal entities | Commercial + franchise |
| Relationships | `person_relationships`, `party_relationships`, `business_roles` | Sparse usage |
| Consent | `customer_consents` | Quote consent must be explicit |
| Lifecycle / lead | `leads`, `sales_enquiries`, lead stages | Lead = stage/opportunity, not a second customer |

**Avoid:** Creating another “lead customer” table. Bridge local `/broker/leads` toward sales/enquiry + person.

---

## 3. Assets and cover

| Logical entity | Existing | Notes |
|---|---|---|
| Insurable asset | `insured_items` | Personal; status in row/details |
| Commercial asset | `commercial_assets` | Separate table; link carefully later |
| Valuations | `insured_item_valuations`, `commercial_asset_valuations` | History support; personal valuations empty (0 rows) |
| Place of use | `asset_places_of_use` | Portable / location |
| Attachments | `commercial_asset_attachments`, `media_assets` | |

**Gap:** `pc_file_policy` creates a **new** `insured_items` row from label text instead of attaching an existing awaiting_cover item.

---

## 4. Quotation

| Logical entity | Existing | Notes |
|---|---|---|
| Customer quote request | `customer_quote_requests` | 3 rows; status stuck at submitted |
| Legacy quote pack | `quotes`, `quote_options` | **0 rows**; not used by sample motor UI |
| Sales offer | `sales_offers` | Broker-recorded comparison / price |
| Sale receipt | `sales_records` | Does **not** create policy |
| QE request/response | Not stored as tables | Sample UI holds in memory; need request/response store for live/sample persistence |

**Reuse path:** Extend `customer_quote_requests` + `sales_offers` linkage; add storage for QE payloads without inventing a second customer entity.

---

## 5. Policy

| Logical entity | Existing | Notes |
|---|---|---|
| Policy | `policies` | Short-term + other lines share table |
| Cover link | `policy_cover` | Broker UI list source |
| Version (effective dating) | `policy_versions` | Terms JSON (excess, premium snapshot) |
| Insured items on version | `policy_version_items` | |
| Endorsement | `policy_endorsements` | |
| Service request | `policy_service_requests`, events | renewal / cancellation / change / replacement |
| Wording | `policies.wording_document_id` → `customer_documents` | |

**Verified columns on `policies`:** `inception_date`, `anniversary_month`, `premium_amount`, `premium_frequency`, `status` — **no `expiry_date` / `renewal_date`**.

**Parallel (do not grow):** `insurance_policies` / `policy_sections` (commercial risk twin, 0 rows); local Stack B personal lines.

---

## 6. Claims

| Logical entity | Existing | Notes |
|---|---|---|
| Claim | `claims` | Strong model |
| Affected items | `claim_affected_items` (+ `policy_version_id`) | As-of cover |
| Evidence | `claim_evidence_requirements`, `claim_evidence_attachments` | |
| Events / timeline | `claim_events` | |
| Financials | `claim_transactions` | Separate from premium ledger |
| Repair / providers | `service_jobs`, allocations | Claim-linked |

---

## 7. Financial

| Logical entity | Existing | Notes |
|---|---|---|
| Premium rate history | `policy_premium_rates` | Effective dating |
| Premium transactions | `policy_transactions` | due / collection / reversal / refund / commission |
| Commission config | `commission_scales`, `commission_scale_versions`, `commission_split_lines` | Configurable — do not hardcode |
| Commission earn | `commission_earnings`, `commission_allocations` | |
| Statements / match | `commission_statement_*` | Exception queue |
| Receipts / payouts | `commission_receipts`, `commission_payouts` | |
| Legacy specialist | `commission_records` | Older; prefer `bf_*` |

**Do not mix:** Quoted premium (UI/sample) vs issued (`policies.premium_amount`) vs rate history vs collected (`policy_transactions`) vs commission (`bf_*`).

---

## 8. Documents and communications

| Logical entity | Existing | Notes |
|---|---|---|
| Shared insurance docs | `customer_documents` + bucket `media-docs` | Preferred shared service |
| Media registry | `media_assets` | images/videos/docs |
| Onboarding docs | `documents` + `tenant-documents` bucket | Parallel; do not duplicate for PAS |
| Comms | `client_interactions`, `communications`, concierge chats | |
| Audit | `audit_events`, `copilot_actions` | |

---

## 9. Operational

| Logical entity | Existing | Notes |
|---|---|---|
| Tasks / jobs | `tasks`, `jobs`, `job_steps`, `service_jobs` | Mixed meanings — keep scopes clear |
| Route runs | `route_runs`, `route_action_results` | Guided journeys |
| Workboard | RPC `broker_workboard_list` (virtual) | Not a table |
| Approvals | `approval_requests`, `approval_types` | Sparse |

---

## 10. Relationship rules (target — already partially true)

- One brokerage (`organisations`) → many persons/customers  
- One person → many `insured_items` and many policies via `policy_cover`  
- One policy → many `policy_versions` (effective dating)  
- One version → many `policy_version_items` → `insured_items`  
- One policy → many claims  
- One claim → many transactions / evidence / service jobs  
- One document → metadata FKs to customer / policy / claim / asset  

**Historical answers required by product:** cover and excess as-of loss date already supported via `policy_versions` + claim resolution. Premium and commission as-of date need consistent rate/earning rows (gap on new business filing).

---

## 11. Recommended reuse decisions

1. **Authoritative short-term PAS tables:** `persons`, `insured_items`, `policy_cover`, `policies`, `policy_versions*`, `claims*`, `customer_documents`, `sales_*`, `bf_*` commission tables, `customer_quote_requests`.  
2. **Do not create:** second policies table, second claims table, per-module document tables.  
3. **Extend:** `pc_file_policy` (existing item id), quote request statuses + broker linkage, `policies` expiry/renewal dates when implementing renewals.  
4. **Persist QE:** new columns/table for request/response refs linked to `customer_quote_requests` / offers — only when implementing persistence (not Phase 0).
