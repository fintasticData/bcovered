-- Allow the system owner to assign or change the system_owner site role.
-- Developers, operators and members still cannot change access roles.
-- A person cannot change their own role. The last remaining system owner cannot be demoted.
-- Demo accounts still cannot receive a site role.

begin;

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
  v_owners integer;
begin
  if app.site_access_role() is distinct from 'system_owner' then
    raise exception 'Only the system owner can change access roles' using errcode = '42501';
  end if;
  if p_user_ids is null or coalesce(array_length(p_user_ids, 1), 0) = 0 then
    raise exception 'Select at least one user' using errcode = '22023';
  end if;
  if v_role is not null and v_role not in ('system_owner', 'developer', 'operator', 'member') then
    raise exception 'Choose system owner, developer, operator or member' using errcode = '22023';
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
    if v_role is not null and lower(v_email) like '%.demo' then
      user_id := v_id;
      email := v_email;
      ok := false;
      message := 'Demo accounts cannot be given access roles.';
      return next;
      continue;
    end if;
    if v_current is not distinct from v_role then
      user_id := v_id;
      email := v_email;
      ok := true;
      message := 'Role already set.';
      return next;
      continue;
    end if;
    if v_current = 'system_owner' and v_role is distinct from 'system_owner' then
      select count(*)::integer into v_owners from public.site_access_roles sar where sar.role = 'system_owner';
      if coalesce(v_owners, 0) <= 1 then
        user_id := v_id;
        email := v_email;
        ok := false;
        message := 'The last system owner cannot be changed.';
        return next;
        continue;
      end if;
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
    message := case when v_role = 'system_owner' then 'Made system owner.' else 'Role updated.' end;
    return next;
  end loop;
end;
$$;

create or replace function app.site_access_set(p_email text, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target uuid;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_role text := nullif(trim(coalesce(p_role, '')), '');
  v_ok boolean;
  v_message text;
begin
  if app.site_access_role() is distinct from 'system_owner' then
    raise exception 'Only the system owner can change access roles' using errcode = '42501';
  end if;
  select u.id into v_target from auth.users u where lower(u.email) = v_email;
  if v_target is null then
    raise exception 'No account exists for %. Ask them to create an account first.', v_email using errcode = 'P0002';
  end if;

  select r.ok, r.message into v_ok, v_message
  from app.site_access_set_many(array[v_target], coalesce(v_role, 'member')) r;

  if v_ok is not true then
    raise exception '%', coalesce(v_message, 'The access role could not be changed') using errcode = '42501';
  end if;
end;
$$;

revoke all on function app.site_access_set_many(uuid[], text) from public, anon;
revoke all on function app.site_access_set(text, text) from public, anon;
grant execute on function app.site_access_set_many(uuid[], text) to authenticated;
grant execute on function app.site_access_set(text, text) to authenticated;

commit;
