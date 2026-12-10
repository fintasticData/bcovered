-- Business & Fleet: opaque resume handoff + mileage observations + tracker fitment.
-- Reuses business_profiles / commercial_assets — no parallel PAS.
-- Sample UI may operate in-memory; these tables back live persistence when entitled.

create table if not exists public.business_fleet_resume_tokens (
  token uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.organisations(id),
  business_profile_id uuid references public.business_profiles(id),
  intent text not null,
  source text not null default 'migration',
  data_mode text not null default 'sample'
    check (data_mode in ('sample', 'live')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);

create index if not exists business_fleet_resume_tokens_expiry_idx
  on public.business_fleet_resume_tokens (expires_at)
  where consumed_at is null;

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
  source_ref text,
  validation_state text not null default 'accepted'
    check (validation_state in ('accepted', 'held', 'superseded', 'rejected')),
  supersedes_id uuid references public.vehicle_mileage_readings(id),
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists vehicle_mileage_readings_asset_obs_idx
  on public.vehicle_mileage_readings (tenant_id, commercial_asset_id, observed_at desc);

create table if not exists public.tracker_fitment_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  business_profile_id uuid not null references public.business_profiles(id),
  commercial_asset_id uuid not null references public.commercial_assets(id) on delete cascade,
  status text not null
    check (status in (
      'not_required', 'unknown', 'requested', 'booked', 'installed', 'evidence_verified', 'exception'
    )),
  provider_ref text,
  device_id text,
  fitment_date date,
  evidence_doc_id uuid,
  feed_connected boolean not null default false,
  feed_last_update timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tracker_fitment_requests_asset_idx
  on public.tracker_fitment_requests (tenant_id, commercial_asset_id);

alter table public.business_fleet_resume_tokens enable row level security;
alter table public.vehicle_mileage_readings enable row level security;
alter table public.tracker_fitment_requests enable row level security;
