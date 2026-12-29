-- Returns the signed-in user's own pet household in that customer's data mode,
-- or null when the login has no customer profile (for example staff logins).

begin;

create or replace function app.pet_my_household()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.customers;
begin
  if auth.uid() is null then
    return null;
  end if;
  select * into c from public.customers cu where cu.id = app.my_customer_id();
  if c.id is null or not exists (
    select 1 from public.customer_persons cp
     where cp.customer_id = c.id and cp.data_category = c.data_category and cp.effective_to is null
  ) then
    return null;
  end if;
  return app.pet_household(c.data_category);
end;
$$;

create or replace function public.pet_my_household()
returns jsonb language sql stable security invoker set search_path = '' as $$ select app.pet_my_household() $$;

revoke all on function app.pet_my_household() from public, anon, authenticated;
revoke all on function public.pet_my_household() from public, anon, authenticated;
grant execute on function app.pet_my_household() to authenticated;
grant execute on function public.pet_my_household() to authenticated;

commit;
