-- Fintastic Connections: business capability + intention registries for Ava/Russ.
-- Build once; authorize before MCP jobs. Apply after admin trix / copilot foundations.

begin;

-- ------------------------------------------------------------------ tables
create table if not exists public.business_capabilities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid null references public.organisations(id),
  capability_key text not null,
  business_name text not null,
  description text not null default '',
  family text not null,
  entity_types text[] not null default '{}',
  input_schema jsonb not null default '{}'::jsonb,
  output_schema jsonb not null default '{}'::jsonb,
  required_permissions text[] not null default '{}',
  io_class text not null check (io_class in ('read', 'write')),
  approval_level int not null check (approval_level between 1 and 5),
  handler_kind text not null check (handler_kind in ('mcp_job', 'rpc', 'route_action')),
  handler_name text not null,
  environments text[] not null default array['sample'],
  dependencies text[] not null default '{}',
  version text not null default '1',
  implementation_status text not null
    check (implementation_status in (
      'planned', 'in_development', 'implemented', 'tested', 'production_ready', 'disabled'
    )),
  testing_status text not null default 'untested',
  enabled boolean not null default false,
  owned_by_copilot text not null check (owned_by_copilot in ('ava', 'russ', 'shared')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (capability_key, version)
);

create index if not exists business_capabilities_handler_idx on public.business_capabilities (handler_name);
create index if not exists business_capabilities_family_idx on public.business_capabilities (family);
create index if not exists business_capabilities_enabled_idx on public.business_capabilities (enabled) where enabled;

create table if not exists public.business_intentions (
  id uuid primary key default gen_random_uuid(),
  intention_key text not null unique,
  title text not null,
  description text not null default '',
  supported_roles text[] not null default '{}',
  required_context jsonb not null default '{}'::jsonb,
  capability_keys text[] not null default '{}',
  process_sequence jsonb not null default '[]'::jsonb,
  business_rules jsonb not null default '{}'::jsonb,
  expected_outputs jsonb not null default '{}'::jsonb,
  approval_checkpoints jsonb not null default '[]'::jsonb,
  presentation_formats text[] not null default array['ava_panel'],
  nl_phrases text[] not null default '{}',
  switchboard_code text null,
  owned_by_copilot text not null check (owned_by_copilot in ('ava', 'russ', 'shared')),
  implementation_status text not null default 'planned'
    check (implementation_status in (
      'planned', 'in_development', 'implemented', 'tested', 'production_ready', 'disabled'
    )),
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.intention_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  intention_key text not null,
  initiated_by uuid not null,
  copilot text not null check (copilot in ('ava', 'russ')),
  working_on jsonb not null default '{}'::jsonb,
  status text not null check (status in (
    'running', 'awaiting_approval', 'approved', 'rejected', 'executing', 'completed', 'failed', 'cancelled'
  )),
  findings jsonb not null default '{}'::jsonb,
  recommendations jsonb not null default '{}'::jsonb,
  approval_decision jsonb null,
  execution_results jsonb not null default '{}'::jsonb,
  data_category text not null check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists intention_runs_tenant_idx on public.intention_runs (tenant_id, created_at desc);
create index if not exists intention_runs_initiator_idx on public.intention_runs (initiated_by, created_at desc);

-- ------------------------------------------------------------------ RLS
alter table public.business_capabilities enable row level security;
alter table public.business_intentions enable row level security;
alter table public.intention_runs enable row level security;

drop policy if exists business_capabilities_staff_select on public.business_capabilities;
create policy business_capabilities_staff_select on public.business_capabilities
  for select to authenticated
  using ((select app.is_staff()) and (tenant_id is null or tenant_id = (select app.tenant_id())));

drop policy if exists business_capabilities_manager_update on public.business_capabilities;
create policy business_capabilities_manager_update on public.business_capabilities
  for update to authenticated
  using ((select app.is_staff()) and (select app.role()) in ('manager', 'admin') and (tenant_id is null or tenant_id = (select app.tenant_id())))
  with check ((select app.is_staff()) and (select app.role()) in ('manager', 'admin') and (tenant_id is null or tenant_id = (select app.tenant_id())));

drop policy if exists business_intentions_staff_select on public.business_intentions;
create policy business_intentions_staff_select on public.business_intentions
  for select to authenticated
  using ((select app.is_staff()));

drop policy if exists business_intentions_manager_update on public.business_intentions;
create policy business_intentions_manager_update on public.business_intentions
  for update to authenticated
  using ((select app.is_staff()) and (select app.role()) in ('manager', 'admin'))
  with check ((select app.is_staff()) and (select app.role()) in ('manager', 'admin'));

drop policy if exists intention_runs_staff_select on public.intention_runs;
create policy intention_runs_staff_select on public.intention_runs
  for select to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()) and data_category = (select app.active_category()));

