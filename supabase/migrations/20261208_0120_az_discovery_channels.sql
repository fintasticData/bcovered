-- Fintastic AZ — Discovery datasets, Smart Queries, Channel Gateway autonomy
-- Project: cgwgmzpcrvimoqaxgoop (bcovered)
begin;

create table if not exists public.az_datasets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  workspace_id text not null,
  name text not null,
  source text not null check (source in ('upload', 'catalogue', 'synthetic')),
  data_category text not null default 'sample' check (data_category in ('sample', 'live')),
  row_count int not null default 0,
  linked_entity text,
  link_confirmed boolean not null default false,
  profile jsonb not null default '{}'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.az_dataset_fields (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.az_datasets(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  name text not null,
  inferred_type text not null default 'string',
  null_count int not null default 0,
  distinct_count int not null default 0,
  sample_values jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.az_dataset_profiles (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.az_datasets(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  quality_score int not null default 0,
  null_rate numeric not null default 0,
  duplicate_row_estimate int not null default 0,
  key_candidates jsonb not null default '[]'::jsonb,
  date_range jsonb,
  join_hints jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.az_smart_queries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  workspace_id text not null,
  title text not null,
  skill text not null check (skill in ('descriptive', 'variance_compare', 'join_validate')),
  dataset_id uuid references public.az_datasets(id) on delete set null,
  params jsonb not null default '{}'::jsonb,
  audiences text[] not null default array['broker']::text[],
  interest_tags text[] not null default '{}'::text[],
  last_run_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.az_user_interests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_key text not null,
  role text not null default 'broker',
  interests text[] not null default '{}'::text[],
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_key)
);

create table if not exists public.az_channel_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  correlation_id text not null,
  idempotency_key text not null,
  channel text not null check (channel in ('email', 'whatsapp', 'voice')),
  received_at timestamptz not null default now(),
  from_address_hash text,
  subject text,
  intent text,
  flow text check (flow is null or flow in ('DataFlow', 'ActionFlow')),
  matched_capability text,
  auth_status text not null default 'address_only',
  status text not null default 'received',
  response_summary text,
  exception text,
  claimed_by text,
  audit jsonb not null default '[]'::jsonb,
  pii_refs text[] not null default '{}'::text[],
  data_category text not null default 'sample' check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now(),
  unique (tenant_id, idempotency_key)
);

create table if not exists public.az_channel_autonomy (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  org_key text not null default 'bcovered',
  role text not null,
  capability_key text not null,
  max_autonomy text not null check (max_autonomy in ('refuse', 'propose', 'execute_read', 'execute_with_approval')),
  requires_verified_identity boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, role, capability_key)
);

create index if not exists az_datasets_tenant_ws_idx on public.az_datasets (tenant_id, workspace_id);
create index if not exists az_smart_queries_tenant_ws_idx on public.az_smart_queries (tenant_id, workspace_id);
create index if not exists az_channel_requests_tenant_status_idx on public.az_channel_requests (tenant_id, status, received_at desc);

alter table public.az_datasets enable row level security;
alter table public.az_dataset_fields enable row level security;
alter table public.az_dataset_profiles enable row level security;
alter table public.az_smart_queries enable row level security;
alter table public.az_user_interests enable row level security;
alter table public.az_channel_requests enable row level security;
alter table public.az_channel_autonomy enable row level security;

drop policy if exists az_datasets_tenant on public.az_datasets;
create policy az_datasets_tenant on public.az_datasets
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ));

drop policy if exists az_dataset_fields_tenant on public.az_dataset_fields;
create policy az_dataset_fields_tenant on public.az_dataset_fields
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ));

drop policy if exists az_dataset_profiles_tenant on public.az_dataset_profiles;
create policy az_dataset_profiles_tenant on public.az_dataset_profiles
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ));

drop policy if exists az_smart_queries_tenant on public.az_smart_queries;
create policy az_smart_queries_tenant on public.az_smart_queries
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ));

drop policy if exists az_user_interests_tenant on public.az_user_interests;
create policy az_user_interests_tenant on public.az_user_interests
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ));

drop policy if exists az_channel_requests_tenant on public.az_channel_requests;
create policy az_channel_requests_tenant on public.az_channel_requests
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ));

drop policy if exists az_channel_autonomy_tenant on public.az_channel_autonomy;
create policy az_channel_autonomy_tenant on public.az_channel_autonomy
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ));

commit;
