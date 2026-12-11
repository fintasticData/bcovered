---
name: fd-mcp
description: >-
  Reviews, assesses, and continuously improves how Ava (and Russ) use the
  Fintastic Connections MCP layer: capability registry, entitlement vs coverage
  vs provider availability, Edge bcovered-mcp jobs, Migration Ava demo handlers,
  Surface capabilityGate, activity/run logs, and Level-4 approve gates. Use when
  the user says /fd-mcp, MCP activity, capability inventory, Connections,
  business_capabilities, migration/mcp, Ava Surface Inspect, authorizeCapability,
  or asks to improve Ava↔MCP wiring without inventing handlers.
---

# /fd-mcp — Ava ↔ MCP continuous improvement

Pair with `.cursor/skills/ava/SKILL.md` for chat UX and Working-on rules. This skill owns **capability lifecycle, gates, observability, and promotion demo → live**.

## Hard rules

1. **Never invent handlers.** Invoke only registry jobs that are registered + enabled + env-matched + ownership-matched.
2. **Keep dimensions separate.** Do not collapse these into one “status”:
   - `entitled` (audience/role)
   - `enabled` (Connections toggle)
   - `implementation_coverage` (implemented / demo / awaiting / …)
   - `provider_availability` (`connected` | `demo` | `disconnected` | `unknown`)
   - `mcp_status` (`observed` | `missing` | `demo-only`)
3. **No silent demo→live fallback.** Live + `browser_demo` / demo-only → refuse with a clear next step.
4. **Level-4 writes** (`task.create`, `sales.followup.create`, Surface bulk endorsements) need explicit Approve before execution.
5. **No raw PII** in MCP Activity / run logs (correlation ids, tool name, outcome, model id only).

## Two stacks (do not unify by accident)

| Stack | Path | Executes where | Activity |
| --- | --- | --- | --- |
| **Production Edge** | Shell Ava / CopilotPanel → `copilot-agent` → `bcovered-mcp` → RPC | Supabase Edge + Postgres | `copilot_actions` |
| **Migration / Surface proof** | `/migration/ava`, `/ava/surface` → local turn + inventory | Browser handlers | `localStorage` runLog (+ SQL ready) |

Migration journey keys (e.g. `ava.renewals.compare_motor`) are often **registry + browser only** until a real `bcovered-mcp` job exists. Marking them `connected` without an observed tool/RPC is a skill violation.

## RAP loop (default when user says /fd-mcp)

**R — Review** current wiring for the named capability or surface  
**A — Assess** gaps across the five dimensions + which stack runs it  
**P — Provide Plan** with ordered next steps, SQL if needed, and review navigation

### RAP output template

```markdown
## RAP — [capability_key or surface]

### Review
- Stack: Edge | Migration | Surface | dual
- Handler / execution: …
- Working on / audience: …
- Observed on: Capabilities | Activity | Coverage | Inspect

### Assess
| Dimension | Value | OK? |
| entitled | | |
| enabled | | |
| implementation_coverage | | |
| provider_availability | | |
| mcp_status | | |
- Gap / risk: …
- Tests: pass/fail or missing

### Plan
1. …
2. …
- SQL: single ALTER/INSERT statement (or “none”)
- SQL file: link to `supabase/migrations/….sql`
- Review after: routes below
```

## Capability lifecycle (add or promote)

Copy this checklist and track it:

```
Capability Progress:
- [ ] 1. Name: capability_key + handler_name + owner (ava|russ|shared) + io_class + approval_level
- [ ] 2. SQL seed/update in business_capabilities (+ enable default)
- [ ] 3. Mirror CAPABILITY_SEED / capabilityRegistry.ts
- [ ] 4. If Migration desk: MIGRATION_INVENTORY row + gap_next_step
- [ ] 5. If Surface: surface capability registry + capabilityGate behaviour
- [ ] 6. Execution path chosen (Edge job | browser demo | refuse-in-live)
- [ ] 7. Activity: runTool/runLog and/or copilot_log_action with correlation_id
- [ ] 8. Example utterance + Try-in-Ava path
- [ ] 9. Tests (role entitlement + live refuse demo)
- [ ] 10. Docs: CAPABILITY_INVENTORY.md row + HANDOVER note if journey-critical
```

