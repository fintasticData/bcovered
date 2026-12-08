-- QE External Quote API correlation store (requestID, poll state, sanitised payloads).
-- Demo never writes environment=live against sample book from the Edge proxy; this table still records test/live attempts.

create table if not exists public.qe_external_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  customer_quote_request_id uuid,
  environment text not null check (environment in ('test', 'live')),
  external_request_id bigint,
  poll_status text not null default 'draft'
    check (poll_status in ('draft', 'submitted', 'polling', 'completed', 'partial', 'failed', 'timeout')),
  risk_class text,
  idempotency_key text,
  request_payload jsonb,
  result_payload jsonb,
  last_error text,
  submitted_at timestamptz,
  completed_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, idempotency_key),
  foreign key (customer_quote_request_id, data_category)
    references public.customer_quote_requests (id, data_category)
);

create index if not exists qe_external_requests_tenant_created_idx
  on public.qe_external_requests (tenant_id, data_category, created_at desc);

create index if not exists qe_external_requests_external_id_idx
  on public.qe_external_requests (tenant_id, external_request_id)
  where external_request_id is not null;

create index if not exists qe_external_requests_quote_req_idx
  on public.qe_external_requests (customer_quote_request_id)
  where customer_quote_request_id is not null;

alter table public.qe_external_requests enable row level security;

drop policy if exists qe_external_requests_staff on public.qe_external_requests;
create policy qe_external_requests_staff on public.qe_external_requests for all to authenticated
  using (tenant_id = app.tenant_id() and app.is_staff() and data_category = app.active_category())
  with check (tenant_id = app.tenant_id() and app.is_staff() and data_category = app.active_category());

