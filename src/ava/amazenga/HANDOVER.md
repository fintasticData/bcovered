# Fintastic AZ — Amazenga handover

**Route:** `/ava/amazenga` (experimental)  
**Preserved:** `/ava/surface`, `/migration/ava`, `/migration/mcp`

## Phase 0 — Reuse inventory

| Asset | Location | Amazenga use |
| --- | --- | --- |
| SurfaceSpec + validateSpec | `src/ava/surface/types`, `engine/validateSpec.ts` | Shared presentation contract |
| SurfaceRenderer | `src/ava/surface/components/SurfaceRenderer.tsx` | Dynamic work surface |
| surfaceStore / surfaceTurn | `src/ava/surface/engine`, `services` | Turn + prefs; Amazenga wraps for rail/tray/context |
| Entity / relationship registries | `src/ava/surface/data/entityRegistry.ts` | Contextual relationships |
| Capability registry + gate | `data/capabilityRegistry.ts`, `surfaceTurn.capabilityGate` | fd-mcp dimensions; refuse live+browser_demo |
| Bulk L4 framework | `services/bulkFramework.ts` | Preview → approve → execute |
| Design studio / palettes | `components/DesignStudio.tsx`, `themes/palettes.ts` | Same prefs mutations as `workspace_controls` |
| SQL 0116 | `supabase/migrations/20261208_0116_ava_surface_prefs.sql` | Prefs / components / saved / bulk |
| Migration desks | `0113`–`0115`, `viewDb.ts` | Desk template patterns |
| Demo fixtures | `services/demoData.ts` | Consistent synthetic book |

**Do not remove** existing Surface or Migration routes during this experimental phase.

## fd-mcp PoC capability matrix

| capability_key | Stack | entitled | enabled | coverage | provider | mcp_status |
| --- | --- | --- | --- | --- | --- | --- |
| surface.renewals.upcoming | Surface | broker | yes | demo | demo | demo-only |
| surface.policies.for_customer | Surface | broker+customer | yes | demo | demo | demo-only |
| surface.quotes.list | Surface | broker+customer | yes | demo | demo | demo-only |
| surface.quotes.compare | Surface | broker+customer | yes | demo | demo | demo-only |
| surface.quotes.alternatives | Surface | broker | yes | demo | demo | demo-only |
| ava.quotes.alternatives_for_renewal | Migration mirror | broker | inventory | demo | demo | demo-only |
| ava.renewals.compare_motor | Migration mirror | customer/broker | inventory | demo | demo | demo-only |
| qe.compare_quotes | Edge later | broker | when key | missing | disconnected | missing |
| policies.get.personal | Edge | broker | when promoting | implemented | connected if observed | observed |
| surface.valuations.prepare_endorsements | Surface L4 | broker | yes | demo | demo | demo-only |
| surface.workspace.appearance | Surface | broker+customer | yes | demo | demo | demo-only |

Hard rules: never invent handlers; no silent demo→live fallback; L4 writes need Approve; no raw PII in activity logs.

## Architecture

```
AmazengaShell = AvaRail + WorkSurface + WorkingTray
  → WorkspaceContextPayload → gated surfaceTurn → SurfaceSpec → registry renderers
```

## Review navigation

1. `/ava/amazenga` — rail (Quotes, Policy Management), tray, audience Broker|Customer, layout/theme widget  
2. `/ava/surface` — prior Surface V1 unchanged  
3. `/migration/ava` — desk comparison  
4. `/migration/mcp` — Capabilities / Activity / Coverage honesty  
5. Amazenga Inspect — five fd-mcp dimensions + gaps  

## SQL

- Baseline: [20261208_0116_ava_surface_prefs.sql](../../../supabase/migrations/20261208_0116_ava_surface_prefs.sql)  
- Amazenga: [20261208_0117_amazenga_shell.sql](../../../supabase/migrations/20261208_0117_amazenga_shell.sql)

## Known limitations

- Surface/Amazenga turns remain rule/classifier-based (demo) until fal interpret is wired.  
- Bulk/pursuit SQL tables exist; client primarily uses local persistence with SQL schema ready.  
- `qe.compare_quotes` stays missing until QE key + observed tool.  
- Auto rhythm is opt-in and disabled by default.

## Post-implementation inspection (8 Apr 2026)

| Check | Result | Upgrade |
| --- | --- | --- |
| Appearance widget live prefs | Was snapshot-only in renderer | `WorkspaceControls` subscribes via `useSyncExternalStore` |
| Theme feedback | Silent | `setTheme` / `setDensity` toast notices |
| B-Covered Sakura discoverability | Buried in chip list | Featured callout + header **Sakura** + swatches |
| Invalid persisted theme | Risk of crash | `sanitizePrefs` + palette fallbacks |
| Region labeling | Conversation / Work surface / Working context | Shipped |
| fd-mcp demo refuse | Intact | Live + browser_demo still refuses |
| Routes preserved | `/ava/surface`, `/migration/ava` | Unchanged; Amazenga at `/ava/amazenga` |

### Review after upgrade

1. `/ava/surface` → Appearance (or ask “Show appearance widget”) → **Apply Sakura**  
2. Confirm nav turns Tsunami blue, accents Claret, KPIs Pastel Pink wash, success Casual Green  
3. Working context **Layout & look** reads `B-Covered Sakura · …`  
4. `/ava/amazenga` → Sakura header chip · Quotes · Policy Management · Inspect five dimensions
