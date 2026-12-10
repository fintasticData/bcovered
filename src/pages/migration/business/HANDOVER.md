# Business & Fleet — review handover

**Entry requirement:** all customer journeys start from `/migration` (Personal | Business).

## Data / provider modes

| Label | Meaning |
| --- | --- |
| data mode · sample | In-memory fleet register + synthetic workbook (default) |
| provider · gated | QE Business Motor live off (`VITE_QE_BUSINESS_MOTOR_LIVE` ≠ true) |
| broker_refer | Held / non-motor / premises paths |

## Routes

| Path | Purpose |
| --- | --- |
| `/migration` | Public homepage (personal cover). Business is menu-only: Personal / Business expanders |
| `/migration/business` | Business front door; Fleet first; other risks beside |
| `/migration/business/fleet` | Scoped fleet register, import review, Ava ask, quote preview |
| `/migration/business/risks` | Capture-and-refer commercial families |
| `/migration/cartrack` | Marketing / product handoff (not live fitment API) |
| `/migration/ava` | Ava desk — fleet capabilities registered in MCP inventory |
| `/migration/mcp` | Capability coverage including fleet.* |

Deep link override: `VITE_BUSINESS_FLEET_DEEP_LINK` (defaults to `/migration/business/fleet`). Resume uses opaque `?resume=` token only — no customer PII in the URL.

## Review navigation

1. Desktop + mobile: open **Business** expander in the header → **Fleet & vehicle cover** (Business is not on the homepage body).
2. From Business page **Upload a fleet list** → resume banner → import dry-run (9/1/1/1).
3. Company switcher: Ubuntu Foods vs Spice Café — second business cannot see first register.
4. Count chips: Vehicles / Confirmed on cover / Quote-ready / Tracking evidence needed / Renewals due.
5. Ask Ava: “Which vans still need tracker evidence?” → tracking filter.
6. Select quote-ready + held → **Prepare quotes for eligible** → partial preview (sample / gated).
7. Vehicle drawer → Mileage (newer vs older mi) · Cartrack (request fitment) · Cover.
8. Personal journey regression: `/migration/car-insurance#quote` unchanged.
9. MCP: `/migration/mcp` search `fleet`.

## SQL

- [`supabase/migrations/20261210_0125_business_fleet_resume_mileage.sql`](../../../../supabase/migrations/20261210_0125_business_fleet_resume_mileage.sql)

```sql
create table if not exists public.vehicle_mileage_readings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  business_profile_id uuid not null references public.business_profiles(id),
  commercial_asset_id uuid not null references public.commercial_assets(id) on delete cascade,
  original_value numeric not null,
  original_unit text not null check (original_unit in ('km', 'mi')),
  canonical_km numeric not null,
  observed_at timestamptz not null,
  source_type text not null check (source_type in ('manual', 'import', 'connected')),
  validation_state text not null default 'accepted',
  received_at timestamptz not null default now()
);
```

## Tests

`npx vitest run src/pages/migration/business/__tests__/fleetStore.test.ts`

## Not yet live

- QE Business Motor partner generate/poll (adapter types in `src/lib/qe/businessMotor.ts` only)
- Cartrack API feed (manual / product handoff status machine only)
- Async document-store import jobs against entitled storage
