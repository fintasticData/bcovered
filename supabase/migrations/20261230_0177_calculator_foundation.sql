-- Interactive calculators: definitions, member saves, versions, scenarios, links, favourites, shares.
-- Writes go through SECURITY DEFINER RPCs. Calculations never change insured items or policies.

begin;

create table if not exists public.calculator_definitions (
  id text primary key,
  version integer not null default 1,
  name text not null,
  description text,
  category text not null check (category in ('generic','insurance','business','brokerage')),
  roles text[] not null default array['guest','customer']::text[],
  definition jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_calculations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  user_id uuid not null,
  customer_id uuid,
  person_id uuid,
  business_id uuid,
  calculator_id text not null,
  calculator_version integer not null default 1,
  name text not null,
  description text,
  inputs jsonb not null default '{}'::jsonb,
  outputs jsonb not null default '{}'::jsonb,
  assumptions jsonb not null default '{}'::jsonb,
  field_mappings jsonb not null default '{}'::jsonb,
  display_settings jsonb not null default '{}'::jsonb,
  calculation_mode text not null default 'snapshot' check (calculation_mode in ('linked','snapshot')),
  status text not null default 'draft' check (status in ('draft','saved','archived')),
  is_pinned boolean not null default false,
  is_favourite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_opened_at timestamptz,
  archived_at timestamptz
);

create index if not exists user_calculations_owner_idx
  on public.user_calculations (user_id, data_category, updated_at desc);
create index if not exists user_calculations_person_idx
  on public.user_calculations (person_id, data_category);

