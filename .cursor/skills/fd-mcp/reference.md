# /fd-mcp reference — Ava ↔ MCP path map

Read only when promoting a capability, debugging Activity mismatch, or extending inventories.

## Production Edge flow

```text
Shell Ava (CopilotPanel)
  → optional business_intentions
  → copilotApi.turn → Edge copilot-agent /turn
      → tools/list + rule planner (not free LLM tool-pick)
      → authorizeCapabilityLocal (registry + enabled + env + ownership + L4)
      → McpClient.call → bcovered-mcp /mcp
      → Postgres RPC (RLS + x-data-category)
  → copilot_log_action → copilot_actions
```

Key paths:

- `src/broker/shell/ShellAvaPanel.tsx`, `src/broker/copilot/CopilotPanel.tsx`
- `src/copilot/api.ts`
- `supabase/functions/copilot-agent/`
- `supabase/functions/bcovered-mcp/`

## Migration Ava flow

```text
/migration/ava AvaSideChat
  → build_view protocol (openView) OR
  → migrationTurn regex handlers → runTool → runLog OR
  → qeViaAva (QE API, logged as MCP-style activity) OR
  → falApi.answer (chat only — no MCP job)
  → ObjectHost mounts work objects on desk
```

Key paths:

- `src/pages/migration/ava/` (`AvaWorkspacePage`, `AvaSideChat`, `DeskCanvas`, `ObjectHost`, `McpPage`, `ActivityDrawer`)
- `services/migrationTurn.ts`, `availability.ts`, `runLog.ts`, `openView.ts`, `qeViaAva.ts`
- Activity store key: `bcovered_migration_mcp_runs_v1` (localStorage)

## Ava Surface flow

```text
/ava/surface
  → surfaceTurn / classifier
  → capabilityGate
  → SurfaceSpec → renderer
  → L4 bulk: preview → approve → execute (in-memory until persisted)
```

Live environment refuses `execution: browser_demo`. See `src/ava/surface/HANDOVER.md`.

## Dimension cheat sheet

| Field | Means | Typical UI |
| --- | --- | --- |
| `entitled` | Role in `audiences` | Hidden vs visible capability |
| `enabled` | Connections toggle | Systems → Agents |
| `implementation_coverage` | How far built | Coverage tab |
| `provider_availability` | Backend reachability | connected / demo / disconnected |
| `mcp_status` | Seen on MCP server? | observed / missing / demo-only |
| `approval_level` | 1–5 gate | Approvals tab / Approve chip |

## SQL touchpoints (examples)

- Connections registry: `supabase/migrations/20261204_0104_fintastic_connections_registry.sql`
- Migration Ava caps: `supabase/migrations/20261208_0110_migration_ava_capabilities.sql`
- Run correlation: `supabase/migrations/20261208_0106_mcp_run_correlation.sql`
- My Day widgets: `supabase/migrations/20261208_0115_ava_my_day_widgets.sql`

Prefer listing the exact migration that matches the change; do not invent new tables when extending `business_capabilities`.

## Tests to extend

- `src/pages/migration/ava/__tests__/migrationAva.test.ts` — role entitlement, turn outcomes
- Surface engine tests — live refuse of demo capabilities

## Known intentional gaps

1. Edge MCP job list ≠ Migration journey inventory (browser executes many demos).
2. Activity: Migration UI often localStorage-only; DB correlation columns exist but are not the sole UI source yet.
3. Live PAS / book reads largely unwired for Migration desk.
4. Surface bulk jobs still in-memory.
5. Planner on Edge is rule-based by design.
