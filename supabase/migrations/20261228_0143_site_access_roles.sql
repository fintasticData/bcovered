-- Site access roles for restricted areas of the B-Covered site.
-- system_owner: every area and can assign roles
-- developer:    Development environment (/dev and legacy workspaces) and MCP
-- operator:     MCP
-- Everyone else: public site, Ava and My App.
-- clinton@fintasticdata.com is the system owner.

begin;

create table if not exists public.site_access_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('system_owner', 'developer', 'operator')),
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists site_access_roles_granted_by_idx on public.site_access_roles (granted_by);

alter table public.site_access_roles enable row level security;

revoke all on public.site_access_roles from anon, authenticated;
grant select on public.site_access_roles to authenticated;

drop policy if exists site_access_roles_select_own on public.site_access_roles;
create policy site_access_roles_select_own on public.site_access_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function app.site_access_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select r.role from public.site_access_roles r where r.user_id = (select auth.uid());
$$;

create or replace function app.site_access_list()
returns table (user_id uuid, email text, full_name text, role text, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if app.site_access_role() is distinct from 'system_owner' then
    raise exception 'Only the system owner can view access roles' using errcode = '42501';
  end if;
  return query
    select r.user_id, u.email::text, au.full_name::text, r.role, r.updated_at
    from public.site_access_roles r
    join auth.users u on u.id = r.user_id
    left join public.app_users au on au.id = r.user_id
    order by case r.role when 'system_owner' then 0 when 'developer' then 1 else 2 end, u.email;
end;
$$;

create or replace function app.site_access_set(p_email text, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target uuid;
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if app.site_access_role() is distinct from 'system_owner' then
    raise exception 'Only the system owner can change access roles' using errcode = '42501';
  end if;
  select u.id into v_target from auth.users u where lower(u.email) = v_email;
  if v_target is null then
    raise exception 'No account exists for %. Ask them to create an account first.', v_email using errcode = 'P0002';
  end if;
  if v_target = v_uid then
    raise exception 'You cannot change your own access role' using errcode = '42501';
  end if;
  if exists (select 1 from public.site_access_roles r where r.user_id = v_target and r.role = 'system_owner') then
    raise exception 'The system owner role cannot be changed here' using errcode = '42501';
  end if;

  if p_role is null or p_role = '' then
    delete from public.site_access_roles r where r.user_id = v_target;
    return;
  end if;
  if p_role not in ('developer', 'operator') then
    raise exception 'Choose developer or operator' using errcode = '22023';
  end if;
  if v_email like '%.demo' then
    raise exception 'Demo accounts cannot be given access roles' using errcode = '22023';
  end if;

  insert into public.site_access_roles (user_id, role, granted_by)
  values (v_target, p_role, v_uid)
  on conflict (user_id) do update
    set role = excluded.role, granted_by = excluded.granted_by, updated_at = now();
end;
$$;

create or replace function public.site_access_list()
returns table (user_id uuid, email text, full_name text, role text, updated_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from app.site_access_list();
$$;

create or replace function public.site_access_set(p_email text, p_role text default null)
returns void
language sql
security invoker
set search_path = ''
as $$
  select app.site_access_set(p_email, p_role);
$$;

revoke all on function app.site_access_role() from public, anon;
revoke all on function app.site_access_list() from public, anon;
revoke all on function app.site_access_set(text, text) from public, anon;
revoke all on function public.site_access_list() from public, anon;
revoke all on function public.site_access_set(text, text) from public, anon;

grant execute on function app.site_access_role() to authenticated;
grant execute on function app.site_access_list() to authenticated;
grant execute on function app.site_access_set(text, text) to authenticated;
grant execute on function public.site_access_list() to authenticated;
grant execute on function public.site_access_set(text, text) to authenticated;

insert into public.site_access_roles (user_id, role)
select u.id, 'system_owner' from auth.users u where lower(u.email) = 'clinton@fintasticdata.com'
on conflict (user_id) do update set role = 'system_owner', updated_at = now();

commit;
