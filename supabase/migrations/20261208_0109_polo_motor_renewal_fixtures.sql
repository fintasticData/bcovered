-- Migration Ava: labelled sample fixture registry for the Polo private-motor renewal proof.
-- Application services read the TS fixture; this table records demo metadata for MCP Coverage.
begin;

create table if not exists public.migration_demo_fixtures (
  fixture_key text primary key,
  label text not null,
  domain text not null,
  data_category text not null default 'sample' check (data_category in ('sample', 'live')),
  payload jsonb not null default '{}'::jsonb,
  verified_at timestamptz not null default now()
);

alter table public.migration_demo_fixtures enable row level security;

insert into public.migration_demo_fixtures (fixture_key, label, domain, payload)
values (
  'polo_motor_renewal_naidoo',
  'Demo sample — Polo motor renewal',
  'renewals',
  '{
    "clientName": "Priya Naidoo",
    "vehicleLabel": "2019 VW Polo",
    "current": { "monthlyPremium": 850, "basicExcess": 5000, "courtesyCarDays": 7 },
    "offer": { "monthlyPremium": 950, "basicExcess": 7500, "courtesyCarDays": 7 },
    "insurerReason": null
  }'::jsonb
)
on conflict (fixture_key) do update
  set label = excluded.label,
      payload = excluded.payload,
      verified_at = now();

commit;
