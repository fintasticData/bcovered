-- Admin Trix CRUD, directory, bulk work actions, activity feed, user assignments.

create or replace function app.require_admin_access()
returns uuid
language plpgsql
stable
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if exists (
    select 1 from platform_staff ps
    where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null
  ) then
    return uid;
  end if;
  if exists (select 1 from app.admin_roots_for(uid)) then
    return uid;
  end if;
  raise exception 'No admin authority' using errcode = '42501';
end;
$$;

create or replace function app.require_platform_admin()
returns uuid
language plpgsql
stable
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not exists (
    select 1 from platform_staff ps
    where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null
  ) then
    raise exception 'Platform administrator required' using errcode = '42501';
  end if;
  return uid;
end;
$$;

-- Link users to org nodes (membership / team / authority / servicing)
create table if not exists public.admin_user_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  org_node_id uuid not null references public.org_nodes(id),
  assignment_kind text not null
    check (assignment_kind in ('membership','team','authority','servicing','login')),
  role_label text,
  status text not null default 'active'
    check (status in ('active','suspended','ended','archived')),
  effective_from date not null default current_date,
  effective_to date,
  assigned_by uuid references auth.users(id),
  notes text,
  data_category text not null default 'live' check (data_category in ('live','sample')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists admin_user_assignments_user_idx on public.admin_user_assignments (user_id, status);
create index if not exists admin_user_assignments_node_idx on public.admin_user_assignments (org_node_id, status);

alter table public.admin_user_assignments enable row level security;
drop policy if exists admin_user_assignments_select on public.admin_user_assignments;
create policy admin_user_assignments_select on public.admin_user_assignments
  for select to authenticated
  using (app.in_admin_scope(org_node_id, true) or app.is_platform_staff() or user_id = auth.uid());

-- Directory listing
create or replace function public.admin_directory_list(
  p_include_descendants boolean default true,
  p_category text default 'sample'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_admin_access();
  nodes jsonb;
  assigns jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id,
    'kind', n.kind,
    'label', n.name,
    'parent_id', n.parent_id,
    'status', n.status,
    'branch', case when n.kind = 'branch' then n.name else p.name end,
    'brokerage', case when n.kind = 'brokerage' then n.name else b.name end,
    'data_category', n.data_category,
    'sample', n.data_category = 'sample'
  ) order by n.kind, n.name), '[]'::jsonb)
  into nodes
  from org_nodes n
  left join org_nodes p on p.id = n.parent_id
  left join lateral (
    select x.name from org_nodes x
    where x.id = n.id or x.id = n.parent_id or x.id in (select parent_id from org_nodes where id = n.parent_id)
    order by case x.kind when 'brokerage' then 0 else 1 end
    limit 1
  ) b on true
  where (n.data_category = coalesce(nullif(p_category, ''), n.data_category) or p_category = 'all')
    and (
      app.in_admin_scope(n.id, p_include_descendants)
      or exists (select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null)
    );

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id,
    'kind', 'assignment',
    'assignment_kind', a.assignment_kind,
    'label', coalesce(u.email, a.user_id::text) || ' · ' || n.name,
    'user_id', a.user_id,
    'email', u.email,
    'org_node_id', a.org_node_id,
    'branch', n.name,
    'status', a.status,
    'role_label', a.role_label,
    'sample', a.data_category = 'sample'
  ) order by a.updated_at desc), '[]'::jsonb)
  into assigns
  from admin_user_assignments a
  join org_nodes n on n.id = a.org_node_id
  left join auth.users u on u.id = a.user_id
  where a.status <> 'archived'
    and (app.in_admin_scope(a.org_node_id, p_include_descendants) or app.is_platform_staff());

  return jsonb_build_object('nodes', nodes, 'assignments', assigns);
end;
$$;
revoke all on function public.admin_directory_list(boolean, text) from public, anon;
grant execute on function public.admin_directory_list(boolean, text) to authenticated;

