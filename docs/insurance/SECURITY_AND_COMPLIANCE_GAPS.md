# Security and compliance gaps

Software can **support** FAIS, POPIA, FICA, FSCA, PPR and related obligations. This document does **not** claim the platform is compliant.

Related: [END_TO_END_PLATFORM_AUDIT.md](./END_TO_END_PLATFORM_AUDIT.md)

---

## 1. Controls that exist

| Control | Evidence |
|---|---|
| Tenant isolation | `tenant_id` on PAS tables; RLS enabled on listed public tables |
| Sample vs live | `data_category`; RPCs take `p_category` / header `x-data-category` |
| Auth | Supabase Auth; `ensure_client_profile`; staff vs customer redirects on `/my` |
| Document access | `pc_authorize_document_access` → signed URLs; private `media-docs` |
| Media path ACL | `app.can_access_media_path` |
| FAIS-related | Member appointment migration; concierge chat FAIS; retention test `fais_retention.sql`; communication retention migration |
| Audit events | `audit_events` (218 rows); `copilot_actions` (103) |
| Consent table | `customer_consents` |
| QE keys | Live QE disabled — reduces accidental client-side key exposure |

---

## 2. Gaps

| Area | Gap | Sev | Action |
|---|---|---|---|
| Cross-brokerage leakage tests | No automated tenant isolation suite for `pc_*` / `customer_page_*` | P0 | Add SQL/RLS tests |
| Workboard silent fallback | RPC failure shows demo data — can mislead operators | P0 | Surface error; never silent demo in live |
| AI tool permissions | Edge MCP tools limited; local Ava can imply capability it lacks | P1 | Explicit allow-list; preview/approve for writes |
| Customer Ava | Scripted local — cannot access Stack A; risk of overclaiming | P1 | Label + restrict |
| Quote consent | Sample defaults / form fields; not proven end-to-end RoA | P1 | Explicit consent capture on quote submit |
| Record of Advice | `records_of_advice` table empty; life-oriented | P1 | Short-term RoA workflow TBD |
| Document classification | Access classification partial | P1 | Enforce on register |
| Financial data on customer portal | Values & payments hide commission (good) — retest after changes | P1 | Regression tests |
| Dual stacks | Local leads/quotes may bypass PAS audit | P1 | Prefer Stack A writes |
| Migration number collisions | Repo hygiene risk for apply order | P2 | Renumber discipline going forward |
| Systems schema snapshot | Stale generated schema in Systems page | P2 | Regenerate |
| Premium collection | Must not imply authorised collection without licence | P1 | UX copy + role gates |
| Data retention / export | Partial FAIS retention tests; full POPIA export/delete not verified | P2 | Programme with legal |
| Insurer credentials | `insurer_access_credentials` exists — treat as secrets | P1 | Never expose to browser |

---

## 3. Audit trail coverage

| Event class | Coverage |
|---|---|
| Customer create/update | Partial (sales / copilot actions) |
| Quote requests | Customer insert; weak broker audit link |
| Customer decisions / sales | `sales_*` + interactions |
| Policy changes | Service request events sparse; version rows are history |
| Claims | `claim_events` strong |
| Financial posts | bf RPCs / earnings |
| Documents | Register metadata |
| AI actions | `copilot_actions` / agent tables |
| Data exports | Not systematically audited |

**Need:** before/after payloads on financial and cover changes; actor identity on all PAS writes (most RPCs use auth.uid — verify consistently).

---

## 4. Access control test matrix (required)

| Scenario | Expect |
|---|---|
| Brokerage A cannot read brokerage B policies/claims/docs | Deny |
| Customer sees only own `/my` data | Allow own / deny others |
| Customer cannot see commission earnings | Deny |
| Business user limited to branch (future) | Scoped |
| AI tool cannot file policy without role + approval | Deny / preview |
| Live category refuses sample-only demo advance | Already noted on `leads` comment |

---

## 5. Compliance support checklist (engineering)

- [ ] Explicit consent stored per quote request  
- [ ] RoA / advice record linked to sale where required  
- [ ] Immutable-enough history for cover and premium (versions + rates)  
- [ ] Document access logged  
- [ ] Export/delete request workflow (POPIA)  
- [ ] No live insurer/demo confusion in UI copy  
- [ ] Commission scales configurable within contractual rules  

Formal legal validation remains outside this audit.

---

## 6. Where to review

1. Toggle Sample vs Live data category — confirm isolation  
2. Sign in as customer vs broker on `/my`  
3. Document download path (authorise + signed URL)  
4. `/broker/systems` audit views (note stale schema snapshot)  
5. Claims Russ actions — idempotent follow-ups

## Database

No DDL in Phase 0.
