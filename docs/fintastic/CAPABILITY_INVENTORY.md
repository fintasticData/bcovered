# Capability inventory (Fintastic Connections)

Source of truth in DB: `public.business_capabilities`  
Bundled mirror (Edge + browser fallback): `supabase/functions/copilot-agent/capabilityRegistry.ts`

Status key: enabled jobs Ava/Russ may call when environment and ownership match.

## Demo-critical (Phase 1)

| Key | Handler | Family | Owner | IO | Approval | Status |
| --- | --- | --- | --- | --- | --- | --- |
| customers.search | records.search | customers | shared | read | 1 | tested / enabled |
| customers.overview | records.overview | customers | shared | read | 1 | tested / enabled |
| customers.history | history.list | customers | shared | read | 1 | tested / enabled |
| policies.list.personal | ava.policies.list | policies | ava | read | 1 | implemented |
| policies.get.personal | ava.policy.get | policies | ava | read | 1 | implemented |
| policies.list.business | russ.policies.list | policies | russ | read | 1 | implemented |
| business.overview | russ.business.overview | businesses | russ | read | 1 | implemented |
| renewals.list | russ.renewals.list | renewals | russ | read | 1 | implemented (sample) |
| tasks.create | task.create | tasks | shared | write | **4 (strict)** | implemented |
| tasks.sales_followup | sales.followup.create | tasks | shared | write | **4 (strict)** | implemented |

Strict approval handlers refuse until the broker types Approve (or uses Ava Approvals → Approve and create).

## Intentions (demos 1–3)

| Key | Title | Owner | Capabilities |
| --- | --- | --- | --- |
| customer_profile | Complete customer profile | ava | search, overview, history, personal policies |
| prepare_customer_meeting | Prepare customer meeting brief | ava | overview, history, personal policies |
| create_followup_tasks | Create approved follow-up tasks | ava | tasks.create |

## Other registered MCP jobs

Sales, franchise, life application, claim create, renewal confirm, and remaining core jobs are registered in the seed mirror so the planner does not invent handlers. See `CAPABILITY_SEED` for the full list.

## Migration Ava workspace (2026-12-08)

Shared availability resolver: `src/pages/migration/ava/services/availability.ts`  
MCP page: `/migration/mcp` · Ava page: `/migration/ava`

| Key | Handler | Audience | Utterance | MCP status | Coverage |
| --- | --- | --- | --- | --- | --- |
| ava.renewals.compare_motor | ava.renewals.compare_motor | customer | My premium went up. What changed on my Polo? | verified in demo | semantic comparison table |
| ava.tasks.request_broker_option | ava.tasks.request_broker_option | customer | Ask my broker for an option with my old excess | verified in demo | idempotent shared task |
| ava.renewals.needs_call | ava.renewals.needs_call | broker | Which renewals need a call today? | verified in demo | expandable worklist |
| ava.quotes.alternatives_for_renewal | ava.quotes.alternatives_for_renewal | broker | Get alternatives for this one with the old excess | verified in demo | multi-offer African Sunset |
| ava.offers.prepare | ava.offers.prepare | broker | Prepare Option A for Priya | verified in demo | caseStore draft + approval card |
| ava.offers.send_for_decision | ava.offers.send_for_decision | broker | Send Option A to Priya for her decision | verified in demo | simulated dispatch + client receipt |
| themes_* / appearance.* | themes_* / appearance.* | broker | Add ten themes / Prepare my motor renewal call… | verified in demo | local catalogue + SQL seed |
| ui.proof_of_cover | ui.only | customer | Get proof of cover | missing | await documents MCP |
| qe.compare_quotes | qe.compare_quotes | broker | Compare quotes… | missing | enable when QE key live |
| Edge MCP journey jobs | (same names) | — | — | unavailable | registry only; browser migrationTurn executes |

Inventory last verified: **2026-12-08**. Entitlement, implementation coverage and provider availability are kept distinct in the resolver.

### Review navigation

- Ava workspace: `/migration/ava`
- MCP console: `/migration/mcp` (Capabilities / Activity / Coverage)
- Legacy Ava: `/broker/*` → left Ava tab
- Capability toggles: `/broker/systems/agents`
- Public marketing (unchanged): `/migration`

## Review

- Systems → Agents & copilots: `/broker/systems/agents` (Connections table + enable toggles for managers)
- Migration Ava MCP page: `/migration/mcp`