-- Upsert org node (create/edit)
create or replace function public.admin_org_node_upsert(
  p_id uuid default null,
  p_parent_id uuid default null,
  p_kind text default 'branch',
  p_name text default null,
  p_status text default 'active',
  p_data_category text default 'live'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_admin_access();
  v_id uuid;
  v_tenant uuid;
  row org_nodes%rowtype;
begin
  if coalesce(trim(p_name), '') = '' then raise exception 'Name required' using errcode = '22023'; end if;
  if p_kind not in ('platform','brokerage','branch','broker','team') then
    raise exception 'Invalid kind' using errcode = '22023';
  end if;
  if p_kind = 'platform' then
    perform app.require_platform_admin();
  end if;

  if p_parent_id is not null then
    if not app.in_admin_scope(p_parent_id, true)
       and not exists (select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null) then
      raise exception 'Parent out of scope' using errcode = '42501';
    end if;
    select tenant_id into v_tenant from org_nodes where id = p_parent_id;
  else
    v_tenant := 'a0000000-0000-4000-8000-000000000001';
  end if;

  if p_id is null then
    insert into org_nodes (tenant_id, parent_id, kind, name, status, data_category)
    values (v_tenant, p_parent_id, p_kind, trim(p_name), coalesce(p_status, 'active'), coalesce(p_data_category, 'live'))
    returning id into v_id;
  else
    if not app.in_admin_scope(p_id, true)
       and not exists (select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null) then
      raise exception 'Out of scope' using errcode = '42501';
    end if;
    update org_nodes
    set name = trim(p_name),
        parent_id = coalesce(p_parent_id, parent_id),
        status = coalesce(p_status, status),
        updated_at = now()
    where id = p_id
    returning id into v_id;
  end if;

  select * into row from org_nodes where id = v_id;
  insert into audit_events (tenant_id, actor_type, actor_id, action, entity_table, entity_id, actor_scope)
  values (row.tenant_id, 'user', uid::text, 'admin.org_node_upsert', 'org_nodes', v_id, 'platform');
  return to_jsonb(row);
end;
$$;
revoke all on function public.admin_org_node_upsert(uuid, uuid, text, text, text, text) from public, anon;
grant execute on function public.admin_org_node_upsert(uuid, uuid, text, text, text, text) to authenticated;

-- Assign existing auth user to an org node
create or replace function public.admin_assign_user(
  p_user_id uuid,
  p_org_node_id uuid,
  p_assignment_kind text default 'membership',
  p_role_label text default null,
  p_grant_authority boolean default false,
  p_notes text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_admin_access();
  node org_nodes%rowtype;
  assign_id uuid;
  key text;
  grant_id uuid;
begin
  if p_user_id is null then raise exception 'User required' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Auth user not found' using errcode = 'P0002';
  end if;
  select * into node from org_nodes where id = p_org_node_id;
  if not found then raise exception 'Org node not found' using errcode = 'P0002'; end if;
  if not app.in_admin_scope(p_org_node_id, true)
     and not exists (select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null) then
    raise exception 'Out of scope' using errcode = '42501';
  end if;
  if p_assignment_kind not in ('membership','team','authority','servicing','login') then
    raise exception 'Invalid assignment kind' using errcode = '22023';
  end if;

  -- Ensure app_users for FK on organisation_memberships
  if not exists (select 1 from app_users where id = p_user_id) then
    insert into app_users (id, email, full_name, role, tenant_id, active_organisation_id, created_at, updated_at)
    select
      u.id,
      lower(u.email),
      coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
      'broker',
      node.tenant_id,
      node.tenant_id,
      now(),
      now()
    from auth.users u
    where u.id = p_user_id
    on conflict (id) do nothing;
  end if;

  key := coalesce(nullif(p_idempotency_key, ''), 'assign:' || p_user_id::text || ':' || p_org_node_id::text || ':' || p_assignment_kind);

  insert into admin_user_assignments (
    user_id, org_node_id, assignment_kind, role_label, status, assigned_by, notes, data_category
  ) values (
    p_user_id, p_org_node_id, p_assignment_kind, p_role_label, 'active', uid, p_notes, node.data_category
  )
  returning id into assign_id;

  -- Mirror into organisation_memberships when assigning to brokerage/branch under a tenant
  if p_assignment_kind = 'membership' then
    insert into organisation_memberships (tenant_id, user_id, role, status, invited_by)
    values (
      node.tenant_id,
      p_user_id,
      coalesce(
        (select r.key from roles r where r.key = nullif(trim(p_role_label), '') limit 1),
        'representative'
      ),
      'active',
      uid
    )
    on conflict (tenant_id, user_id) do update
      set status = 'active',
          role = coalesce(excluded.role, organisation_memberships.role),
          updated_at = now();
  end if;

  if p_grant_authority or p_assignment_kind = 'authority' then
    insert into admin_authority_grants (
      user_id, role, authority_root_id, granted_by, effective_from, idempotency_key
    ) values (
      p_user_id, 'system_admin', p_org_node_id, uid, current_date, key || ':grant'
    )
    on conflict (idempotency_key) do update set revoked_at = null
    returning id into grant_id;
  end if;

  insert into audit_events (tenant_id, actor_type, actor_id, action, entity_table, entity_id, actor_scope)
  values (node.tenant_id, 'user', uid::text, 'admin.user_assigned', 'admin_user_assignments', assign_id, 'platform');

  return jsonb_build_object(
    'ok', true,
    'assignment_id', assign_id,
    'grant_id', grant_id,
    'user_id', p_user_id,
    'org_node_id', p_org_node_id,
    'idempotency_key', key
  );
end;
$$;
revoke all on function public.admin_assign_user(uuid, uuid, text, text, boolean, text, text) from public, anon;
grant execute on function public.admin_assign_user(uuid, uuid, text, text, boolean, text, text) to authenticated;

-- End / suspend / archive an assignment
create or replace function public.admin_assignment_set_status(
  p_assignment_id uuid,
  p_status text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_admin_access();
  a admin_user_assignments%rowtype;
begin
  if p_status not in ('active','suspended','ended','archived') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  select * into a from admin_user_assignments where id = p_assignment_id for update;
  if not found then raise exception 'Assignment not found' using errcode = 'P0002'; end if;
  if not app.in_admin_scope(a.org_node_id, true) and not app.is_platform_staff() then
    raise exception 'Out of scope' using errcode = '42501';
  end if;

  update admin_user_assignments
  set status = p_status,
      notes = case when p_reason is null then notes else coalesce(notes || ' | ', '') || p_reason end,
      effective_to = case when p_status in ('ended','archived','suspended') then coalesce(effective_to, current_date) else effective_to end,
      updated_at = now()
  where id = p_assignment_id
  returning * into a;

  if p_status = 'suspended' and a.assignment_kind = 'membership' then
    update organisation_memberships
    set status = 'suspended', updated_at = now()
    where user_id = a.user_id
      and tenant_id = (select tenant_id from org_nodes where id = a.org_node_id);
  elsif p_status = 'active' and a.assignment_kind = 'membership' then
    update organisation_memberships
    set status = 'active', updated_at = now()
    where user_id = a.user_id
      and tenant_id = (select tenant_id from org_nodes where id = a.org_node_id);
  end if;

  insert into audit_events (tenant_id, actor_type, actor_id, action, entity_table, entity_id, actor_scope)
  values (
    (select tenant_id from org_nodes where id = a.org_node_id),
    'user', uid::text, 'admin.assignment_' || p_status, 'admin_user_assignments', a.id, 'platform'
  );

  return to_jsonb(a);
end;
$$;
revoke all on function public.admin_assignment_set_status(uuid, text, text) from public, anon;
grant execute on function public.admin_assignment_set_status(uuid, text, text) to authenticated;

-- Ensure app_users row after Auth create (called by edge function with user JWT or service path)
create or replace function public.admin_ensure_app_user(
  p_user_id uuid,
  p_email text,
  p_full_name text default null,
  p_role text default 'broker'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_platform_admin();
  v_org uuid := 'a0000000-0000-4000-8000-000000000001';
begin
  insert into app_users (id, email, full_name, role, tenant_id, active_organisation_id, created_at, updated_at)
  values (
    p_user_id,
    lower(trim(p_email)),
    coalesce(nullif(trim(p_full_name), ''), split_part(p_email, '@', 1)),
    coalesce(p_role, 'broker'),
    v_org,
    v_org,
    now(),
    now()
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, app_users.full_name),
        updated_at = now();

  insert into audit_events (tenant_id, actor_type, actor_id, action, entity_table, entity_id, actor_scope)
  values (v_org, 'user', uid::text, 'admin.app_user_ensured', 'app_users', p_user_id, 'platform');

  return jsonb_build_object('ok', true, 'user_id', p_user_id, 'email', lower(trim(p_email)));
end;
$$;
revoke all on function public.admin_ensure_app_user(uuid, text, text, text) from public, anon;
grant execute on function public.admin_ensure_app_user(uuid, text, text, text) to authenticated;

-- Bulk work actions
create or replace function public.admin_bulk_work_action(
  p_work_ids uuid[],
  p_action text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_admin_access();
  wid uuid;
  outcomes jsonb := '[]'::jsonb;
  one jsonb;
  ok_count int := 0;
  fail_count int := 0;
begin
  if p_work_ids is null or array_length(p_work_ids, 1) is null then
    raise exception 'No work ids' using errcode = '22023';
  end if;
  if p_action not in ('advance','grant','suspend_membership','transfer_client','assign_owner') then
    raise exception 'Unsupported bulk action' using errcode = '22023';
  end if;

  foreach wid in array p_work_ids loop
    begin
      if p_action = 'advance' then
        one := public.admin_trix_advance(wid, 'bulk:advance:' || wid::text);
      elsif p_action = 'grant' then
        one := public.admin_trix_grant_delegation(wid, null, null, 'bulk:grant:' || wid::text);
      elsif p_action = 'suspend_membership' then
        one := public.admin_trix_suspend_membership(wid, coalesce(p_payload->>'reason', 'Bulk suspension'), 'bulk:suspend:' || wid::text);
      elsif p_action = 'transfer_client' then
        one := public.admin_trix_transfer_client(wid, coalesce((p_payload->>'effective_date')::date, current_date), 'bulk:transfer:' || wid::text);
      elsif p_action = 'assign_owner' then
        update admin_work_items
        set facts = facts || jsonb_build_object('owner_label', coalesce(p_payload->>'owner_label', facts->>'owner_label')),
            owner_user_id = coalesce((p_payload->>'owner_user_id')::uuid, owner_user_id),
            updated_at = now()
        where id = wid;
        one := jsonb_build_object('ok', true, 'id', wid);
      end if;
      outcomes := outcomes || jsonb_build_array(jsonb_build_object('id', wid, 'ok', true, 'result', one));
      ok_count := ok_count + 1;
    exception when others then
      outcomes := outcomes || jsonb_build_array(jsonb_build_object('id', wid, 'ok', false, 'error', SQLERRM));
      fail_count := fail_count + 1;
    end;
  end loop;

  insert into audit_events (tenant_id, actor_type, actor_id, action, entity_table, entity_id, actor_scope)
  values (
    'a0000000-0000-4000-8000-000000000001',
    'user', uid::text, 'admin.bulk_' || p_action, 'admin_work_items', null, 'platform'
  );

  return jsonb_build_object('ok', fail_count = 0, 'ok_count', ok_count, 'fail_count', fail_count, 'outcomes', outcomes);
end;
$$;
revoke all on function public.admin_bulk_work_action(uuid[], text, jsonb) from public, anon;
grant execute on function public.admin_bulk_work_action(uuid[], text, jsonb) to authenticated;

-- Activity feed
create or replace function public.admin_activity_list(p_limit int default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_admin_access();
  lim int := greatest(1, least(coalesce(p_limit, 50), 200));
  rows jsonb;
begin
  select coalesce(jsonb_agg(obj order by at desc), '[]'::jsonb)
  into rows
  from (
    (
      select
        e.created_at as at,
        jsonb_build_object(
          'id', e.id,
          'at', e.created_at,
          'actor', e.actor_id,
          'action', e.action,
          'recordLabel', coalesce(e.entity_table || ' · ' || e.entity_id::text, e.action),
          'recordId', e.entity_id,
          'scope', coalesce(e.actor_scope, 'platform'),
          'sample', false
        ) as obj
      from audit_events e
      where e.action like 'admin.%' or e.actor_scope = 'platform'
      order by e.created_at desc
      limit lim
    )
    union all
    (
      select
        t.created_at as at,
        jsonb_build_object(
          'id', t.id,
          'at', t.created_at,
          'actor', t.actor_user_id::text,
          'action', 'work.transition',
          'recordLabel', w.subject_label,
          'workId', w.id,
          'scope', coalesce(w.facts->>'branch', 'platform'),
          'sample', w.data_category = 'sample'
        ) as obj
      from admin_work_transitions t
      join admin_work_items w on w.id = t.work_id
      where w.org_node_id is null
         or app.in_admin_scope(w.org_node_id, true)
         or app.is_platform_staff()
      order by t.created_at desc
      limit lim
    )
  ) q;

  return jsonb_build_object('events', coalesce(rows, '[]'::jsonb));
end;
$$;
revoke all on function public.admin_activity_list(int) from public, anon;
grant execute on function public.admin_activity_list(int) to authenticated;

-- List org nodes for assign pickers
create or replace function public.admin_org_nodes_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := app.require_admin_access();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'name', n.name, 'kind', n.kind, 'parent_id', n.parent_id, 'status', n.status
    ) order by n.kind, n.name)
    from org_nodes n
    where n.status = 'active'
      and (app.in_admin_scope(n.id, true) or exists (
        select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null
      ))
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_org_nodes_list() from public, anon;
grant execute on function public.admin_org_nodes_list() to authenticated;