### Where to edit

| Concern | Primary files |
| --- | --- |
| DB SoT | `public.business_capabilities`; migrations under `supabase/migrations/` |
| Edge seed / gate | `supabase/functions/copilot-agent/capabilityRegistry.ts` |
| Edge MCP jobs | `supabase/functions/bcovered-mcp/{core-jobs,sales-jobs,franchise}.ts` |
| Browser Connections | `src/copilot/capabilities.ts`, `intentions.ts`, `intentionStore.ts` |
| Migration inventory | `src/pages/migration/ava/services/availability.ts` |
| Migration turn / log | `migrationTurn.ts`, `runLog.ts`, `AvaSideChat` |
| Surface | `src/ava/surface/data/capabilityRegistry.ts`, `surfaceTurn.ts`, `HANDOVER.md` |
| Docs | `docs/fintastic/CONNECTIONS_LAYER.md`, `CAPABILITY_INVENTORY.md` |

### Invocation path choice

- **Live broker work** → `copilot-agent` + `authorizeCapabilityLocal` + `bcovered-mcp` + RPC (`x-data-category`).
- **Migration proof** → `migrationTurn` + `runTool` + runLog until Edge job exists; keep `mcp_status: demo-only`.
- **Surface** → `capabilityGate` → `SurfaceSpec`; refuse demo tools when `environment === 'live'`.
- **Switchboard** (`/migration/app/switchboard` Hub / future modes) → navigate or initiate only via registered destinations and MCP capabilities; never invent tile actions. See `docs/fintastic/SWITCHBOARD.md`.

## Chat contracts

Planner **`StepResult`**: `status`, `job`, `summary`, `data`, `receipt`, `input`, `links`.  
Intention UI state: Findings / Approvals / Results via `intentionStore.ts`.  
Always resolve **Working on** before tool choice (see Ava skill).

## Continuous-improvement triggers

Run RAP when any of these appear:

- Capability shows **demo** / **missing** / **disconnected** on `/migration/mcp`
- Ava answers with generic “no private files” instead of a registered job
- Activity run missing, or only local while Edge audit expected
- Coverage panel ≠ inventory ≠ Edge `tools/list`
- Promoting a Migration/Surface demo to live PAS/RPC
- New utterance/chip that has no `capability_key`
- Manager toggles on `/broker/systems/agents` do not match runtime behaviour

## Review navigation (post-change)

| Surface | Route | What to check |
| --- | --- | --- |
| Migration desk | `/migration/ava` | Work board + Ava rail; Working on; chips → board object |
| MCP console | `/migration/mcp` | **Capabilities** filters; **Activity** runs; **Coverage** gaps |
| Ava Surface | `/ava/surface` | Inspect → Capabilities / Gaps; live refuse demo |
| Broker desk | `/broker/ava-desk` | Same Migration desk inside shell |
| Shell Ava | Broker left panel → Ava | Chat / Findings / Approvals / Results / Jobs |
| Switchboard Hub | `/migration/app/switchboard` · Hub tab | Dense icon grid; honest collection/job/DEMO badges |
| Toggles | `/broker/systems/agents` | Connections enable/disable vs runtime gate |

## SQL reporting rule

If a change needs DB work, put a **single** `ALTER` / `INSERT` / `UPDATE` in chat and link the `.sql` migration file so it can be opened immediately. Prefer applying via Supabase MCP when available.

## Anti-patterns

- Inventing a handler name that is not in `business_capabilities` / `CAPABILITY_SEED`
- Marking `provider_availability: connected` without observed MCP tool or RPC
- Merging entitlement with coverage in UI copy or inventory
- Shipping live mode that silently uses `browser_demo` data
- Logging client names, IDs, or policy numbers into MCP Activity
- Adding a third copilot; route only Ava ↔ Russ

## Related

- Ava UX / routing: `.cursor/skills/ava/SKILL.md`
- Connections contract: `docs/fintastic/CONNECTIONS_LAYER.md`
- Inventory snapshot: `docs/fintastic/CAPABILITY_INVENTORY.md`
- Deeper path map: [reference.md](reference.md)
