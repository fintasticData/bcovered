-- Admin Trix foundation: org hierarchy nodes, authority grants, admin work instances.
-- System Admin starts as clinton@fintasticdata.com (platform_admin) with root at B-Covered platform org.
-- Sample nodes are labelled data_category = 'sample'. Do not confuse with retirement-fund administration.

begin;

-- ------------------------------------------------------------------ org hierarchy
create table if not exists public.org_nodes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  parent_id uuid references public.org_nodes(id),
  kind text not null check (kind in ('platform','brokerage','branch','broker','team')),
  name text not null,
  status text not null default 'active'
    check (status in ('active','suspended','archived')),
  data_category text not null default 'live'
    check (data_category in ('live','sample')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);

create index if not exists org_nodes_tenant_idx on public.org_nodes (tenant_id, kind, status);
create index if not exists org_nodes_parent_idx on public.org_nodes (parent_id);

-- ------------------------------------------------------------------ authority grants
create table if not exists public.admin_authority_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  role text not null default 'system_admin' check (role in ('system_admin')),
  authority_root_id uuid not null references public.org_nodes(id),
  granted_by uuid references auth.users(id),
  effective_from date not null default current_date,
  effective_to date,
  revoked_at timestamptz,
  idempotency_key text,
  created_at timestamptz not null default now(),
  unique (idempotency_key)
);

create index if not exists admin_authority_grants_user_idx
  on public.admin_authority_grants (user_id)
  where revoked_at is null;

-- ------------------------------------------------------------------ admin work
create table if not exists public.admin_work_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.organisations(id),
  org_node_id uuid references public.org_nodes(id),
  work_type text not null,
  subject_label text not null,
  title text not null,
  owner_user_id uuid references auth.users(id),
  current_stop int not null default 0,
  stages jsonb not null default '[]',
  blocked_stops text[] not null default '{}',
  outcome text,
  parent_work_id uuid references public.admin_work_items(id),
  source_ref jsonb not null default '{}',
  facts jsonb not null default '{}',
  data_category text not null default 'sample'
    check (data_category in ('live','sample')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_work_items_node_idx on public.admin_work_items (org_node_id, work_type);
create index if not exists admin_work_items_parent_idx on public.admin_work_items (parent_work_id);

create table if not exists public.admin_work_transitions (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.admin_work_items(id) on delete cascade,
  from_stop int,
  to_stop int not null,
  actor_user_id uuid references auth.users(id),
  evidence_ref text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  unique (idempotency_key)
);

create table if not exists public.admin_work_related (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.admin_work_items(id) on delete cascade,
  stop_id text,
  related_kind text not null,
  related_id text not null,
  label text not null,
  required boolean not null default false,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  unique (work_id, related_kind, related_id)
);

-- ------------------------------------------------------------------ helpers
create or replace function app.org_node_descendants(p_root uuid)
returns table (id uuid)
language sql
stable
set search_path = public
as $$
  with recursive tree as (
    select n.id from org_nodes n where n.id = p_root
    union all
    select c.id from org_nodes c join tree t on c.parent_id = t.id
  )
  select id from tree;
$$;

create or replace function app.admin_roots_for(p_user uuid)
returns table (root_id uuid)
language sql
stable
set search_path = public
as $$
  select g.authority_root_id
  from admin_authority_grants g
  where g.user_id = p_user
    and g.revoked_at is null
    and g.effective_from <= current_date
    and (g.effective_to is null or g.effective_to >= current_date)
  union
  -- Platform staff with platform_admin inherit the platform org_node when present
  select n.id
  from platform_staff ps
  join org_nodes n on n.kind = 'platform' and n.status = 'active'
  where ps.user_id = p_user
    and ps.role = 'platform_admin'
    and ps.revoked_at is null;
$$;

create or replace function app.in_admin_scope(p_node_id uuid, p_include_descendants boolean default true)
returns boolean
language plpgsql
stable
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  if p_include_descendants then
    return exists (
      select 1
      from app.admin_roots_for(uid) r
      join app.org_node_descendants(r.root_id) d on d.id = p_node_id
    );
  end if;
  return exists (
    select 1 from app.admin_roots_for(uid) r where r.root_id = p_node_id
  );
end;
$$;

create or replace function public.admin_trix_list(
  p_include_descendants boolean default true,
  p_branch_node_id uuid default null,
  p_category text default 'sample'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rows jsonb;
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from app.admin_roots_for(uid)) then
    raise exception 'No admin authority' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(w) order by w.updated_at desc), '[]'::jsonb)
  into rows
  from admin_work_items w
  where w.data_category = coalesce(nullif(p_category, ''), 'sample')
    and (
      w.org_node_id is null
      or app.in_admin_scope(w.org_node_id, p_include_descendants)
    )
    and (
      p_branch_node_id is null
      or w.org_node_id = p_branch_node_id
      or (p_include_descendants and w.org_node_id in (select id from app.org_node_descendants(p_branch_node_id)))
    );
  return jsonb_build_object('items', rows);
