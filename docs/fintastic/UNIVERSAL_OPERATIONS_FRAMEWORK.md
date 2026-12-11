# Universal Operations Framework (Fintastic ABC / B-Covered)

**Shell:** `/migration/app` — future live product entry  
**Code:** `src/migration-app/`  
**MCP SoT:** `public.business_capabilities`  
**Process engine:** `automation_jobs` / `automation_job_steps`  
**Collections:** `public.work_collections`

## Philosophy

- Manage individually when necessary.
- Manage collectively whenever possible.
- Automate wherever appropriate.
- Intervene when exceptions arise.

The unit of work is an **instruction** that can operate on one record, many records, or a portfolio — not a screen or form.

## Seven building blocks

| # | Block | Meaning |
| --- | --- | --- |
| 01 | **Item** | An individual asset, policy, customer, claim, prospect, etc. |
| 02 | **Collection** | A group of records to work with (saved / live / generated / imported). |
| 03 | **Relationship** | How records connect; navigation preserves context. |
| 04 | **Action** | Something done to one or many records (shared action matrix). |
| 05 | **Process** | Coordinated sequence of actions with job progress and exceptions. |
| 06 | **Journey** | Progression toward a customer or business objective (often cyclical). |
| 07 | **Automation** | Process initiated by schedule, event, or condition. |

**Ava** understands and orchestrates all seven via registered MCP capabilities only.

## Views

| View | Role |
| --- | --- |
| **Item View** | Core facts, status, related records, documents, history, available actions/processes, Ask Ava. |
| **List View** | Search, filter, multi-select, metrics, bulk bar. |
| **Process View** | Parent job + child steps; pause/cancel/retry; approvals; survives session close. |

Desktop: list + right slide-out item. Mobile: full-screen item, long-press, multi-select, bottom sheets.

Trix, grids, cards, and risk-twin visuals remain alternative representations of the same records.

## Four initiation paths → one capability

1. Individual item  
2. Selected records (collection / multi-select)  
3. Ask Ava (natural language)  
4. Automation (schedule / event)

All paths: **Validate · Authorise · Plan · Execute** through MCP (`authorizeCapabilityLocal` / `fc_authorize_capability`).

## Processing modes

`same_action` · `individual` · `grouped` · `parallel` · `sequential` · `conditional` · `recurring` · `comparative`

Stored on `business_capabilities.processing_mode` with `bulk_support` and `initiation_channels`.

## Freeze boundaries (this programme)

**Do not modify for framework work:**

- Marketing `/migration` (MigrationLayout product/about/contact pages)
- Existing `/migration/ava` proof desk behaviour (ObjectHost, migrationTurn)
- Production `/broker/*` Customer Area, Trix, workboards (reuse APIs only)
- `/my/*` customer portal pages (reuse concierge APIs only)
- `/ava/surface`, `/ava/amazenga` (reference patterns; do not fork in place)

**Build new under:** `/migration/app` + `src/migration-app/`.

## Cutover note

When parity is reached, `/migration/app` becomes the primary live entry. Legacy `/broker` remains until an explicit decommission plan. No DNS/route swap in the framework programme itself.

## Related

- Fintastic Switchboard Hub: [`SWITCHBOARD.md`](SWITCHBOARD.md) · `/migration/app/switchboard`
- Capability inventory: [`CAPABILITY_INVENTORY.md`](CAPABILITY_INVENTORY.md)
- Connections contract: [`CONNECTIONS_LAYER.md`](CONNECTIONS_LAYER.md)
- Ava Leads (first E2E bulk path): [`AVA_LEADS.md`](AVA_LEADS.md)
- Coverage matrix: [`UNIVERSAL_OPERATIONS_COVERAGE.md`](UNIVERSAL_OPERATIONS_COVERAGE.md)
- Handover: [`src/migration-app/HANDOVER.md`](../../src/migration-app/HANDOVER.md)
