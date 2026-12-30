-- Settings: list signed-in accounts and assign site access roles in bulk.
-- Only the system owner can list users or change roles.
-- Member (no site role) stays the default. Demo accounts cannot receive a site role.

begin;

create or replace function app.site_users_list(p_query text default '', p_filter text default 'all')
returns table (
  user_id uuid,
  email text,
  full_name text,
  account_role text,
  site_role text,
  platform_role text,
  membership_role text,
  brokerage_name text,
  is_demo boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_query text := lower(trim(coalesce(p_query, '')));
  v_filter text := lower(trim(coalesce(p_filter, 'all')));
begin
  if app.site_access_role() is distinct from 'system_owner' then
    raise exception 'Only the system owner can list users' using errcode = '42501';
  end if;
  if v_filter not in ('all', 'member', 'developer', 'operator', 'system_owner', 'demo') then
    raise exception 'Choose a valid user filter' using errcode = '22023';
  end if;

  return query
    select
      u.id,
      u.email::text,
      coalesce(nullif(au.full_name, ''), nullif(u.raw_user_meta_data ->> 'full_name', ''), u.email::text),
      au.role,
      r.role,
      ps.role,
      mem.role,
      mem.brokerage_name,
      (lower(coalesce(u.email, '')) like '%.demo'),
      u.created_at
    from auth.users u
    left join public.app_users au on au.id = u.id
    left join public.site_access_roles r on r.user_id = u.id
    left join public.platform_staff ps on ps.user_id = u.id and ps.revoked_at is null
    left join lateral (
      select m.role, o.name as brokerage_name
      from public.organisation_memberships m
      left join public.organisations o on o.id = m.tenant_id
      where m.user_id = u.id and m.status = 'active'
      order by case when au.active_organisation_id is not null and m.tenant_id = au.active_organisation_id then 0 else 1 end, m.created_at
      limit 1
    ) mem on true
    where (
        v_query = ''
        or lower(coalesce(u.email, '')) like '%' || v_query || '%'
        or lower(coalesce(au.full_name, '')) like '%' || v_query || '%'
        or lower(coalesce(u.raw_user_meta_data ->> 'full_name', '')) like '%' || v_query || '%'
      )
      and (
        v_filter = 'all'
        or (v_filter = 'demo' and lower(coalesce(u.email, '')) like '%.demo')
        or (v_filter = 'member' and r.role is null)
        or (v_filter in ('developer', 'operator', 'system_owner') and r.role = v_filter)
      )
    order by
      case r.role when 'system_owner' then 0 when 'developer' then 1 when 'operator' then 2 else 3 end,
      lower(coalesce(u.email, ''));
end;
$$;

create or replace function app.site_access_set_many(p_user_ids uuid[], p_role text)
returns table (user_id uuid, email text, ok boolean, message text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_role text := nullif(trim(coalesce(p_role, '')), '');
  v_id uuid;
  v_email text;
  v_current text;
begin
  if app.site_access_role() is distinct from 'system_owner' then
    raise exception 'Only the system owner can change access roles' using errcode = '42501';
  end if;
  if p_user_ids is null or coalesce(array_length(p_user_ids, 1), 0) = 0 then
    raise exception 'Select at least one user' using errcode = '22023';
  end if;
  if v_role is not null and v_role not in ('developer', 'operator', 'member') then
    raise exception 'Choose developer, operator or member' using errcode = '22023';
  end if;
  if v_role = 'member' then
    v_role := null;
  end if;

  foreach v_id in array p_user_ids loop
    v_email := null;
    v_current := null;
    select u.email::text into v_email from auth.users u where u.id = v_id;
    if v_email is null then
      user_id := v_id;
      email := null;
      ok := false;
      message := 'No account exists for this user.';
      return next;
      continue;
    end if;
    if v_id = v_uid then
      user_id := v_id;
      email := v_email;
      ok := false;
      message := 'You cannot change your own access role.';
      return next;
      continue;
    end if;
    select sar.role into v_current from public.site_access_roles sar where sar.user_id = v_id;
    if v_current = 'system_owner' then
      user_id := v_id;
      email := v_email;
      ok := false;
      message := 'The system owner role cannot be changed here.';
      return next;
      continue;
    end if;
    if v_role is not null and lower(v_email) like '%.demo' then
      user_id := v_id;
      email := v_email;
      ok := false;
      message := 'Demo accounts cannot be given access roles.';
      return next;
      continue;
    end if;

    if v_role is null then
      delete from public.site_access_roles sar where sar.user_id = v_id;
      user_id := v_id;
      email := v_email;
      ok := true;
      message := 'Returned to member.';
      return next;
      continue;
    end if;

    insert into public.site_access_roles as sar (user_id, role, granted_by)
    values (v_id, v_role, v_uid)
    on conflict on constraint site_access_roles_pkey do update
      set role = excluded.role, granted_by = excluded.granted_by, updated_at = now();

    user_id := v_id;
    email := v_email;
    ok := true;
    message := 'Role updated.';
    return next;
  end loop;
end;
$$;

create or replace function public.site_users_list(p_query text default '', p_filter text default 'all')
returns table (
  user_id uuid,
  email text,
  full_name text,
  account_role text,
  site_role text,
  platform_role text,
  membership_role text,
  brokerage_name text,
  is_demo boolean,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from app.site_users_list(p_query, p_filter);
$$;

create or replace function public.site_access_set_many(p_user_ids uuid[], p_role text default null)
returns table (user_id uuid, email text, ok boolean, message text)
language sql
security invoker
set search_path = ''
as $$
  select * from app.site_access_set_many(p_user_ids, p_role);
$$;

revoke all on function app.site_users_list(text, text) from public, anon;
revoke all on function app.site_access_set_many(uuid[], text) from public, anon;
revoke all on function public.site_users_list(text, text) from public, anon;
revoke all on function public.site_access_set_many(uuid[], text) from public, anon;

grant execute on function app.site_users_list(text, text) to authenticated;
grant execute on function app.site_access_set_many(uuid[], text) to authenticated;
grant execute on function public.site_users_list(text, text) to authenticated;
grant execute on function public.site_access_set_many(uuid[], text) to authenticated;

commit;
