-- Firm up Ava view persistence for Demo (sample) and signed-in users:
-- desk session (tabs), RLS sample policies, Data API grants, unique defaults.
begin;

-- Open / pinned desk state per user (My call list, case tabs, split, environment).
create table if not exists public.ava_desk_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  environment text not null default 'Browser · Demo',
  thread_id text null,
  active_tab_id text null,
  tabs jsonb not null default '[]'::jsonb,
  selected jsonb null,
  session_template_id text null,
  data_category text not null default 'sample' check (data_category in ('sample', 'live')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id, data_category)
);

create index if not exists ava_desk_sessions_user_idx on public.ava_desk_sessions (user_id, tenant_id);

-- Favourites link (template ↔ user) for demo + live.
create table if not exists public.ava_workspace_favourites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  template_id uuid not null references public.ava_workspace_templates(id) on delete cascade,
  data_category text not null default 'sample' check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now(),
  unique (user_id, template_id, data_category)
);

alter table public.ava_desk_sessions enable row level security;
alter table public.ava_workspace_favourites enable row level security;

-- Personal default uniqueness (nullable owner_user_id for brokerage scope).
create unique index if not exists ava_workspace_defaults_personal_uidx
  on public.ava_workspace_defaults (tenant_id, role_key, task_key, owner_scope, owner_user_id)
  where owner_user_id is not null;

create unique index if not exists ava_workspace_defaults_brokerage_uidx
  on public.ava_workspace_defaults (tenant_id, role_key, task_key, owner_scope)
  where owner_user_id is null and owner_scope in ('brokerage', 'built_in');

-- Sample/demo policies (same pattern as renewal_* demo tables).
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'ava_workspace_templates' and policyname = 'ava_workspace_templates_sample') then
    create policy ava_workspace_templates_sample on public.ava_workspace_templates
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ava_workspace_defaults' and policyname = 'ava_workspace_defaults_sample') then
    create policy ava_workspace_defaults_sample on public.ava_workspace_defaults
      for all using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ava_workspace_pins' and policyname = 'ava_workspace_pins_sample') then
    create policy ava_workspace_pins_sample on public.ava_workspace_pins
      for all using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ava_desk_sessions' and policyname = 'ava_desk_sessions_sample') then
    create policy ava_desk_sessions_sample on public.ava_desk_sessions
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ava_workspace_favourites' and policyname = 'ava_workspace_favourites_sample') then
    create policy ava_workspace_favourites_sample on public.ava_workspace_favourites
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ava_starter_packs' and policyname = 'ava_starter_packs_sample') then
    create policy ava_starter_packs_sample on public.ava_starter_packs
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'ava_demo_datasets' and policyname = 'ava_demo_datasets_sample') then
    create policy ava_demo_datasets_sample on public.ava_demo_datasets
      for all using (data_category = 'sample') with check (data_category = 'sample');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'renewal_view_presets' and policyname = 'renewal_view_presets_all') then
    create policy renewal_view_presets_all on public.renewal_view_presets
      for all using (true) with check (true);
  end if;
end $$;

-- Expose to Data API roles used by the browser client.
grant select, insert, update, delete on public.ava_workspace_templates to anon, authenticated;
grant select, insert, update, delete on public.ava_workspace_defaults to anon, authenticated;
grant select, insert, update, delete on public.ava_workspace_pins to anon, authenticated;
grant select, insert, update, delete on public.ava_desk_sessions to anon, authenticated;
grant select, insert, update, delete on public.ava_workspace_favourites to anon, authenticated;
grant select, insert, update, delete on public.ava_starter_packs to anon, authenticated;
grant select, insert, update, delete on public.ava_demo_datasets to anon, authenticated;
grant select, insert, update, delete on public.renewal_view_presets to anon, authenticated;

commit;
