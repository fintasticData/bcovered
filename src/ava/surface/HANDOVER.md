# Ava Surface V1 — handover (all phases)

## Route

| Path | Purpose |
| --- | --- |
| `/ava/surface` | Independent experimental adaptive workspace |
| `/ava/amazenga` | Fintastic AZ Amazenga shell (rail · surface · tray) — see `src/ava/amazenga/HANDOVER.md` |
| `/migration/ava` | Existing Migration Ava desk (unchanged) |
| `/migration/mcp` | MCP inventory (unchanged) |

## Architecture

| Layer | Location | Responsibility |
| --- | --- | --- |
| MCP / capabilities | `data/capabilityRegistry.ts` + `business_capabilities` | What can be done |
| Ava orchestration | `services/surfaceTurn.ts` | What should be done → SurfaceSpec |
| Surface engine | `engine/validateSpec.ts` + `components/SurfaceRenderer.tsx` | How it is presented |
| Prefs | `themes/palettes.ts` + `surfaceStore` | Layout / theme / density / width |

## Phases delivered

1. **Shell** — route, 6 layouts, 6 palettes, density/width, My Day, composer  
2. **Discovery** — entity/relationship/glossary registries, inspection panel, SQL component registry  
3. **Orchestration** — validated SurfaceSpec, multi-object responses, save/reopen workspace  
4. **Bulk** — preview → L4 approve → execute → per-row outcomes + pursuits + idempotency  
5. **Hardening** — demo/live refusal (no silent fallback), Vitest ladder, docs  

## SQL

- [supabase/migrations/20261208_0116_ava_surface_prefs.sql](../../../supabase/migrations/20261208_0116_ava_surface_prefs.sql)

Applied on **bcovered** (`cgwgmzpcrvimoqaxgoop`) as `ava_surface_prefs_0116`.

```sql
-- Core alter/create (see full file for RLS + seed)
CREATE TABLE public.surface_workspace_prefs (...);
CREATE TABLE public.surface_components (...);
CREATE TABLE public.surface_saved_workspaces (...);
CREATE TABLE public.surface_bulk_jobs (...);
```

## Review navigation

1. Open `/ava/surface` (Demo banner visible).  
2. Confirm My Day KPIs + revalue recommendation table.  
3. Design studio → switch Conversation / Split / Grid / Executive / Focus / Canvas — conversation preserved.  
4. Ask: `Show my customers` → `Show customers with multiple policies` → `Add their monthly premiums` → `Show this as a chart instead`.  
5. Ask: `Identify vehicles insured for more than market value` → `Prepare endorsements…` → `Apply these to the selected customers`.  
6. Inspect → Capabilities / Entities / Components / Bulk / Gaps.  
7. Toggle **Live** — demo capabilities must refuse (error_state), not fall back.  
8. Migration Ava still at `/migration/ava`.

## Tests

`npx vitest run src/ava/surface/__tests__/surfaceEngine.test.ts`

## Market polish (post V1 hardening)

- Fraunces + Outfit typography, atmospheric backgrounds, motion (rise / chart grow / busy pulse) with reduced-motion respect  
- Layout switcher in sticky header; human context rail (no JSON dumps)  
- Role sync from `useMe`, live-mode confirmation modal, toast notices, first-run onboarding  
- Clickable My Day KPIs, select-all grids, empty states, Cmd/Ctrl+Enter composer  
- Trust bar distinguishes demo vs live; demo tools refuse in live mode  

## Known limitations

- Surface turn is rule/classifier-based (demo), not yet Flash-backed for every utterance.  
- Bulk jobs are in-memory for the browser session; SQL tables ready for persistence wiring.  
- Live PAS reads not wired — demo fixtures are explicit.  
- Migration Ava ObjectHost and Surface renderer are parallel; shared package extraction is next IP step.

## Recommended next steps

1. Persist prefs/saved/bulk to new SQL tables.  
2. Point Surface reads at existing RPCs behind `business_capabilities`.  
3. Extract `src/ava/surface` as Fintastic Surface package boundary.  
4. Wire fal `/interpret` for open utterances like Migration Ava.
