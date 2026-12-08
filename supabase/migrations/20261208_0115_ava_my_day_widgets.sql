-- My Day personal widget layouts (tenant · user · role) + team defaults.
begin;

create table if not exists public.ava_my_day_widget_instances (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  role_key text not null,
  layout_version int not null default 1,
  widget_type text not null,
  position jsonb not null default '{}'::jsonb,
  size jsonb not null default '{"w":1,"h":1}'::jsonb,
  bindings jsonb not null default '{}'::jsonb,
  data_category text not null default 'sample'
    check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ava_my_day_widget_instances_user_idx
  on public.ava_my_day_widget_instances (tenant_id, user_id, role_key, data_category);

create table if not exists public.ava_my_day_team_defaults (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  role_key text not null,
  version int not null default 1,
  published_at timestamptz null,
  owner_user_id uuid null,
  widgets jsonb not null default '[]'::jsonb,
  data_category text not null default 'sample'
    check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, role_key, version, data_category)
);

alter table public.ava_my_day_widget_instances enable row level security;
alter table public.ava_my_day_team_defaults enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'ava_my_day_widget_instances' and policyname = 'ava_my_day_widget_instances_sample') then
    create policy ava_my_day_widget_instances_sample on public.ava_my_day_widget_instances
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ava_my_day_team_defaults' and policyname = 'ava_my_day_team_defaults_sample') then
    create policy ava_my_day_team_defaults_sample on public.ava_my_day_team_defaults
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
end $$;

grant select, insert, update, delete on public.ava_my_day_widget_instances to anon, authenticated;
grant select, insert, update, delete on public.ava_my_day_team_defaults to anon, authenticated;

commit;
