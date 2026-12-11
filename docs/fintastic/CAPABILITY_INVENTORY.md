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

## Ava Lead Intelligence (`/ava-leads`, 2026-12-11)

Owner: **ava**. Control Centre: `/broker/lead-intelligence`. Docs: [`AVA_LEADS.md`](AVA_LEADS.md).

| Key | Handler | IO | Approval |
| --- | --- | --- | --- |
| ava.leads.get_status | ava.leads.get_status | read | 1 |
| ava.leads.configure_automation | ava.leads.configure_automation | write | 3 |
| ava.leads.pause_automation | ava.leads.pause_automation | write | 3 |
| ava.leads.run_now | ava.leads.run_now | write | 3 |
| ava.leads.get_morning_briefing | ava.leads.get_morning_briefing | read | 1 |
| ava.leads.get_costs | ava.leads.get_costs | read | 1 |
| ava.leads.list_prospects | ava.leads.list_prospects | read | 1 |
| ava.leads.score_prospect | ava.leads.score_prospect | write | 1 |
| ava.leads.contact_eligible | ava.leads.contact_eligible | read | 1 |
| ava.leads.get_analytics | ava.leads.get_analytics | read | 1 |
| ava.leads.research_market_trends | ava.leads.research_market_trends | write | 2 |
| ava.leads.identify_opportunities | ava.leads.identify_opportunities | write | 2 |
| ava.leads.discover_businesses | ava.leads.discover_businesses | write | 2 |
| ava.leads.research_business | ava.leads.research_business | write | 2 |
| ava.leads.enrich_profile | ava.leads.enrich_profile | write | 2 |
| ava.leads.prepare_proposition | ava.leads.prepare_proposition | write | 2 |
| ava.leads.assign_prospect | ava.leads.assign_prospect | write | 3 |
| ava.leads.convert_to_lead | ava.leads.convert_to_lead | write | 3 |

## Migration Ava workspace (2026-12-08)

Shared availability resolver: `src/pages/migration/ava/services/availability.ts`  
MCP page: `/migration/mcp` · Ava page: `/migration/ava`

| Key | Handler | Audience | Utterance | MCP status | Coverage |
| --- | --- | --- | --- | --- | --- |
| customers.overview | records.overview (or russ.business.overview) | broker | What do we know about this client? | observed / demo book | Working-on lead/renewal facts on board |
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

- Migration App (Universal Ops): `/migration/app`
- Ava workspace: `/migration/ava`
- MCP console: `/migration/mcp` (Capabilities / Activity / Coverage)
- Legacy Ava: `/broker/*` → left Ava tab
- Capability toggles: `/broker/systems/agents`
- Public marketing (unchanged): `/migration`

## Ava Surface V1 (2026-12-08)

Experimental adaptive workspace: `/ava/surface`  
Registries: `src/ava/surface/data/*` · Handover: `src/ava/surface/HANDOVER.md` · DB: `docs/ava-surface/DATABASE_HANDOVER.md`

| Key | Purpose | Bulk | Approval | Status |
| --- | --- | --- | --- | --- |
| surface.customers.list | List demo customers | no | 1 | demo |
| surface.customers.multi_policy | Multi-policy filter | no | 1 | demo |
| surface.policies.for_customer | Policies + items | no | 1 | demo |
| surface.renewals.upcoming | Renewals attention | yes | 1 | demo |
| surface.valuations.overinsured | Over-insured items | yes | 2 | demo |
| surface.valuations.prepare_endorsements | Bulk revalue endorsements | yes | **4** | demo |
| surface.analytics.premium_chart | Premium chart | no | 1 | demo |
| surface.workspace.save | Save adaptive workspace | no | 1 | demo |
| surface.workspace.appearance | Layout / theme / density | no | 1 | demo |
| surface.attention.why | Who needs attention | no | 2 | demo |
| surface.quotes.list | Flagship quote list | yes | 1 | demo |
| surface.quotes.compare | Quote comparison | no | 1 | demo |
| surface.quotes.alternatives | Renewal alternatives | yes | 2 | demo |
| surface.policies.manage | Policy management hub | yes | 1 | demo |

Live mode refuses demo-only Surface capabilities (no silent synthetic fallback).

## Ava Growth Radar (2026-12-08)

| Key | Handler | Family | Owner | IO | Approval | Status |
| --- | --- | --- | --- | --- | --- | --- |
| growth.content.get_published | growth.content.get_published | analytics | ava | read | 1 | implemented |
| growth.enquiry.capture | growth.enquiry.capture | leads | shared | write | 3 | implemented |
| growth.radar.metrics | growth.radar.metrics | analytics | ava | read | 1 | implemented |
| growth.recommendations.list | growth.recommendations.list | analytics | ava | read | 1 | implemented |
| growth.recommendations.propose | growth.recommendations.propose | analytics | ava | write | 2 | implemented |
| growth.content.submit_for_approval | growth.content.submit_for_approval | analytics | ava | write | 3 | implemented |
| growth.content.publish | growth.content.publish | analytics | ava | write | **4** | implemented |
| growth.ads.propose_campaign | growth.ads.propose_campaign | analytics | ava | write | **4** | implemented |

Public PoC: `/growth/b/naledi`, `/growth/cover/car-insurance`, `/growth/tools/excess-compare`  
Staff: `/broker/growth-radar`, `/broker/leads?view=inbound`  
Kit docs: [`docs/fintastic/GROWTH_RADAR.md`](GROWTH_RADAR.md)

## Universal Operations process metadata (2026-12-11)

`business_capabilities` now carries `bulk_support`, `processing_mode`, `initiation_channels`, `side_effects`, `reversibility`, `execution_limits` (see [`UNIVERSAL_OPERATIONS_FRAMEWORK.md`](UNIVERSAL_OPERATIONS_FRAMEWORK.md)). Ava Leads keys are seeded. App shell: `/migration/app`. Coverage: [`UNIVERSAL_OPERATIONS_COVERAGE.md`](UNIVERSAL_OPERATIONS_COVERAGE.md).

## Migration App browser demos (not Edge MCP)

| Key | mcp_status | implementation | Notes |
| --- | --- | --- | --- |
| demo.call_me_back.request | demo-only | browser_demo | Wizard + DEMO store under `/migration/app`; refuse in live; no invented Edge handler |
| demo.vehicle.upsert | demo-only | browser_demo | In-chat thin form in Ava; DEMO vehicle CRUD; refuse in live |

## Review

- Migration App (new): `/migration/app` · Help `/migration/app/help` · Process board `/migration/app/process-board`
- Systems → Agents & copilots: `/broker/systems/agents` (Connections table + enable toggles for managers)
- AI Helpers Club (presentation): `/migration/app/ai-helpers` — characters Ava/Russ/JBhai/Dino/Tino; DB `ai_helper_characters` (not MCP permissions)
- Migration Ava MCP page: `/migration/mcp`
- Ava Surface: `/ava/surface`
- Amazenga: `/ava/amazenga` (Inspect · Quotes · Policy Management)
- Growth Radar: `/broker/growth-radar`