end;
$$;

revoke all on function public.admin_trix_list(boolean, uuid, text) from public, anon;
grant execute on function public.admin_trix_list(boolean, uuid, text) to authenticated;

-- ------------------------------------------------------------------ RLS
alter table public.org_nodes enable row level security;
alter table public.admin_authority_grants enable row level security;
alter table public.admin_work_items enable row level security;
alter table public.admin_work_transitions enable row level security;
alter table public.admin_work_related enable row level security;

drop policy if exists org_nodes_select on public.org_nodes;
create policy org_nodes_select on public.org_nodes
  for select to authenticated
  using (app.in_admin_scope(id, true) or app.is_platform_staff());

drop policy if exists admin_grants_select on public.admin_authority_grants;
create policy admin_grants_select on public.admin_authority_grants
  for select to authenticated
  using (user_id = auth.uid() or app.is_platform_staff());

drop policy if exists admin_work_select on public.admin_work_items;
create policy admin_work_select on public.admin_work_items
  for select to authenticated
  using (
    org_node_id is null
    or app.in_admin_scope(org_node_id, true)
    or app.is_platform_staff()
  );

drop policy if exists admin_work_transitions_select on public.admin_work_transitions;
create policy admin_work_transitions_select on public.admin_work_transitions
  for select to authenticated
  using (
    exists (
      select 1 from admin_work_items w
      where w.id = work_id
        and (w.org_node_id is null or app.in_admin_scope(w.org_node_id, true) or app.is_platform_staff())
    )
  );

drop policy if exists admin_work_related_select on public.admin_work_related;
create policy admin_work_related_select on public.admin_work_related
  for select to authenticated
  using (
    exists (
      select 1 from admin_work_items w
      where w.id = work_id
        and (w.org_node_id is null or app.in_admin_scope(w.org_node_id, true) or app.is_platform_staff())
    )
  );

-- ------------------------------------------------------------------ seed: platform root + sample branches + Clinton grant
do $$
declare
  v_uid uuid := 'e9fe3759-ee60-4cad-98e4-e073f0b551b3';
  v_org uuid := 'a0000000-0000-4000-8000-000000000001';
  v_platform uuid := 'c0000000-0000-4000-8000-00000000a001';
  v_east uuid := 'c0000000-0000-4000-8000-00000000a010';
  v_benoni uuid := 'c0000000-0000-4000-8000-00000000a011';
  v_east_team uuid := 'c0000000-0000-4000-8000-00000000a012';
  v_highveld uuid := 'c0000000-0000-4000-8000-00000000a020';
  v_sandton uuid := 'c0000000-0000-4000-8000-00000000a021';
begin
  if not exists (select 1 from organisations where id = v_org) then
    raise notice 'BCovered org missing — skip Admin Trix seed';
    return;
  end if;

  insert into org_nodes (id, tenant_id, parent_id, kind, name, status, data_category)
  values (v_platform, v_org, null, 'platform', 'B-Covered', 'active', 'live')
  on conflict (id) do update set name = excluded.name, status = 'active';

  insert into org_nodes (id, tenant_id, parent_id, kind, name, status, data_category) values
    (v_east, v_org, v_platform, 'brokerage', 'East Rand Cover', 'active', 'sample'),
    (v_benoni, v_org, v_east, 'branch', 'Benoni', 'active', 'sample'),
    (v_east_team, v_org, v_benoni, 'team', 'East Rand Team', 'active', 'sample'),
    (v_highveld, v_org, v_platform, 'brokerage', 'Highveld Brokers', 'active', 'sample'),
    (v_sandton, v_org, v_highveld, 'branch', 'Sandton', 'active', 'sample')
  on conflict (id) do update set name = excluded.name, parent_id = excluded.parent_id, status = 'active';

  if exists (select 1 from auth.users where id = v_uid) then
    insert into admin_authority_grants (
      id, user_id, role, authority_root_id, granted_by, effective_from, idempotency_key
    )
    values (
      'c0000000-0000-4000-8000-00000000af01',
      v_uid,
      'system_admin',
      v_platform,
      null,
      current_date,
      'seed-clinton-platform-root'
    )
    on conflict (idempotency_key) do update
      set revoked_at = null,
          authority_root_id = excluded.authority_root_id,
          effective_from = excluded.effective_from;
  end if;
end $$;

commit;