-- ------------------------------------------------------------------ qe_record_external_request
create or replace function public.qe_record_external_request(
  p_category text,
  p_environment text,
  p_external_request_id bigint,
  p_customer_quote_request_id uuid default null,
  p_idempotency_key text default null,
  p_risk_class text default null,
  p_request_payload jsonb default null,
  p_result_payload jsonb default null,
  p_poll_status text default 'submitted'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := app.tenant_id();
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  existing public.qe_external_requests%rowtype;
  row public.qe_external_requests%rowtype;
begin
  if auth.uid() is null or t is null or not app.is_staff() then
    raise exception 'not authorised';
  end if;
  if cat not in ('sample', 'live') then raise exception 'invalid category'; end if;
  if p_environment not in ('test', 'live') then raise exception 'invalid environment'; end if;
  if p_external_request_id is null then raise exception 'external_request_id required'; end if;
  if coalesce(p_poll_status, 'submitted') not in ('draft','submitted','polling','completed','partial','failed','timeout') then
    raise exception 'invalid poll_status';
  end if;

  if p_idempotency_key is not null then
    select * into existing
      from public.qe_external_requests
     where tenant_id = t and data_category = cat and idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object(
        'id', existing.id,
        'external_request_id', existing.external_request_id,
        'poll_status', existing.poll_status,
        'reused', true
      );
    end if;
  end if;

  insert into public.qe_external_requests (
    tenant_id, data_category, customer_quote_request_id, environment,
    external_request_id, poll_status, risk_class, idempotency_key,
    request_payload, result_payload, submitted_at, created_by
  ) values (
    t, cat, p_customer_quote_request_id, p_environment,
    p_external_request_id, coalesce(p_poll_status, 'submitted'), p_risk_class, p_idempotency_key,
    p_request_payload, p_result_payload, now(), auth.uid()
  )
  returning * into row;

  return jsonb_build_object(
    'id', row.id,
    'external_request_id', row.external_request_id,
    'poll_status', row.poll_status,
    'reused', false
  );
end;
$$;

revoke all on function public.qe_record_external_request(text, text, bigint, uuid, text, text, jsonb, jsonb, text) from public, anon;
grant execute on function public.qe_record_external_request(text, text, bigint, uuid, text, text, jsonb, jsonb, text) to authenticated;

-- ------------------------------------------------------------------ qe_update_external_request
create or replace function public.qe_update_external_request(
  p_category text,
  p_id uuid,
  p_poll_status text default null,
  p_result_payload jsonb default null,
  p_last_error text default null,
  p_completed boolean default false
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := app.tenant_id();
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  row public.qe_external_requests%rowtype;
begin
  if auth.uid() is null or t is null or not app.is_staff() then
    raise exception 'not authorised';
  end if;

  update public.qe_external_requests q
     set poll_status = coalesce(p_poll_status, q.poll_status),
         result_payload = coalesce(p_result_payload, q.result_payload),
         last_error = coalesce(p_last_error, q.last_error),
         completed_at = case when p_completed then now() else q.completed_at end,
         updated_at = now()
   where q.id = p_id and q.tenant_id = t and q.data_category = cat
  returning * into row;

  if not found then raise exception 'qe request not found'; end if;

  return jsonb_build_object(
    'id', row.id,
    'external_request_id', row.external_request_id,
    'poll_status', row.poll_status,
    'completed_at', row.completed_at
  );
end;
$$;

revoke all on function public.qe_update_external_request(text, uuid, text, jsonb, text, boolean) from public, anon;
grant execute on function public.qe_update_external_request(text, uuid, text, jsonb, text, boolean) to authenticated;

-- ------------------------------------------------------------------ qe_integration_status
create or replace function public.qe_integration_status(
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := app.tenant_id();
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  submitted bigint;
  pending bigint;
  completed bigint;
  last_ok timestamptz;
  last_err text;
  last_err_at timestamptz;
begin
  if auth.uid() is null or t is null or not app.is_staff() then
    raise exception 'not authorised';
  end if;

  select count(*) into submitted
    from public.qe_external_requests
   where tenant_id = t and data_category = cat;

  select count(*) into pending
    from public.qe_external_requests
   where tenant_id = t and data_category = cat
     and poll_status in ('submitted', 'polling');

  select count(*) into completed
    from public.qe_external_requests
   where tenant_id = t and data_category = cat
     and poll_status in ('completed', 'partial');

  select completed_at into last_ok
    from public.qe_external_requests
   where tenant_id = t and data_category = cat
     and poll_status in ('completed', 'partial')
   order by completed_at desc nulls last
   limit 1;

  select last_error, updated_at into last_err, last_err_at
    from public.qe_external_requests
   where tenant_id = t and data_category = cat
     and last_error is not null
   order by updated_at desc
   limit 1;

  return jsonb_build_object(
    'data_category', cat,
    'quote_requests_submitted', submitted,
    'pending', pending,
    'completed', completed,
    'last_successful_at', last_ok,
    'last_error', last_err,
    'last_error_at', last_err_at
  );
end;
$$;

revoke all on function public.qe_integration_status(text) from public, anon;
grant execute on function public.qe_integration_status(text) to authenticated;

-- QE Ava capabilities (disabled until MCP handlers land)
insert into public.business_capabilities (
  capability_key, business_name, description, family, entity_types, io_class, approval_level,
  handler_kind, handler_name, environments, implementation_status, testing_status, enabled, owned_by_copilot
) values
  ('qe.validate_quote', 'Validate QE quote request', 'Validate motor request before QE submit.', 'quotations', array['account','person'], 'read', 2, 'mcp_job', 'qe.validate_quote', array['sample'], 'in_development', 'untested', false, 'ava'),
  ('qe.generate_quote', 'Generate QE quote', 'Submit authorised quote to QE External API.', 'quotations', array['account','person'], 'write', 4, 'mcp_job', 'qe.generate_quote', array['sample'], 'in_development', 'untested', false, 'ava'),
  ('qe.get_quote_status', 'Get QE quote status', 'Poll QE request progress.', 'quotations', array['account'], 'read', 1, 'mcp_job', 'qe.get_quote_status', array['sample'], 'in_development', 'untested', false, 'ava'),
  ('qe.get_quote_results', 'Get QE quote results', 'Retrieve completed QE insurer quotes.', 'quotations', array['account'], 'read', 1, 'mcp_job', 'qe.get_quote_results', array['sample'], 'in_development', 'untested', false, 'ava'),
  ('qe.compare_quotes', 'Compare QE quotes', 'Summarise insurer responses for a request.', 'quotations', array['account'], 'read', 2, 'mcp_job', 'qe.compare_quotes', array['sample'], 'in_development', 'untested', false, 'ava'),
  ('qe.requote', 'Requote via QE', 'Submit a new QE request from updated customer or asset data.', 'quotations', array['account','person'], 'write', 4, 'mcp_job', 'qe.requote', array['sample'], 'in_development', 'untested', false, 'ava')
on conflict (capability_key, version) do update set
  business_name = excluded.business_name,
  description = excluded.description,
  implementation_status = excluded.implementation_status,
  enabled = excluded.enabled,
  updated_at = now();