drop policy if exists intention_runs_staff_insert on public.intention_runs;
create policy intention_runs_staff_insert on public.intention_runs
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_staff())
    and initiated_by = auth.uid()
    and data_category = (select app.active_category())
  );

drop policy if exists intention_runs_staff_update on public.intention_runs;
create policy intention_runs_staff_update on public.intention_runs
  for update to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()) and data_category = (select app.active_category()))
  with check (tenant_id = (select app.tenant_id()) and (select app.is_staff()) and data_category = (select app.active_category()));

grant select on public.business_capabilities to authenticated;
grant update (enabled, updated_at) on public.business_capabilities to authenticated;
grant select on public.business_intentions to authenticated;
grant update (enabled, updated_at) on public.business_intentions to authenticated;
grant select, insert, update on public.intention_runs to authenticated;

-- ------------------------------------------------------------------ RPCs
create or replace function public.fc_list_capabilities(p_category text default null)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid;
begin
  t := public.copilot_guard(coalesce(nullif(p_category, ''), app.active_category()));
  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'capability_key', c.capability_key,
          'business_name', c.business_name,
          'description', c.description,
          'family', c.family,
          'io_class', c.io_class,
          'approval_level', c.approval_level,
          'handler_kind', c.handler_kind,
          'handler_name', c.handler_name,
          'environments', c.environments,
          'implementation_status', c.implementation_status,
          'testing_status', c.testing_status,
          'enabled', c.enabled,
          'owned_by_copilot', c.owned_by_copilot,
          'version', c.version
        )
        order by c.family, c.capability_key
      )
      from public.business_capabilities c
      where c.tenant_id is null or c.tenant_id = t
    ),
    '[]'::jsonb
  );
end;
$$;

create or replace function public.fc_set_capability_enabled(p_capability_key text, p_enabled boolean)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := app.tenant_id();
  row public.business_capabilities;
begin
  if auth.uid() is null or t is null or not app.is_staff() then
    raise exception using message = 'forbidden', detail = 'Sign in as brokerage staff.';
  end if;
  if app.role() not in ('manager', 'admin') then
    raise exception using message = 'forbidden', detail = 'Only managers and admins can enable or disable capabilities.';
  end if;
  update public.business_capabilities c
     set enabled = p_enabled, updated_at = now()
   where c.capability_key = p_capability_key
     and (c.tenant_id is null or c.tenant_id = t)
  returning * into row;
  if row.id is null then
    raise exception using message = 'not_found', detail = 'Capability not found.';
  end if;
  return jsonb_build_object(
    'capability_key', row.capability_key,
    'enabled', row.enabled,
    'owned_by_copilot', row.owned_by_copilot,
    'implementation_status', row.implementation_status
  );
end;
$$;

create or replace function public.fc_authorize_capability(
  p_handler_name text,
  p_category text,
  p_copilot text,
  p_approved boolean default false
)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid;
  c public.business_capabilities;
