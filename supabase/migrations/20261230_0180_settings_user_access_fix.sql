-- Fix ambiguous user_id in bulk site-role assignment.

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

revoke all on function app.site_access_set_many(uuid[], text) from public, anon;
grant execute on function app.site_access_set_many(uuid[], text) to authenticated;