create table if not exists public.calculation_versions (
  id uuid primary key default gen_random_uuid(),
  calculation_id uuid not null references public.user_calculations(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  version_no integer not null,
  inputs jsonb not null default '{}'::jsonb,
  outputs jsonb not null default '{}'::jsonb,
  assumptions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (calculation_id, version_no)
);

create table if not exists public.calculation_scenarios (
  id uuid primary key default gen_random_uuid(),
  calculation_id uuid not null references public.user_calculations(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  name text not null,
  inputs jsonb not null default '{}'::jsonb,
  outputs jsonb not null default '{}'::jsonb,
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.calculation_links (
  id uuid primary key default gen_random_uuid(),
  calculation_id uuid not null references public.user_calculations(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  entity_type text not null,
  entity_id uuid not null,
  relationship_type text not null default 'subject',
  field_mappings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists calculation_links_entity_idx
  on public.calculation_links (entity_type, entity_id);
create unique index if not exists calculation_links_unique
  on public.calculation_links (calculation_id, entity_type, entity_id);

create table if not exists public.calculation_favourites (
  user_id uuid not null,
  calculator_id text not null references public.calculator_definitions(id),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  created_at timestamptz not null default now(),
  primary key (user_id, calculator_id, data_category)
);

create table if not exists public.calculation_shares (
  id uuid primary key default gen_random_uuid(),
  calculation_id uuid not null references public.user_calculations(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  shared_by uuid not null,
  shared_with uuid,
  permission text not null default 'view' check (permission in ('view','comment','scenario')),
  status text not null default 'active' check (status in ('active','revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists calculation_shares_calc_idx
  on public.calculation_shares (calculation_id, status);

alter table public.calculator_definitions enable row level security;
alter table public.user_calculations enable row level security;
alter table public.calculation_versions enable row level security;
alter table public.calculation_scenarios enable row level security;
alter table public.calculation_links enable row level security;
alter table public.calculation_favourites enable row level security;
alter table public.calculation_shares enable row level security;

create or replace function app.calculator_person_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_person uuid;
begin
  begin
    v_person := (app.profile_identity() ->> 'person_id')::uuid;
  exception when others then
    v_person := null;
  end;
  if v_person is not null then
    return v_person;
  end if;
  select cp.person_id into v_person
    from public.app_users u
    join public.customer_persons cp on cp.customer_id = u.customer_id and cp.effective_to is null and cp.role = 'self'
   where u.id = auth.uid()
   limit 1;
  return v_person;
end;
$$;

create or replace function app.calculator_owns_item(p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.insured_items i
     where i.id = p_item
       and i.status <> 'removed'
       and (
         i.person_id = app.calculator_person_id()
         or (app.is_staff() and i.tenant_id = app.tenant_id())
       )
  )
$$;

create or replace function app.calculator_can_read(p_calc public.user_calculations)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_calc.user_id = auth.uid()
    or (
      app.is_staff()
      and p_calc.tenant_id = app.tenant_id()
      and exists (
        select 1 from public.calculation_shares s
         where s.calculation_id = p_calc.id
           and s.status = 'active'
           and (s.shared_with is null or s.shared_with = auth.uid())
      )
    )
$$;

drop policy if exists calculator_definitions_read on public.calculator_definitions;
create policy calculator_definitions_read on public.calculator_definitions
  for select to authenticated, anon
  using (enabled);

drop policy if exists user_calculations_read on public.user_calculations;
create policy user_calculations_read on public.user_calculations
  for select to authenticated
  using (app.calculator_can_read(user_calculations));

drop policy if exists calculation_versions_read on public.calculation_versions;
create policy calculation_versions_read on public.calculation_versions
  for select to authenticated
  using (
    exists (
      select 1 from public.user_calculations c
       where c.id = calculation_id and app.calculator_can_read(c)
    )
  );

drop policy if exists calculation_scenarios_read on public.calculation_scenarios;
create policy calculation_scenarios_read on public.calculation_scenarios
  for select to authenticated
  using (
    exists (
      select 1 from public.user_calculations c
       where c.id = calculation_id and app.calculator_can_read(c)
    )
  );

drop policy if exists calculation_links_read on public.calculation_links;
create policy calculation_links_read on public.calculation_links
  for select to authenticated
  using (
    exists (
      select 1 from public.user_calculations c
       where c.id = calculation_id and app.calculator_can_read(c)
    )
  );

drop policy if exists calculation_favourites_read on public.calculation_favourites;
create policy calculation_favourites_read on public.calculation_favourites
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists calculation_shares_read on public.calculation_shares;
create policy calculation_shares_read on public.calculation_shares
  for select to authenticated
  using (
    shared_by = auth.uid()
    or shared_with = auth.uid()
    or (app.is_staff() and tenant_id = app.tenant_id())
  );

create or replace function public.calculator_fail(p_msg text)
returns void
language plpgsql
as $$
begin
  raise exception '%', p_msg;
end;
$$;

create or replace function public.calculator_save(
  p_id uuid,
  p_calculator_id text,
  p_name text,
  p_inputs jsonb,
  p_outputs jsonb,
  p_assumptions jsonb default '{}'::jsonb,
  p_field_mappings jsonb default '{}'::jsonb,
  p_mode text default 'snapshot',
  p_status text default 'saved',
  p_links jsonb default '[]'::jsonb,
  p_category text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid := app.tenant_id();
  v_cat text := coalesce(p_category, app.active_category(), 'live');
  v_person uuid := app.calculator_person_id();
  v_customer uuid := app.my_customer_id();
  v_row public.user_calculations;
  v_link jsonb;
  v_item uuid;
  v_ver integer;
begin
  if v_uid is null then perform public.calculator_fail('Sign in first.'); end if;
  if v_tenant is null then perform public.calculator_fail('No brokerage is linked to this login.'); end if;
  if v_cat not in ('sample','live') then perform public.calculator_fail('Unknown data category.'); end if;
  if p_calculator_id is null or p_name is null then perform public.calculator_fail('Name the calculation.'); end if;
  if p_mode not in ('linked','snapshot') then perform public.calculator_fail('Unknown calculation mode.'); end if;

  if p_id is null then
    insert into public.user_calculations (
      tenant_id, data_category, user_id, customer_id, person_id,
      calculator_id, name, inputs, outputs, assumptions, field_mappings,
      calculation_mode, status, last_opened_at
    ) values (
      v_tenant, v_cat, v_uid, v_customer, v_person,
      p_calculator_id, p_name, coalesce(p_inputs, '{}'::jsonb), coalesce(p_outputs, '{}'::jsonb),
      coalesce(p_assumptions, '{}'::jsonb), coalesce(p_field_mappings, '{}'::jsonb),
      p_mode, coalesce(p_status, 'saved'), now()
    ) returning * into v_row;
  else
    update public.user_calculations
       set name = p_name,
           inputs = coalesce(p_inputs, inputs),
           outputs = coalesce(p_outputs, outputs),
           assumptions = coalesce(p_assumptions, assumptions),
           field_mappings = coalesce(p_field_mappings, field_mappings),
           calculation_mode = p_mode,
           status = coalesce(p_status, status),
           updated_at = now(),
           last_opened_at = now()
     where id = p_id and user_id = v_uid
     returning * into v_row;
    if v_row.id is null then perform public.calculator_fail('Calculation not found.'); end if;
  end if;

  select coalesce(max(version_no), 0) + 1 into v_ver
    from public.calculation_versions where calculation_id = v_row.id;
  insert into public.calculation_versions (calculation_id, tenant_id, data_category, version_no, inputs, outputs, assumptions)
  values (v_row.id, v_row.tenant_id, v_row.data_category, v_ver, v_row.inputs, v_row.outputs, v_row.assumptions);

  if p_links is not null and jsonb_typeof(p_links) = 'array' then
    delete from public.calculation_links where calculation_id = v_row.id;
    for v_link in select * from jsonb_array_elements(p_links)
    loop
      v_item := nullif(v_link ->> 'entity_id', '')::uuid;
      if v_item is null then continue; end if;
      if coalesce(v_link ->> 'entity_type', 'insured_item') = 'insured_item' and not app.calculator_owns_item(v_item) then
        perform public.calculator_fail('You cannot link that item.');
      end if;
      insert into public.calculation_links (calculation_id, tenant_id, data_category, entity_type, entity_id, relationship_type, field_mappings)
      values (
        v_row.id, v_row.tenant_id, v_row.data_category,
        coalesce(v_link ->> 'entity_type', 'insured_item'),
        v_item,
        coalesce(v_link ->> 'relationship_type', 'subject'),
        coalesce(v_link -> 'field_mappings', '{}'::jsonb)
      );
    end loop;
  end if;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.calculator_list(p_category text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cat text := coalesce(p_category, app.active_category(), 'live');
begin
  if v_uid is null then perform public.calculator_fail('Sign in first.'); end if;
  return coalesce((
    select jsonb_agg(to_jsonb(c) order by c.is_pinned desc, c.updated_at desc)
      from public.user_calculations c
     where c.data_category = v_cat
       and app.calculator_can_read(c)
       and c.status <> 'archived'
  ), '[]'::jsonb);
end;
$$;

create or replace function public.calculator_get(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.user_calculations;
begin
  if auth.uid() is null then perform public.calculator_fail('Sign in first.'); end if;
  select * into v_row from public.user_calculations where id = p_id;
  if v_row.id is null or not app.calculator_can_read(v_row) then
    perform public.calculator_fail('Calculation not found.');
  end if;
  update public.user_calculations set last_opened_at = now() where id = p_id and user_id = auth.uid();
  return jsonb_build_object(
    'calculation', to_jsonb(v_row),
    'links', coalesce((select jsonb_agg(to_jsonb(l)) from public.calculation_links l where l.calculation_id = p_id), '[]'::jsonb),
    'scenarios', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at) from public.calculation_scenarios s where s.calculation_id = p_id), '[]'::jsonb),
    'shares', coalesce((select jsonb_agg(to_jsonb(s)) from public.calculation_shares s where s.calculation_id = p_id), '[]'::jsonb)
  );
end;
$$;

create or replace function public.calculator_set_status(p_id uuid, p_status text, p_favourite boolean default null, p_pinned boolean default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.user_calculations;
begin
  if auth.uid() is null then perform public.calculator_fail('Sign in first.'); end if;
  update public.user_calculations
     set status = coalesce(p_status, status),
         is_favourite = coalesce(p_favourite, is_favourite),
         is_pinned = coalesce(p_pinned, is_pinned),
         archived_at = case when p_status = 'archived' then now() when p_status = 'saved' then null else archived_at end,
         updated_at = now()
   where id = p_id and user_id = auth.uid()
   returning * into v_row;
  if v_row.id is null then perform public.calculator_fail('Calculation not found.'); end if;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.calculator_save_scenario(p_calculation_id uuid, p_name text, p_inputs jsonb, p_outputs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.user_calculations;
  v_s public.calculation_scenarios;
begin
  if auth.uid() is null then perform public.calculator_fail('Sign in first.'); end if;
  select * into v_row from public.user_calculations where id = p_calculation_id;
  if v_row.id is null then perform public.calculator_fail('Calculation not found.'); end if;
  if v_row.user_id <> auth.uid() and not exists (
    select 1 from public.calculation_shares s
     where s.calculation_id = p_calculation_id and s.status = 'active' and s.permission = 'scenario'
       and (s.shared_with is null or s.shared_with = auth.uid())
  ) then
    perform public.calculator_fail('You cannot add a scenario to this calculation.');
  end if;
  insert into public.calculation_scenarios (calculation_id, tenant_id, data_category, name, inputs, outputs, created_by)
  values (p_calculation_id, v_row.tenant_id, v_row.data_category, coalesce(p_name, 'Scenario'), coalesce(p_inputs, '{}'::jsonb), coalesce(p_outputs, '{}'::jsonb), auth.uid())
  returning * into v_s;
  return to_jsonb(v_s);
end;
$$;

create or replace function public.calculator_share(p_calculation_id uuid, p_permission text default 'view', p_shared_with uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.user_calculations;
  v_s public.calculation_shares;
begin
  if auth.uid() is null then perform public.calculator_fail('Sign in first.'); end if;
  select * into v_row from public.user_calculations where id = p_calculation_id and user_id = auth.uid();
  if v_row.id is null then perform public.calculator_fail('Calculation not found.'); end if;
  if p_permission not in ('view','comment','scenario') then perform public.calculator_fail('Unknown share permission.'); end if;
  insert into public.calculation_shares (calculation_id, tenant_id, data_category, shared_by, shared_with, permission)
  values (p_calculation_id, v_row.tenant_id, v_row.data_category, auth.uid(), p_shared_with, p_permission)
  returning * into v_s;
  return to_jsonb(v_s);
end;
$$;

create or replace function public.calculator_revoke_share(p_share_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.calculation_shares;
begin
  if auth.uid() is null then perform public.calculator_fail('Sign in first.'); end if;
  update public.calculation_shares
     set status = 'revoked', revoked_at = now()
   where id = p_share_id and shared_by = auth.uid()
   returning * into v_s;
  if v_s.id is null then perform public.calculator_fail('Share not found.'); end if;
  return to_jsonb(v_s);
end;
$$;

create or replace function public.calculator_list_shared(p_person_id uuid, p_category text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cat text := coalesce(p_category, app.active_category(), 'sample');
begin
  if auth.uid() is null then perform public.calculator_fail('Sign in first.'); end if;
  if not app.is_staff() then perform public.calculator_fail('Staff only.'); end if;
  return coalesce((
    select jsonb_agg(to_jsonb(c) order by c.updated_at desc)
      from public.user_calculations c
      join public.calculation_shares s on s.calculation_id = c.id and s.status = 'active'
     where c.person_id = p_person_id
       and c.data_category = v_cat
       and c.tenant_id = app.tenant_id()
  ), '[]'::jsonb);
end;
$$;

create or replace function public.calculator_toggle_favourite(p_calculator_id text, p_category text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cat text := coalesce(p_category, app.active_category(), 'live');
  v_tenant uuid := app.tenant_id();
begin
  if auth.uid() is null then perform public.calculator_fail('Sign in first.'); end if;
  if exists (select 1 from public.calculation_favourites where user_id = auth.uid() and calculator_id = p_calculator_id and data_category = v_cat) then
    delete from public.calculation_favourites where user_id = auth.uid() and calculator_id = p_calculator_id and data_category = v_cat;
    return jsonb_build_object('favourite', false);
  end if;
  insert into public.calculation_favourites (user_id, calculator_id, tenant_id, data_category)
  values (auth.uid(), p_calculator_id, v_tenant, v_cat);
  return jsonb_build_object('favourite', true);
end;
$$;

revoke all on function public.calculator_save(uuid, text, text, jsonb, jsonb, jsonb, jsonb, text, text, jsonb, text) from public, anon;
revoke all on function public.calculator_list(text) from public, anon;
revoke all on function public.calculator_get(uuid) from public, anon;
revoke all on function public.calculator_set_status(uuid, text, boolean, boolean) from public, anon;
revoke all on function public.calculator_save_scenario(uuid, text, jsonb, jsonb) from public, anon;
revoke all on function public.calculator_share(uuid, text, uuid) from public, anon;
revoke all on function public.calculator_revoke_share(uuid) from public, anon;
revoke all on function public.calculator_list_shared(uuid, text) from public, anon;
revoke all on function public.calculator_toggle_favourite(text, text) from public, anon;

grant execute on function public.calculator_save(uuid, text, text, jsonb, jsonb, jsonb, jsonb, text, text, jsonb, text) to authenticated;
grant execute on function public.calculator_list(text) to authenticated;
grant execute on function public.calculator_get(uuid) to authenticated;
grant execute on function public.calculator_set_status(uuid, text, boolean, boolean) to authenticated;
grant execute on function public.calculator_save_scenario(uuid, text, jsonb, jsonb) to authenticated;
grant execute on function public.calculator_share(uuid, text, uuid) to authenticated;
grant execute on function public.calculator_revoke_share(uuid) to authenticated;
grant execute on function public.calculator_list_shared(uuid, text) to authenticated;
grant execute on function public.calculator_toggle_favourite(text, text) to authenticated;
grant execute on function app.calculator_person_id() to authenticated, anon;
grant execute on function app.calculator_owns_item(uuid) to authenticated;
grant execute on function app.calculator_can_read(public.user_calculations) to authenticated;
grant select on public.calculator_definitions to anon, authenticated;
grant select on public.user_calculations to authenticated;
grant select on public.calculation_versions to authenticated;
grant select on public.calculation_scenarios to authenticated;
grant select on public.calculation_links to authenticated;
grant select on public.calculation_favourites to authenticated;
grant select on public.calculation_shares to authenticated;
revoke select on public.user_calculations from anon, public;
revoke select on public.calculation_versions from anon, public;
revoke select on public.calculation_scenarios from anon, public;
revoke select on public.calculation_links from anon, public;
revoke select on public.calculation_favourites from anon, public;
revoke select on public.calculation_shares from anon, public;

do $$
declare t text;
begin
  foreach t in array array[
    'user_calculations','calculation_versions','calculation_scenarios',
    'calculation_links','calculation_favourites','calculation_shares'
  ]
  loop
    execute format('revoke insert, update, delete, truncate, references, trigger on table public.%I from authenticated, anon, public', t);
  end loop;
end $$;

insert into public.calculator_definitions (id, version, name, description, category, roles) values
  ('premium-savings', 1, 'Premium Savings', 'Compare current and alternative monthly premiums.', 'insurance', array['guest','customer','business','broker','staff']),
  ('percentage-change', 1, 'Percentage Increase and Decrease', 'Apply a percentage change to an amount.', 'generic', array['guest','customer','business','broker','staff']),
  ('vehicle-depreciation', 1, 'Vehicle Depreciation', 'Project a vehicle value after annual depreciation.', 'insurance', array['guest','customer','business','broker','staff']),
  ('replacement-value', 1, 'Replacement Value', 'Project a future replacement cost using inflation.', 'insurance', array['guest','customer','business','broker','staff']),
  ('excess-comparison', 1, 'Excess Comparison', 'Compare excess options using supplied premiums.', 'insurance', array['guest','customer','business','broker','staff']),
  ('cover-gap', 1, 'Cover Gap', 'See the shortfall between asset value and insured value.', 'insurance', array['guest','customer','business','broker','staff']),
  ('premium-escalation', 1, 'Premium Escalation', 'Project a premium after a constant annual increase.', 'insurance', array['guest','customer','business','broker','staff']),
  ('insurance-affordability', 1, 'Insurance Affordability', 'Estimate an insurance budget from income and expenses.', 'insurance', array['guest','customer','business','broker','staff']),
  ('fleet-insurance', 1, 'Fleet Insurance', 'Estimate fleet premium from vehicle count and average premium.', 'business', array['guest','business','broker','staff']),
  ('broker-commission', 1, 'Broker Commission', 'Estimate commission from premium and commission percentage.', 'brokerage', array['broker','staff']),
  ('compound-growth', 1, 'Compound Growth', 'Project compound growth of a starting amount.', 'generic', array['guest','customer','business','broker','staff']),
  ('break-even', 1, 'Break-even', 'See how many periods of saving recover an upfront cost.', 'generic', array['guest','customer','business','broker','staff'])
on conflict (id) do update set name = excluded.name, description = excluded.description, updated_at = now();

insert into public.business_capabilities (
  capability_key, business_name, description, family, entity_types,
  io_class, approval_level, handler_kind, handler_name, environments,
  implementation_status, testing_status, enabled, owned_by_copilot, version
) values
  ('calculators.list', 'List calculators', 'List available calculator definitions and saved calculations.', 'calculators', array['calculation'],
   'read', 1, 'mcp_job', 'calculators.list', array['sample','live'], 'implemented', 'untested', true, 'ava', '1'),
  ('calculators.run', 'Run calculator', 'Run a registered calculator with supplied inputs.', 'calculators', array['calculation'],
   'read', 1, 'mcp_job', 'calculators.run', array['sample','live'], 'implemented', 'untested', true, 'ava', '1'),
  ('calculators.save', 'Save calculation', 'Save a member calculation after confirmation.', 'calculators', array['calculation'],
   'write', 2, 'mcp_job', 'calculators.save', array['sample','live'], 'implemented', 'untested', true, 'ava', '1'),
  ('calculators.share', 'Share calculation', 'Share a saved calculation with a broker after confirmation.', 'calculators', array['calculation'],
   'write', 2, 'mcp_job', 'calculators.share', array['sample','live'], 'implemented', 'untested', true, 'ava', '1')
on conflict (capability_key, version) do update
  set enabled = true, owned_by_copilot = 'ava', implementation_status = 'implemented', updated_at = now();

commit;
