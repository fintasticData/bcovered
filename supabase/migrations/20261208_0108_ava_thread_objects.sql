-- Migration Ava: persisted thread object descriptors and active record context.
begin;

create table if not exists public.ava_threads (
  id text primary key,
  tenant_id uuid null references public.organisations(id),
  owner_user_id uuid not null,
  data_category text not null check (data_category in ('sample', 'live')),
  selected jsonb null,
  displayed_order text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ava_thread_objects (
  id uuid primary key default gen_random_uuid(),
  thread_id text not null references public.ava_threads(id) on delete cascade,
  instance_id text not null,
  component text not null,
  data_ref text not null,
  freshness text not null default 'snapshot' check (freshness in ('snapshot', 'live')),
  descriptor jsonb not null default '{}'::jsonb,
  correlation_id uuid null,
  created_at timestamptz not null default now(),
  unique (thread_id, instance_id)
);

create index if not exists ava_thread_objects_thread_idx on public.ava_thread_objects (thread_id);

alter table public.ava_threads enable row level security;
alter table public.ava_thread_objects enable row level security;

commit;
