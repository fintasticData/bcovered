-- Amazenga shell — prefs extensions + tray / records / pursuits / history
begin;

-- Widen prefs for Amazenga chrome (keep existing rows valid)
alter table public.surface_workspace_prefs
  add column if not exists rail_width_px int not null default 320,
  add column if not exists rail_side text not null default 'left',
  add column if not exists tray_collapsed boolean not null default true,
  add column if not exists audience_mode text not null default 'broker',
  add column if not exists rhythm_mode text not null default 'manual',
  add column if not exists layout_locked boolean not null default false,
  add column if not exists auto_adapt boolean not null default false;

do $$
begin
  alter table public.surface_workspace_prefs
    drop constraint if exists surface_workspace_prefs_rail_side_check;
  alter table public.surface_workspace_prefs
    add constraint surface_workspace_prefs_rail_side_check
    check (rail_side in ('left', 'right', 'full', 'collapsed'));

  alter table public.surface_workspace_prefs
    drop constraint if exists surface_workspace_prefs_audience_mode_check;
  alter table public.surface_workspace_prefs
    add constraint surface_workspace_prefs_audience_mode_check
    check (audience_mode in ('broker', 'customer'));

  alter table public.surface_workspace_prefs
    drop constraint if exists surface_workspace_prefs_rhythm_mode_check;
  alter table public.surface_workspace_prefs
    add constraint surface_workspace_prefs_rhythm_mode_check
    check (rhythm_mode in (
      'manual', 'awakening', 'preparation', 'performance', 'focus', 'reflection', 'custom'
    ));
exception when others then
  null;
end $$;

-- Allow Amazenga layout / density / theme keys (drop tight checks if present)
do $$
begin
  alter table public.surface_workspace_prefs drop constraint if exists surface_workspace_prefs_layout_mode_check;
  alter table public.surface_workspace_prefs
    add constraint surface_workspace_prefs_layout_mode_check
    check (layout_mode in (
      'conversation', 'split', 'grid', 'executive', 'focus', 'canvas',
      'zen', 'operations', 'auto'
    ));

  alter table public.surface_workspace_prefs drop constraint if exists surface_workspace_prefs_density_check;
  alter table public.surface_workspace_prefs
    add constraint surface_workspace_prefs_density_check
    check (density in ('zen', 'spacious', 'balanced', 'compact', 'power', 'comfort'));

  alter table public.surface_workspace_prefs drop constraint if exists surface_workspace_prefs_theme_key_check;
  alter table public.surface_workspace_prefs
    add constraint surface_workspace_prefs_theme_key_check
    check (theme_key in (
      'executive', 'graphite', 'forest', 'sandstone', 'midnight', 'monochrome',
      'amazenga_zen', 'forest_gold', 'african_earth', 'ivory', 'clean_light', 'high_contrast'
    ));
exception when others then
  null;
end $$;

create table if not exists public.surface_pursuits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  title text not null,
  status text not null
    check (status in ('active', 'paused', 'completed', 'archived')),
  context jsonb not null default '{}'::jsonb,
  data_category text not null default 'sample'
    check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.surface_record_refs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  kind text not null check (kind in ('current', 'recent', 'pinned')),
  entity_type text not null,
  entity_id text not null,
  label text not null default '',
  data_ref text,
  data_category text not null default 'sample'
    check (data_category in ('sample', 'live')),
  pinned boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id, kind, entity_type, entity_id, data_category)
);

create table if not exists public.surface_tray_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  object_kind text not null,
  inclusion text not null default 'referenced'
    check (inclusion in ('referenced', 'analysis', 'action')),
  label text not null,
  entity_type text,
  entity_id text,
  payload jsonb not null default '{}'::jsonb,
  pinned boolean not null default false,
  pursuit_id uuid references public.surface_pursuits(id) on delete set null,
  data_category text not null default 'sample'
    check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now()
);

create table if not exists public.surface_workspace_history (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  title text not null default 'Snapshot',
  snapshot jsonb not null default '{}'::jsonb,
  data_category text not null default 'sample'
    check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now()
);

create index if not exists surface_pursuits_user_idx
  on public.surface_pursuits (tenant_id, user_id, updated_at desc);
create index if not exists surface_record_refs_user_idx
  on public.surface_record_refs (tenant_id, user_id, kind, updated_at desc);
create index if not exists surface_tray_items_user_idx
  on public.surface_tray_items (tenant_id, user_id, created_at desc);
create index if not exists surface_workspace_history_user_idx
  on public.surface_workspace_history (tenant_id, user_id, created_at desc);

alter table public.surface_pursuits enable row level security;
alter table public.surface_record_refs enable row level security;
alter table public.surface_tray_items enable row level security;
alter table public.surface_workspace_history enable row level security;

drop policy if exists surface_pursuits_tenant on public.surface_pursuits;
create policy surface_pursuits_tenant on public.surface_pursuits
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (
    tenant_id in (
      select m.tenant_id from public.organisation_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
    and user_id = auth.uid()
  );

drop policy if exists surface_record_refs_tenant on public.surface_record_refs;
create policy surface_record_refs_tenant on public.surface_record_refs
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (
    tenant_id in (
      select m.tenant_id from public.organisation_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
    and user_id = auth.uid()
  );

drop policy if exists surface_tray_items_tenant on public.surface_tray_items;
create policy surface_tray_items_tenant on public.surface_tray_items
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (
    tenant_id in (
      select m.tenant_id from public.organisation_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
    and user_id = auth.uid()
  );

drop policy if exists surface_workspace_history_tenant on public.surface_workspace_history;
create policy surface_workspace_history_tenant on public.surface_workspace_history
  for all to authenticated
  using (tenant_id in (
    select m.tenant_id from public.organisation_memberships m
    where m.user_id = auth.uid() and m.status = 'active'
  ))
  with check (
    tenant_id in (
      select m.tenant_id from public.organisation_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
    and user_id = auth.uid()
  );

insert into public.surface_components
  (component_key, category, label, description, renderer_key, supports_bulk, supports_expand)
values
  ('workspace_controls', 'intelligence', 'Workspace controls', 'Layout, theme, density widget', 'workspace_controls', false, false),
  ('insight_briefing', 'intelligence', 'Insight briefing', 'Progressive we-think-you-should-know', 'insight_briefing', false, false),
  ('rhythm_timeline', 'information', 'Rhythm timeline', 'Manual working-day rhythm', 'rhythm_timeline', false, false),
  ('quote_board', 'decisions', 'Quote board', 'Flagship quotes presentation', 'quote_board', true, true),
  ('policy_hub', 'data', 'Policy hub', 'Policy management presentation', 'policy_hub', true, true)
on conflict (component_key) do update
  set label = excluded.label,
      description = excluded.description,
      enabled = true;

commit;