begin
  t := public.copilot_guard(p_category);
  if p_copilot not in ('ava', 'russ', 'ar', 'shared') then
    return jsonb_build_object('ok', false, 'code', 'refused', 'message', 'Only Ava and Russ may invoke business capabilities.');
  end if;
  select * into c
    from public.business_capabilities x
   where x.handler_name = p_handler_name
     and (x.tenant_id is null or x.tenant_id = t)
   order by case when x.tenant_id = t then 0 else 1 end
   limit 1;
  if c.id is null then
    return jsonb_build_object('ok', false, 'code', 'not_registered', 'message', format('Capability for %s is not registered.', p_handler_name));
  end if;
  if not c.enabled or c.implementation_status = 'disabled' then
    return jsonb_build_object('ok', false, 'code', 'disabled', 'message', format('%s is disabled.', c.capability_key));
  end if;
  if not (p_category = any (c.environments)) then
    return jsonb_build_object('ok', false, 'code', 'environment', 'message', format('%s is not enabled for %s.', c.capability_key, p_category));
  end if;
  if c.owned_by_copilot = 'ava' and p_copilot = 'russ' then
    return jsonb_build_object('ok', false, 'code', 'wrong_copilot', 'message', format('%s is owned by Ava.', c.capability_key));
  end if;
  if c.owned_by_copilot = 'russ' and p_copilot = 'ava' then
    return jsonb_build_object('ok', false, 'code', 'wrong_copilot', 'message', format('%s is owned by Russ.', c.capability_key));
  end if;
  if c.approval_level >= 4 and c.io_class = 'write' and not coalesce(p_approved, false) then
    return jsonb_build_object(
      'ok', false,
      'code', 'needs_approval',
      'message', format('%s requires approval before execution.', c.capability_key),
      'capability', jsonb_build_object(
        'capability_key', c.capability_key,
        'approval_level', c.approval_level,
        'handler_name', c.handler_name
      )
    );
  end if;
  return jsonb_build_object(
    'ok', true,
    'capability', jsonb_build_object(
      'capability_key', c.capability_key,
      'business_name', c.business_name,
      'family', c.family,
      'io_class', c.io_class,
      'approval_level', c.approval_level,
      'handler_name', c.handler_name,
      'owned_by_copilot', c.owned_by_copilot
    )
  );
end;
$$;

