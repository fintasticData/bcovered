-- Ava Surface V1 — prefs + component registry (demo-safe; no live domain mutation)
begin;

create table if not exists public.surface_components (
  component_key text primary key,
  category text not null,
  label text not null,
  description text not null default '',
  schema_version int not null default 1,
  renderer_key text not null,
  supports_bulk boolean not null default false,
  supports_expand boolean not null default false,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.surface_workspace_prefs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  layout_mode text not null
    check (layout_mode in ('conversation','split','grid','executive','focus','canvas')),
  theme_key text not null
    check (theme_key in ('executive','graphite','forest','sandstone','midnight','monochrome')),
  density text not null check (density in ('compact','comfort')),
  width_mode text not null check (width_mode in ('focused','full')),
  data_category text not null default 'sample'
    check (data_category in ('sample','live')),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id, data_category)
);

create table if not exists public.surface_saved_workspaces (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  title text not null,
  prefs jsonb not null default '{}'::jsonb,
  filters jsonb not null default '{}'::jsonb,
  selected_ids jsonb not null default '[]'::jsonb,
  objects jsonb not null default '[]'::jsonb,
  data_category text not null default 'sample'
    check (data_category in ('sample','live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.surface_bulk_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  capability_key text not null,
  title text not null,
  status text not null,
  idempotency_key text not null,
  dry_run boolean not null default true,
  records jsonb not null default '[]'::jsonb,
  summary text,
  pursuit_id uuid,
  data_category text not null default 'sample'
    check (data_category in ('sample','live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, idempotency_key, data_category)
);

create index if not exists surface_saved_workspaces_user_idx
  on public.surface_saved_workspaces (tenant_id, user_id, data_category);

create index if not exists surface_bulk_jobs_user_idx
  on public.surface_bulk_jobs (tenant_id, user_id, updated_at desc);

insert into public.surface_components
  (component_key, category, label, description, renderer_key, supports_bulk, supports_expand)
values
  ('kpi_strip', 'information', 'KPI strip', 'Attention counts and metrics', 'kpi_strip', false, false),
  ('flexible_grid', 'data', 'Flexible grid', 'Filterable expandable rows', 'flexible_grid', true, true),
  ('record_list', 'data', 'Record list', 'Compact selectable list', 'record_list', true, false),
  ('explanation', 'intelligence', 'Explanation', 'Verified narrative', 'explanation', false, false),
  ('recommendation', 'intelligence', 'Recommendation', 'Suggested next actions', 'recommendation', false, false),
  ('comparison_table', 'decisions', 'Comparison table', 'Side-by-side comparison', 'comparison_table', false, false),
  ('approval_card', 'governance', 'Approval card', 'Level-4 gate', 'approval_card', false, false),
  ('bulk_selection_bar', 'operations', 'Bulk selection bar', 'Multi-select actions', 'bulk_selection_bar', true, false),
  ('progress_status', 'governance', 'Progress status', 'Per-record outcomes', 'progress_status', false, false),
  ('chart_bar', 'analytics', 'Bar chart', 'Simple distribution chart', 'chart_bar', false, false),
  ('timeline', 'processes', 'Timeline', 'Process timeline', 'timeline', false, false),
  ('relationship_map', 'relationships', 'Relationship map', 'Entity relationships', 'relationship_map', false, false),
  ('form_fields', 'operations', 'Form fields', 'Inline fields', 'form_fields', false, false),
  ('document_list', 'documents', 'Document list', 'Docs and attachments', 'document_list', false, false),
  ('my_day', 'information', 'My Day', 'Role-aware landing', 'my_day', false, false),
  ('empty_state', 'information', 'Empty state', 'No matching records', 'empty_state', false, false),
  ('error_state', 'information', 'Error state', 'Failure / unavailable', 'error_state', false, false),
  ('permission_denied', 'governance', 'Permission denied', 'Authorisation failure', 'permission_denied', false, false)
on conflict (component_key) do update
  set label = excluded.label,
      description = excluded.description,
      enabled = true;

alter table public.surface_components enable row level security;
alter table public.surface_workspace_prefs enable row level security;
alter table public.surface_saved_workspaces enable row level security;
alter table public.surface_bulk_jobs enable row level security;

-- Read components for authenticated users; prefs/saved/bulk scoped to tenant members.
drop policy if exists surface_components_read on public.surface_components;
create policy surface_components_read on public.surface_components
  for select to authenticated using (true);

drop policy if exists surface_prefs_tenant on public.surface_workspace_prefs;
create policy surface_prefs_tenant on public.surface_workspace_prefs
  for all to authenticated
  using (tenant_id in (select m.tenant_id from public.organisation_memberships m where m.user_id = auth.uid() and m.status = 'active'))
  with check (tenant_id in (select m.tenant_id from public.organisation_memberships m where m.user_id = auth.uid() and m.status = 'active')
    and user_id = auth.uid());

drop policy if exists surface_saved_tenant on public.surface_saved_workspaces;
create policy surface_saved_tenant on public.surface_saved_workspaces
  for all to authenticated
  using (tenant_id in (select m.tenant_id from public.organisation_memberships m where m.user_id = auth.uid() and m.status = 'active'))
  with check (tenant_id in (select m.tenant_id from public.organisation_memberships m where m.user_id = auth.uid() and m.status = 'active')
    and user_id = auth.uid());

drop policy if exists surface_bulk_tenant on public.surface_bulk_jobs;
create policy surface_bulk_tenant on public.surface_bulk_jobs
  for all to authenticated
  using (tenant_id in (select m.tenant_id from public.organisation_memberships m where m.user_id = auth.uid() and m.status = 'active'))
  with check (tenant_id in (select m.tenant_id from public.organisation_memberships m where m.user_id = auth.uid() and m.status = 'active')
    and user_id = auth.uid());

commit;
