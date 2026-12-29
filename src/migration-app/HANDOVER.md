# Migration App — Universal Operations Handover

## Routes

| Path | Purpose |
| --- | --- |
| `/app` | Redirect → My Day (mobile Home) |
| `/app/my-day` | Mobile Home: greeting, AI Helpers strip, quick tiles, Ask Ava, exception KPIs |
| `/app/switchboard` | **Fintastic Switchboard Hub** — dense icon grid (see · select · initiate) |
| `/app/ai-helpers` | AI Helpers Club — Meet your team (Ava, Russ, JBhai, Dino, Tino) |
| `/app/ai-helpers/:characterKey` | Character detail — jobs, capabilities, deep links |
| `/app/ava` | Full-screen Ask Ava (bottom-tab centre) |
| `/app/collections` | List / generate work collections |
| `/app/collections/:id` | DynamicCollectionView + bulk ProcessLauncher |
| `/app/processes` | automation_jobs monitor |
| `/app/processes/:jobId` | Process View |
| `/app/items/:entityType/:id` | Universal Item View |
| `/app/concierge` | Concierge workspace + event→process map |
| `/app/journeys` | Validation journeys + coverage |
| `/app/demos` | Runnable demo process hub |
| `/app/demos/call-me-back` | Call me back — targeted quote (3-step wizard) |
| `/app/demos/my-vehicles` | Demo My Vehicles collection |
| `/app/help` | Help & process guide |
| `/app/process-board` | Trix-style client process at a glance |
| `/mcp` | MCP Capabilities / Activity / Coverage (unchanged) |

**Mobile chrome:** bottom tabs Home · **Hub** (Switchboard) · Ava · Lists · Process. Role chips on Home (`Try as`). Always **DEMO** / sample until live cutover. Item/process overlays are full-screen on phone; Ava is a dedicated route.

**Switchboard:** `src/migration-app/switchboard/` — Compact Adaptive Surfaces are layout modes of this Hub. Architecture: [`docs/fintastic/SWITCHBOARD.md`](../../docs/fintastic/SWITCHBOARD.md).

**DEMO persistence:** `src/migration-app/services/demoRecordStore.ts` (localStorage, `data_category: sample`). Call me back writes quote requests + reusable packs. Ava in-chat CRUD: say “add a vehicle…” → thin form (`InlineItemForm`) → `demo.vehicle.upsert` (demo-only). Quote counts by status on Home, Jobs, and Ava (“quote counts”). MCP keys `demo.call_me_back.request` / `demo.vehicle.upsert` are **demo-only** — no Edge jobs invented.

**Frozen (do not modify for this programme):** `/` marketing, `/ava` desk, `/broker/*`, `/my/*`.

## Package

`src/migration-app/` — layout, WorkingOn context, Universal Item/List/Process components, entity/action/journey config, collectionsApi, leadsDiscovery, myDay, portfolioIntelligence.

## Database

| Migration | Purpose |
| --- | --- |
| [`supabase/migrations/20261211_0134_capability_process_metadata.sql`](../../supabase/migrations/20261211_0134_capability_process_metadata.sql) | bulk_support, processing_mode, initiation_channels, … + fc_list_capabilities |
| [`supabase/migrations/20261211_0135_work_collections.sql`](../../supabase/migrations/20261211_0135_work_collections.sql) | work_collections + RPCs + automation_jobs.collection_id |

Applied on **bcovered** (`cgwgmzpcrvimoqaxgoop`) via Supabase MCP.

```sql
ALTER TABLE public.business_capabilities
  ADD COLUMN IF NOT EXISTS bulk_support boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS processing_mode text NOT NULL DEFAULT 'individual';
-- … see 0134 for full statement

CREATE TABLE public.work_collections ( ... );
```

## First E2E (lead discovery)

1. Open `/app` (sign in for tenant RPCs).
2. Ava rail: “Get me 10 fleet insurance leads in Cape Town” **or** Collections → Generate fleet prospects.
3. Opens `/app/collections/:id` with selectable prospects.
4. Bulk → Run process → ProcessLauncher → `ava.leads.run_now` → JobMonitor.
5. My Day “New qualified prospects” deep-links to latest prospect collection.

## Demo vs live

- Empty prospect pool → labelled demo refs inside a **real** `work_collections` row (`source.demo_fallback`).
- Live mode must not silently substitute demo MCP handlers (fd-mcp rule).
- Portfolio observations are explicitly **unverified** until PAS fields exist.

## Tests

```bash
npx vitest run src/migration-app/__tests__/framework.test.ts
```

## Cutover checklist (not executed in this programme)

- [ ] Parity on six journeys for entitled roles
- [ ] MCP Coverage gaps closed or honestly planned
- [ ] `/app` set as primary authenticated entry
- [ ] Legacy `/broker` retained until decommission plan
- [ ] Marketing `/` remains public site until DNS cutover

## Docs

- [`docs/fintastic/UNIVERSAL_OPERATIONS_FRAMEWORK.md`](../../docs/fintastic/UNIVERSAL_OPERATIONS_FRAMEWORK.md)
- [`docs/fintastic/UNIVERSAL_OPERATIONS_COVERAGE.md`](../../docs/fintastic/UNIVERSAL_OPERATIONS_COVERAGE.md)