create or replace function public.fc_create_intention_run(
  p_category text,
  p_intention_key text,
  p_copilot text,
  p_working_on jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid;
  run public.intention_runs;
  intent public.business_intentions;
begin
  t := public.copilot_guard(p_category);
  if p_copilot not in ('ava', 'russ') then
    raise exception using message = 'refused', detail = 'Only Ava and Russ may start intention runs.';
  end if;
  select * into intent from public.business_intentions where intention_key = p_intention_key and enabled;
  if intent.id is null then
    raise exception using message = 'not_found', detail = 'Intention is not enabled.';
  end if;
  insert into public.intention_runs (
    tenant_id, intention_key, initiated_by, copilot, working_on, status, data_category
  ) values (
    t, p_intention_key, auth.uid(), p_copilot, coalesce(p_working_on, '{}'::jsonb), 'running', p_category
  ) returning * into run;
  return jsonb_build_object(
    'id', run.id,
    'intention_key', run.intention_key,
    'status', run.status,
    'copilot', run.copilot,
    'data_category', run.data_category
  );
end;
$$;

create or replace function public.fc_update_intention_run(
  p_category text,
  p_run_id uuid,
  p_status text default null,
  p_findings jsonb default null,
  p_recommendations jsonb default null,
  p_approval_decision jsonb default null,
  p_execution_results jsonb default null
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid;
  run public.intention_runs;
begin
  t := public.copilot_guard(p_category);
  update public.intention_runs r
     set status = coalesce(p_status, r.status),
         findings = coalesce(p_findings, r.findings),
         recommendations = coalesce(p_recommendations, r.recommendations),
         approval_decision = coalesce(p_approval_decision, r.approval_decision),
         execution_results = coalesce(p_execution_results, r.execution_results),
         updated_at = now()
   where r.id = p_run_id
     and r.tenant_id = t
     and r.data_category = p_category
  returning * into run;
  if run.id is null then
    raise exception using message = 'not_found', detail = 'Intention run not found.';
  end if;
  return jsonb_build_object(
    'id', run.id,
    'intention_key', run.intention_key,
    'status', run.status,
    'findings', run.findings,
    'recommendations', run.recommendations,
    'approval_decision', run.approval_decision,
    'execution_results', run.execution_results
  );
end;
$$;

revoke all on function public.fc_list_capabilities(text) from public, anon;
revoke all on function public.fc_set_capability_enabled(text, boolean) from public, anon;
revoke all on function public.fc_authorize_capability(text, text, text, boolean) from public, anon;
revoke all on function public.fc_create_intention_run(text, text, text, jsonb) from public, anon;
revoke all on function public.fc_update_intention_run(text, uuid, text, jsonb, jsonb, jsonb, jsonb) from public, anon;

grant execute on function public.fc_list_capabilities(text) to authenticated;
grant execute on function public.fc_set_capability_enabled(text, boolean) to authenticated;
grant execute on function public.fc_authorize_capability(text, text, text, boolean) to authenticated;
grant execute on function public.fc_create_intention_run(text, text, text, jsonb) to authenticated;
grant execute on function public.fc_update_intention_run(text, uuid, text, jsonb, jsonb, jsonb, jsonb) to authenticated;

-- ------------------------------------------------------------------ seed capabilities (demos 1–3 + related reads/writes)
insert into public.business_capabilities (
  capability_key, business_name, description, family, entity_types, io_class, approval_level,
  handler_kind, handler_name, environments, implementation_status, testing_status, enabled, owned_by_copilot
) values
  ('customers.search', 'Find customers', 'Search clients, accounts and policies by name or number.', 'customers', array['person','account','policy'], 'read', 1, 'mcp_job', 'records.search', array['sample','live'], 'tested', 'tested', true, 'shared'),
  ('customers.overview', 'Customer overview', 'Linked accounts, people, policies, notes and open follow-ups.', 'customers', array['person','account'], 'read', 1, 'mcp_job', 'records.overview', array['sample','live'], 'tested', 'tested', true, 'shared'),
  ('customers.history', 'Customer history', 'Notes, follow-ups, policies and quote requests in date order.', 'customers', array['person','account'], 'read', 1, 'mcp_job', 'history.list', array['sample','live'], 'tested', 'tested', true, 'shared'),
  ('policies.list.personal', 'List personal policies', 'Motor, home, contents and individual life policies.', 'policies', array['person','account','policy'], 'read', 1, 'mcp_job', 'ava.policies.list', array['sample','live'], 'implemented', 'tested', true, 'ava'),
  ('policies.get.personal', 'Get personal policy', 'One personal policy with parties and notes.', 'policies', array['policy'], 'read', 1, 'mcp_job', 'ava.policy.get', array['sample','live'], 'implemented', 'tested', true, 'ava'),
  ('policies.list.business', 'List business policies', 'Commercial and group risk policies for an account.', 'policies', array['account','policy'], 'read', 1, 'mcp_job', 'russ.policies.list', array['sample','live'], 'implemented', 'tested', true, 'russ'),
  ('business.overview', 'Business overview', 'Commercial account overview for Russ.', 'businesses', array['account'], 'read', 1, 'mcp_job', 'russ.business.overview', array['sample','live'], 'implemented', 'tested', true, 'russ'),
  ('renewals.list', 'List renewals', 'Upcoming renewals for Russ.', 'renewals', array['policy'], 'read', 1, 'mcp_job', 'russ.renewals.list', array['sample'], 'implemented', 'untested', true, 'russ'),
  ('tasks.create', 'Create follow-up task', 'Create a broker follow-up against a client, account or policy.', 'tasks', array['person','account','policy'], 'write', 4, 'mcp_job', 'task.create', array['sample','live'], 'implemented', 'tested', true, 'shared'),
  ('tasks.sales_followup', 'Create sales follow-up', 'Dated follow-up linked to an offer.', 'tasks', array['person','offer'], 'write', 4, 'mcp_job', 'sales.followup.create', array['sample','live'], 'implemented', 'tested', true, 'shared'),
  ('interactions.record', 'Record interaction', 'Save a note, call, meeting or email.', 'communications', array['person','account','policy'], 'write', 4, 'mcp_job', 'interaction.record', array['sample','live'], 'implemented', 'tested', true, 'shared'),
  ('clients.create', 'Create client', 'Create a person client with duplicate checks.', 'customers', array['person'], 'write', 4, 'mcp_job', 'client.create', array['sample','live'], 'implemented', 'tested', true, 'shared'),
  ('accounts.create', 'Create account', 'Create a personal or commercial account.', 'customers', array['account'], 'write', 4, 'mcp_job', 'account.create', array['sample','live'], 'implemented', 'tested', true, 'shared'),
  ('quotes.request.personal', 'Create personal quote request', 'Capture a personal quote request (no insurer call).', 'quotations', array['account','person'], 'write', 4, 'mcp_job', 'ava.quote_request.create', array['sample'], 'implemented', 'untested', true, 'ava'),
  ('claims.create', 'Create claim', 'Register a claim draft via sales/pc claim create.', 'claims', array['person','policy'], 'write', 4, 'mcp_job', 'pc.claim.create', array['sample'], 'implemented', 'untested', true, 'shared')
on conflict (capability_key, version) do update set
  business_name = excluded.business_name,
  description = excluded.description,
  enabled = excluded.enabled,
  implementation_status = excluded.implementation_status,
  testing_status = excluded.testing_status,
  approval_level = excluded.approval_level,
  environments = excluded.environments,
  updated_at = now();

insert into public.business_intentions (
  intention_key, title, description, supported_roles, required_context, capability_keys,
  process_sequence, expected_outputs, approval_checkpoints, nl_phrases, switchboard_code,
  owned_by_copilot, implementation_status, enabled
) values
(
  'customer_profile',
  'Complete customer profile',
  'Retrieve a consolidated authorised customer profile for Ava.',
  array['broker','manager','admin'],
  '{"needs":["person_or_account"]}'::jsonb,
  array['customers.search','customers.overview','customers.history','policies.list.personal'],
  '[{"step":"resolve"},{"step":"retrieve"},{"step":"present_findings"}]'::jsonb,
  '{"findings":["identity","accounts","policies","tasks","recent_activity"]}'::jsonb,
  '[]'::jsonb,
  array[
    'show me everything about this customer',
    'complete customer profile',
    'customer profile',
    'tell me about this customer',
    'full profile for this client'
  ],
  '1.1',
  'ava',
  'implemented',
  true
),
(
  'prepare_customer_meeting',
  'Prepare customer meeting brief',
  'Consolidate customer, policies, tasks and activity into a meeting brief. Gaps are potential only.',
  array['broker','manager','admin'],
  '{"needs":["person_or_account"]}'::jsonb,
  array['customers.overview','customers.history','policies.list.personal'],
  '[{"step":"retrieve"},{"step":"analyse"},{"step":"prepare_brief"},{"step":"present_findings"}]'::jsonb,
  '{"findings":["meeting_brief","discussion_points","potential_gaps"]}'::jsonb,
  '[]'::jsonb,
  array[
    'prepare me for my meeting with this customer',
    'prepare for meeting',
    'meeting brief',
    'customer meeting prep',
    'prepare meeting pack'
  ],
  '1.2',
  'ava',
  'implemented',
  true
),
(
  'create_followup_tasks',
  'Create approved follow-up tasks',
  'Propose follow-up tasks for approval, then execute through task.create.',
  array['broker','manager','admin'],
  '{"needs":["person_or_account"]}'::jsonb,
  array['tasks.create'],
  '[{"step":"prepare"},{"step":"approve"},{"step":"execute"},{"step":"results"}]'::jsonb,
  '{"results":["task_receipts"]}'::jsonb,
  '[{"level":4,"label":"Approve task creation"}]'::jsonb,
  array[
    'create a follow-up task',
    'create follow-up tasks',
    'schedule a callback',
    'add a follow-up for this customer',
    'create approved customer follow-up'
  ],
  '1.3',
  'ava',
  'implemented',
  true
)
on conflict (intention_key) do update set
  title = excluded.title,
  description = excluded.description,
  capability_keys = excluded.capability_keys,
  nl_phrases = excluded.nl_phrases,
  enabled = excluded.enabled,
  implementation_status = excluded.implementation_status,
  updated_at = now();

commit;
