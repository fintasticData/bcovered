# Connections layer — execute contract

## Principle

**Build the capability once. Make it available wherever the business needs it.**  
Traditional UIs and Ava/Russ share the same registered handlers (MCP jobs → RPCs).

## Flow

```text
UI / Ava panel / Bulk / Trix
        │
        ▼
business_intentions (optional compose)
        │
        ▼
business_capabilities (authorise)
        │
        ▼
MCP job (bcovered-mcp) → Postgres RPC (RLS + data_category)
        │
        ▼
intention_runs / copilot_actions (audit)
```

## Approval levels

| Level | Meaning | Ava/Russ behaviour |
| --- | --- | --- |
| 1 | Read | Auto if permitted |
| 2 | Analyse | Auto; label confirmed vs potential |
| 3 | Prepare / controlled legacy writes | Allowed when registered |
| 4 | Controlled execution | `task.create` / `sales.followup.create` require explicit approve |
| 5 | Restricted | Not used in this slice |

## Gate

- Edge: `authorizeCapabilityLocal` in `capabilityRegistry.ts`, enforced in `copilot-agent` `McpClient.call`.
- DB: `fc_authorize_capability`, `fc_list_capabilities`, `fc_set_capability_enabled`.
- Browser: `src/copilot/capabilities.ts`, intention runner `src/copilot/intentions.ts`.

## Runtime types

Planner `StepResult` remains the chat contract (`status`, `job`, `summary`, `receipt`, `input`, `links`).  
Intention session state powers Findings / Approvals / Results tabs (`intentionStore.ts`).

## Process metadata (Universal Operations)

Columns on `business_capabilities` (migration `20261211_0134_capability_process_metadata.sql`):

| Column | Purpose |
| --- | --- |
| `bulk_support` | Capability can run against a selection / collection |
| `processing_mode` | same_action · individual · grouped · parallel · sequential · conditional · recurring · comparative |
| `initiation_channels` | item · selection · ava · automation |
| `side_effects` | JSON array of side-effect labels |
| `reversibility` | none · reassign · cancel_job · … |
| `execution_limits` | JSON limits (rate, max records, …) |

Exposed by `fc_list_capabilities`. Collections: `work_collections` + RPCs (`20261211_0135_work_collections.sql`). App shell: `/migration/app`.

## Migration

[`supabase/migrations/20261204_0104_fintastic_connections_registry.sql`](../../supabase/migrations/20261204_0104_fintastic_connections_registry.sql)  
[`supabase/migrations/20261211_0134_capability_process_metadata.sql`](../../supabase/migrations/20261211_0134_capability_process_metadata.sql)  
[`supabase/migrations/20261211_0135_work_collections.sql`](../../supabase/migrations/20261211_0135_work_collections.sql)
