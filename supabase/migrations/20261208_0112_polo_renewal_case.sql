-- Migration Ava: shared Polo renewal case records (task, offers, draft, delivery) + fixture cast update.
begin;

create table if not exists public.renewal_broker_tasks (
  id text primary key,
  renewal_id text not null,
  organisation_id uuid not null,
  client_id text not null,
  client_name text not null,
  vehicle_label text not null,
  assigned_broker_id text null,
  assigned_broker_name text not null,
  requested_basic_excess numeric not null,
  premium_ceiling numeric null,
  status text not null check (status in ('awaiting_broker', 'in_review', 'responded', 'cancelled')),
  original_request text not null,
  data_category text not null default 'sample' check (data_category in ('sample', 'live')),
  fingerprint text not null unique,
  correlation_id uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.renewal_quote_offers (
  id text primary key,
  renewal_id text not null,
  organisation_id uuid not null,
  label text not null,
  monthly_premium numeric not null,
  basic_excess numeric not null,
  courtesy_car_days int not null default 7,
  match text not null,
  note text not null default '',
  status text not null check (status in ('ready', 'pending', 'failed')),
  version int not null default 1,
  data_category text not null default 'sample',
  created_at timestamptz not null default now()
);

create table if not exists public.renewal_offer_drafts (
  id text primary key,
  renewal_id text not null,
  organisation_id uuid not null,
  offer_id text not null,
  offer_version int not null,
  terms jsonb not null default '{}'::jsonb,
  recipient_client_id text not null,
  recipient_name text not null,
  channel text not null default 'ava_thread',
  status text not null check (status in ('draft', 'awaiting_approval', 'sent', 'failed', 'awaiting_client_decision')),
  prepared_by text not null,
  correlation_id uuid null,
  data_category text not null default 'sample',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.renewal_offer_deliveries (
  id text primary key,
  draft_id text not null,
  renewal_id text not null,
  organisation_id uuid not null,
  offer_id text not null,
  offer_version int not null,
  terms jsonb not null default '{}'::jsonb,
  recipient_client_id text not null,
  recipient_name text not null,
  channel text not null default 'ava_thread',
  status text not null check (status in ('draft', 'awaiting_approval', 'sent', 'failed', 'awaiting_client_decision')),
  provider_ref text null,
  simulated boolean not null default true,
  correlation_id uuid null,
  data_category text not null default 'sample',
  dispatched_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists renewal_broker_tasks_renewal_idx on public.renewal_broker_tasks (renewal_id);
create index if not exists renewal_quote_offers_renewal_idx on public.renewal_quote_offers (renewal_id);
create index if not exists renewal_offer_deliveries_recipient_idx on public.renewal_offer_deliveries (recipient_client_id);

alter table public.renewal_broker_tasks enable row level security;
alter table public.renewal_quote_offers enable row level security;
alter table public.renewal_offer_drafts enable row level security;
alter table public.renewal_offer_deliveries enable row level security;

-- Sample-category demo policies: authenticated members of the organisation may read/write sample rows.
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'renewal_broker_tasks' and policyname = 'renewal_broker_tasks_sample_org') then
    create policy renewal_broker_tasks_sample_org on public.renewal_broker_tasks
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'renewal_quote_offers' and policyname = 'renewal_quote_offers_sample_org') then
    create policy renewal_quote_offers_sample_org on public.renewal_quote_offers
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'renewal_offer_drafts' and policyname = 'renewal_offer_drafts_sample_org') then
    create policy renewal_offer_drafts_sample_org on public.renewal_offer_drafts
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'renewal_offer_deliveries' and policyname = 'renewal_offer_deliveries_sample_org') then
    create policy renewal_offer_deliveries_sample_org on public.renewal_offer_deliveries
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
end $$;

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
    "assignedBroker": {"name": "Lerato Molefe", "role": "broker"},
    "current": { "monthlyPremium": 850, "basicExcess": 5000, "courtesyCarDays": 7 },
    "offer": { "monthlyPremium": 950, "basicExcess": 7500, "courtesyCarDays": 7 },
    "alternatives": [
      {"id":"option-a","label":"Option A","monthlyPremium":930,"basicExcess":5000,"courtesyCarDays":7},
      {"id":"option-b","label":"Option B","monthlyPremium":890,"basicExcess":7500,"courtesyCarDays":7}
    ],
    "worklistExtras": [
      {"id":"renewal-sipho-corolla","clientName":"Sipho Dlamini","vehicleLabel":"Corolla","reason":"Quote expires today"},
      {"id":"renewal-ayesha-swift","clientName":"Ayesha Khan","vehicleLabel":"Swift","reason":"Mileage needed"}
    ],
    "insurerReason": null
  }'::jsonb
)
on conflict (fixture_key) do update
  set label = excluded.label,
      payload = excluded.payload,
      verified_at = now();

insert into public.business_capabilities (
  capability_key, business_name, description, family, io_class, approval_level,
  handler_kind, handler_name, environments, implementation_status, enabled, owned_by_copilot
)
values
  ('ava.offers.prepare', 'Prepare renewal offer', 'Create a versioned draft offer for client decision', 'quotations', 'write', 2,
   'mcp_job', 'ava.offers.prepare', array['sample'], 'implemented', true, 'ava'),
  ('ava.offers.send_for_decision', 'Send offer for client decision', 'Approve and simulate dispatch of a prepared renewal offer', 'quotations', 'write', 4,
   'mcp_job', 'ava.offers.send_for_decision', array['sample'], 'implemented', true, 'ava')
on conflict (capability_key, version) do update
  set enabled = excluded.enabled,
      implementation_status = excluded.implementation_status,
      business_name = excluded.business_name,
      updated_at = now();

commit;
