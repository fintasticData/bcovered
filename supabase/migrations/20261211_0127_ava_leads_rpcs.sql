-- Ava Leads RPCs: engine control, jobs, briefing, scoring helpers.
-- Apply after 20261211_0126_ava_leads_intelligence.sql.

begin;

create or replace function public.ava_leads_guard(p_category text, p_write boolean default false)
returns uuid
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := (select app.tenant_id());
begin
  if t is null then
    raise exception using message = 'forbidden', detail = 'No brokerage tenant on this session.';
  end if;
  if not (select app.is_staff()) then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;
  if p_category is distinct from (select app.active_category()) then
    raise exception using message = 'category_mismatch', detail = 'Active category does not match the request.';
  end if;
  if p_write and not (select app.can_write()) then
    raise exception using message = 'forbidden', detail = 'Write not permitted.';
  end if;
  if p_category = 'live' and not ((select app.tenant_operational()) or (select app.is_platform_staff())) then
    raise exception using message = 'forbidden', detail = 'Live category is not open for this brokerage.';
  end if;
  return t;
end;
$$;

create or replace function public.ava_leads_ensure_engine(p_category text)
returns public.ava_leads_engine
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  e public.ava_leads_engine;
begin
  insert into public.ava_leads_engine (tenant_id, data_category)
  values (t, p_category)
  on conflict (tenant_id, data_category) do nothing;
  select * into e from public.ava_leads_engine where tenant_id = t and data_category = p_category;
  return e;
end;
$$;

create or replace function public.ava_leads_seed_strategies(p_category text)
returns void
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
begin
  insert into public.research_strategies (
    tenant_id, data_category, strategy_key, display_name, description,
    target_industries, target_regions, proposition_products, operating_mode, enabled, status
  ) values
    (t, p_category, 'fleet_hunter', 'Fleet Hunter',
     'Courier, logistics, distribution and field-service companies for commercial motor and Cartrack.',
     array['logistics','transport','courier','distribution','field_services'],
     array['Gauteng','Western Cape','KwaZulu-Natal'],
     array['commercial_motor','cartrack','goods_in_transit'],
     'research_profile', false, 'stopped'),
    (t, p_category, 'growth_hunter', 'Growth Hunter',
     'Businesses expanding operations, assets and locations.',
     array['retail','manufacturing','hospitality'],
     array['Gauteng','Western Cape','KwaZulu-Natal'],
     array['commercial_property','business_interruption','liability'],
     'research_profile', false, 'stopped'),
    (t, p_category, 'contract_hunter', 'Contract Hunter',
     'Businesses awarded relevant new commercial contracts.',
     array['construction','security','cleaning','field_services'],
     array['Gauteng','Western Cape','KwaZulu-Natal'],
     array['commercial_motor','liability','equipment'],
     'research_profile', false, 'stopped'),
    (t, p_category, 'franchise_hunter', 'Franchise Hunter',
     'Franchisors and expanding franchise networks.',
     array['retail','franchises','hospitality'],
     array['Gauteng','Western Cape','KwaZulu-Natal','Eastern Cape'],
     array['centralised_insurance','commercial_motor','property'],
     'research_profile', false, 'stopped'),
    (t, p_category, 'existing_customer_hunter', 'Existing Customer Hunter',
     'Existing customers with referral and additional coverage opportunities.',
     array['existing_book'],
     array['National'],
     array['cross_sell','referrals'],
     'research_profile', false, 'stopped')
  on conflict (tenant_id, data_category, strategy_key) do nothing;

  insert into public.automation_rules (tenant_id, data_category, rule_key, display_name, trigger_type, cron_expr, strategy_key, enabled)
  values
    (t, p_category, 'daily_market_research', 'Market and industry research', 'cron', '0 3 * * *', null, true),
    (t, p_category, 'daily_opportunity_id', 'Identify emerging opportunities', 'cron', '0 4 * * *', null, true),
    (t, p_category, 'daily_discover', 'Discover matching businesses', 'cron', '0 5 * * *', 'fleet_hunter', true),
    (t, p_category, 'daily_enrich', 'Enrich new prospect profiles', 'cron', '30 5 * * *', 'fleet_hunter', true),
    (t, p_category, 'daily_score_propose', 'Score and prepare propositions', 'cron', '30 6 * * *', 'fleet_hunter', true),
    (t, p_category, 'daily_allocate', 'Allocate broker review tasks', 'cron', '0 7 * * *', 'fleet_hunter', true),
    (t, p_category, 'daily_briefing', 'Ava morning intelligence briefing', 'cron', '30 7 * * *', null, true),
    (t, p_category, 'midday_signals', 'Monitor important business signals', 'cron', '0 12 * * *', null, true),
    (t, p_category, 'afternoon_pipeline', 'Review pipeline and follow-ups', 'cron', '0 16 * * *', null, true)
  on conflict (tenant_id, data_category, rule_key) do nothing;
end;
$$;

create or replace function public.ava_leads_get_status(p_category text)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
  e public.ava_leads_engine;
  day_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM-DD');
  month_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM');
  b_day public.automation_budgets;
  b_month public.automation_budgets;
begin
  select * into e from public.ava_leads_engine where tenant_id = t and data_category = p_category;
  if e.id is null then
    return jsonb_build_object(
      'engine', null,
      'strategies', '[]'::jsonb,
      'recent_jobs', '[]'::jsonb,
      'budgets', jsonb_build_object('daily', null, 'monthly', null),
      'master_enabled', false
    );
  end if;
  select * into b_day from public.automation_budgets
    where tenant_id = t and data_category = p_category and period_type = 'daily' and period_key = day_key;
  select * into b_month from public.automation_budgets
    where tenant_id = t and data_category = p_category and period_type = 'monthly' and period_key = month_key;
  return jsonb_build_object(
    'master_enabled', e.master_enabled,
    'engine', to_jsonb(e),
    'strategies', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.display_name)
      from public.research_strategies s
      where s.tenant_id = t and s.data_category = p_category
    ), '[]'::jsonb),
    'rules', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.rule_key)
      from public.automation_rules r
      where r.tenant_id = t and r.data_category = p_category
    ), '[]'::jsonb),
    'recent_jobs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', j.id, 'job_type', j.job_type, 'status', j.status, 'strategy_key', j.strategy_key,
        'trigger_source', j.trigger_source, 'cost_zar', j.cost_zar, 'created_at', j.created_at,
        'completed_at', j.completed_at, 'progress', j.progress
      ) order by j.created_at desc)
      from (
        select * from public.automation_jobs
        where tenant_id = t and data_category = p_category
        order by created_at desc limit 25
      ) j
    ), '[]'::jsonb),
    'budgets', jsonb_build_object(
      'daily', case when b_day.id is null then null else to_jsonb(b_day) end,
      'monthly', case when b_month.id is null then null else to_jsonb(b_month) end,
      'daily_ceiling_zar', e.daily_budget_zar,
      'monthly_ceiling_zar', e.monthly_budget_zar
    ),
    'sources', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'source_key', s.source_key, 'display_name', s.display_name,
        'category', s.category, 'enabled', s.enabled, 'last_success_at', s.last_success_at,
        'reliability_rating', s.reliability_rating, 'base_url', s.base_url
      ) order by s.display_name)
      from public.research_sources s
      where s.enabled
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.ava_leads_configure(
  p_category text,
  p_patch jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  e public.ava_leads_engine;
begin
  e := public.ava_leads_ensure_engine(p_category);
  perform public.ava_leads_seed_strategies(p_category);

  update public.ava_leads_engine set
    master_enabled = coalesce((p_patch ->> 'master_enabled')::boolean, master_enabled),
    operating_mode = coalesce(p_patch ->> 'operating_mode', operating_mode),
    target_industries = coalesce(
      (select array_agg(x) from jsonb_array_elements_text(p_patch -> 'target_industries') x),
      target_industries
    ),
    target_regions = coalesce(
      (select array_agg(x) from jsonb_array_elements_text(p_patch -> 'target_regions') x),
      target_regions
    ),
    daily_prospect_limit = coalesce((p_patch ->> 'daily_prospect_limit')::int, daily_prospect_limit),
    daily_budget_zar = coalesce((p_patch ->> 'daily_budget_zar')::numeric, daily_budget_zar),
    monthly_budget_zar = coalesce((p_patch ->> 'monthly_budget_zar')::numeric, monthly_budget_zar),
    morning_briefing_time = coalesce(p_patch ->> 'morning_briefing_time', morning_briefing_time),
    contact_compliance_required = coalesce((p_patch ->> 'contact_compliance_required')::boolean, contact_compliance_required),
    config = config || coalesce(p_patch -> 'config', '{}'::jsonb),
    updated_by = auth.uid(),
    updated_at = now()
  where id = e.id
  returning * into e;

  insert into public.automation_audit_log (tenant_id, data_category, action, entity_table, entity_id, actor_id, detail)
  values (t, p_category, 'configure', 'ava_leads_engine', e.id, auth.uid(), p_patch);

  return public.ava_leads_get_status(p_category);
end;
$$;

create or replace function public.ava_leads_set_strategy(
  p_category text,
  p_strategy_key text,
  p_enabled boolean default null,
  p_status text default null,
  p_operating_mode text default null
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  s public.research_strategies;
begin
  perform public.ava_leads_ensure_engine(p_category);
  perform public.ava_leads_seed_strategies(p_category);

  update public.research_strategies set
    enabled = coalesce(p_enabled, enabled),
    status = coalesce(p_status, status),
    operating_mode = coalesce(p_operating_mode, operating_mode),
    updated_at = now()
  where tenant_id = t and data_category = p_category and strategy_key = p_strategy_key
  returning * into s;

  if s.id is null then
    raise exception using message = 'not_found', detail = 'Strategy not found.';
  end if;

  insert into public.automation_audit_log (tenant_id, data_category, action, entity_table, entity_id, actor_id, detail)
  values (t, p_category, 'strategy_update', 'research_strategies', s.id, auth.uid(),
    jsonb_build_object('strategy_key', p_strategy_key, 'enabled', s.enabled, 'status', s.status));

  return to_jsonb(s);
end;
$$;

create or replace function public.ava_leads_budget_ok(p_category text, p_cost_zar numeric default 0)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  t uuid := (select app.tenant_id());
  e public.ava_leads_engine;
  day_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM-DD');
  month_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM');
  day_spent numeric := 0;
  month_spent numeric := 0;
begin
  select * into e from public.ava_leads_engine where tenant_id = t and data_category = p_category;
  if e.id is null or not e.master_enabled then
    return false;
  end if;
  select coalesce(spent_zar, 0) into day_spent from public.automation_budgets
    where tenant_id = t and data_category = p_category and period_type = 'daily' and period_key = day_key;
  select coalesce(spent_zar, 0) into month_spent from public.automation_budgets
    where tenant_id = t and data_category = p_category and period_type = 'monthly' and period_key = month_key;
  return (day_spent + coalesce(p_cost_zar, 0) <= e.daily_budget_zar)
     and (month_spent + coalesce(p_cost_zar, 0) <= e.monthly_budget_zar);
end;
$$;

create or replace function public.ava_leads_record_spend(
  p_category text,
  p_cost_zar numeric,
  p_cost_usd numeric default 0
) returns void
language plpgsql
set search_path = public
as $$
declare
  t uuid := (select app.tenant_id());
  day_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM-DD');
  month_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM');
begin
  insert into public.automation_budgets (tenant_id, data_category, period_type, period_key, spent_zar, spent_usd, operations_count)
  values (t, p_category, 'daily', day_key, coalesce(p_cost_zar, 0), coalesce(p_cost_usd, 0), 1)
  on conflict (tenant_id, data_category, period_type, period_key) do update set
    spent_zar = automation_budgets.spent_zar + excluded.spent_zar,
    spent_usd = automation_budgets.spent_usd + excluded.spent_usd,
    operations_count = automation_budgets.operations_count + 1,
    updated_at = now();

  insert into public.automation_budgets (tenant_id, data_category, period_type, period_key, spent_zar, spent_usd, operations_count)
  values (t, p_category, 'monthly', month_key, coalesce(p_cost_zar, 0), coalesce(p_cost_usd, 0), 1)
  on conflict (tenant_id, data_category, period_type, period_key) do update set
    spent_zar = automation_budgets.spent_zar + excluded.spent_zar,
    spent_usd = automation_budgets.spent_usd + excluded.spent_usd,
    operations_count = automation_budgets.operations_count + 1,
    updated_at = now();
end;
$$;

create or replace function public.ava_leads_create_job(
  p_category text,
  p_job_type text,
  p_strategy_key text default null,
  p_trigger_source text default 'on_demand',
  p_inputs jsonb default '{}'::jsonb,
  p_idempotency_key text default null
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  e public.ava_leads_engine;
  j public.automation_jobs;
  key text := coalesce(nullif(trim(p_idempotency_key), ''), p_job_type || ':' || coalesce(p_strategy_key, 'all') || ':' || gen_random_uuid()::text);
begin
  e := public.ava_leads_ensure_engine(p_category);
  if not e.master_enabled and p_trigger_source = 'schedule' then
    raise exception using message = 'forbidden', detail = 'Ava Leads engine is switched off.';
  end if;
  if not public.ava_leads_budget_ok(p_category, 0) and p_trigger_source = 'schedule' then
    raise exception using message = 'forbidden', detail = 'Daily or monthly research budget exhausted.';
  end if;

  insert into public.automation_jobs (
    tenant_id, data_category, job_type, strategy_key, status, trigger_source,
    idempotency_key, inputs, progress, initiated_by
  ) values (
    t, p_category, p_job_type, p_strategy_key, 'queued', p_trigger_source,
    key, coalesce(p_inputs, '{}'::jsonb),
    jsonb_build_object('phase', 'queued', 'step', 'Queued'),
    auth.uid()
  )
  on conflict (tenant_id, idempotency_key) do nothing
  returning * into j;

  if j.id is null then
    select * into j from public.automation_jobs where tenant_id = t and idempotency_key = key;
    return to_jsonb(j);
  end if;

  insert into public.automation_job_steps (tenant_id, job_id, seq, step_key, name, status) values
    (t, j.id, 1, 'prepare', 'Prepare', 'pending'),
    (t, j.id, 2, 'execute', 'Execute', 'pending'),
    (t, j.id, 3, 'finalise', 'Finalise', 'pending');

  insert into public.automation_audit_log (tenant_id, data_category, action, entity_table, entity_id, actor_id, detail)
  values (t, p_category, 'job_created', 'automation_jobs', j.id, auth.uid(),
    jsonb_build_object('job_type', p_job_type, 'trigger_source', p_trigger_source));

  return to_jsonb(j);
end;
$$;

create or replace function public.ava_leads_claim_job(
  p_category text,
  p_job_id uuid,
  p_worker text,
  p_lease_seconds int default 120
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid;
  j public.automation_jobs;
begin
  -- Cron may use service role; staff path still works when JWT present.
  if auth.uid() is not null then
    t := public.ava_leads_guard(p_category, true);
  else
    select tenant_id into t from public.automation_jobs where id = p_job_id;
  end if;

  update public.automation_jobs set
    locked_by = p_worker,
    locked_at = now(),
    attempt = attempt + 1,
    status = case when status in ('queued','paused') then 'running' else status end,
    started_at = coalesce(started_at, now()),
    updated_at = now()
  where id = p_job_id
    and data_category = p_category
    and status in ('queued','running','paused')
    and cancel_requested = false
    and (locked_by is null or locked_by = p_worker or locked_at < now() - make_interval(secs => greatest(30, p_lease_seconds)))
  returning * into j;

  if j.id is null then
    return jsonb_build_object('claimed', false);
  end if;
  return jsonb_build_object('claimed', true, 'job', to_jsonb(j));
end;
$$;

create or replace function public.ava_leads_update_job(
  p_category text,
  p_job_id uuid,
  p_worker text,
  p_status text default null,
  p_outputs jsonb default null,
  p_progress jsonb default null,
  p_cost_zar numeric default 0,
  p_cost_usd numeric default 0,
  p_error jsonb default null,
  p_step_key text default null,
  p_step_status text default null
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  j public.automation_jobs;
begin
  update public.automation_jobs set
    outputs = case when p_outputs is null then outputs else outputs || p_outputs end,
    progress = coalesce(p_progress, progress),
    status = coalesce(p_status, status),
    cost_zar = cost_zar + coalesce(p_cost_zar, 0),
    cost_usd = cost_usd + coalesce(p_cost_usd, 0),
    error = coalesce(p_error, error),
    completed_at = case when p_status in ('completed','failed','cancelled') then now() else completed_at end,
    locked_by = case when p_status in ('completed','failed','cancelled') then null else locked_by end,
    updated_at = now()
  where id = p_job_id and data_category = p_category
    and (locked_by is null or locked_by = p_worker)
  returning * into j;

  if j.id is null then
    raise exception using message = 'not_found', detail = 'Job not claimed by this worker.';
  end if;

  if coalesce(p_cost_zar, 0) > 0 or coalesce(p_cost_usd, 0) > 0 then
    perform public.ava_leads_record_spend(p_category, coalesce(p_cost_zar, 0), coalesce(p_cost_usd, 0));
  end if;

  if p_step_key is not null and p_step_status is not null then
    update public.automation_job_steps set
      status = p_step_status,
      started_at = case when p_step_status = 'running' then coalesce(started_at, now()) else started_at end,
      completed_at = case when p_step_status in ('completed','failed','skipped','cancelled') then now() else completed_at end
    where job_id = p_job_id and step_key = p_step_key;
  end if;

  return to_jsonb(j);
end;
$$;

create or replace function public.ava_leads_cancel_job(p_category text, p_job_id uuid)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  j public.automation_jobs;
begin
  update public.automation_jobs set
    cancel_requested = true,
    status = case when status in ('queued','paused') then 'cancelled' else status end,
    updated_at = now(),
    completed_at = case when status in ('queued','paused') then now() else completed_at end
  where id = p_job_id and tenant_id = t and data_category = p_category
  returning * into j;
  if j.id is null then
    raise exception using message = 'not_found', detail = 'Job not found.';
  end if;
  return to_jsonb(j);
end;
$$;

create or replace function public.ava_leads_pause_job(p_category text, p_job_id uuid)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  j public.automation_jobs;
begin
  update public.automation_jobs set status = 'paused', locked_by = null, updated_at = now()
  where id = p_job_id and tenant_id = t and data_category = p_category and status in ('queued','running')
  returning * into j;
  if j.id is null then
    raise exception using message = 'not_found', detail = 'Job not pauseable.';
  end if;
  return to_jsonb(j);
end;
$$;

create or replace function public.ava_leads_score_components(p_components jsonb)
returns numeric
language sql
immutable
as $$
  select round((
    coalesce((p_components ->> 'product_fit')::numeric, 0) * 0.25 +
    coalesce((p_components ->> 'commercial_potential')::numeric, 0) * 0.20 +
    coalesce((p_components ->> 'signal_strength')::numeric, 0) * 0.20 +
    coalesce((p_components ->> 'timing')::numeric, 0) * 0.15 +
    coalesce((p_components ->> 'evidence_quality')::numeric, 0) * 0.10 +
    coalesce((p_components ->> 'profile_completeness')::numeric, 0) * 0.10
  )::numeric, 1);
$$;

create or replace function public.ava_leads_score_prospect(
  p_category text,
  p_prospect_id uuid,
  p_components jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  total numeric;
  band text;
  row_id uuid;
begin
  total := public.ava_leads_score_components(p_components);
  band := case
    when total >= 80 then 'queue_review'
    when total >= 60 then 'enrich'
    when total >= 40 then 'monitor'
    else 'archive'
  end;

  insert into public.prospect_scores (tenant_id, data_category, prospect_id, total_score, components, band)
  values (t, p_category, p_prospect_id, total, p_components, band)
  returning id into row_id;

  update public.lead_prospects set
    opportunity_score = total,
    intelligence_stage = case when band = 'queue_review' then 'score' else intelligence_stage end,
    updated_at = now()
  where id = p_prospect_id and tenant_id = t;

  return jsonb_build_object('id', row_id, 'total_score', total, 'band', band, 'components', p_components);
end;
$$;

create or replace function public.ava_leads_upsert_prospect(
  p_category text,
  p_business_name text,
  p_area text,
  p_email text default null,
  p_website text default null,
  p_industry text default null,
  p_business_function text default null,
  p_profile jsonb default '{}'::jsonb,
  p_evidence jsonb default '[]'::jsonb,
  p_strategy_key text default null,
  p_signal_id uuid default null,
  p_is_sample boolean default true
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  host text;
  p public.lead_prospects;
  email_val text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  host := lower(regexp_replace(coalesce(p_website, ''), '^(https?://)?(www\.)?([^/:?#]*).*$', '\3'));
  if host = '' then host := null; end if;

  if email_val is not null then
    select * into p from public.lead_prospects
    where tenant_id = t and data_category = p_category and email_normalised = email_val
    limit 1;
  end if;

  if p.id is null and host is not null then
    select * into p from public.lead_prospects
    where tenant_id = t and data_category = p_category and website_host = host
    limit 1;
  end if;

  if p.id is null then
    insert into public.lead_prospects (
      tenant_id, data_category, business_name, email, website, area, industry, business_function,
      research, evidence, status, is_sample, profile, source_strategy_key, source_signal_id,
      profile_completeness, intelligence_stage
    ) values (
      t, p_category, trim(p_business_name), email_val, p_website, coalesce(nullif(trim(p_area), ''), 'South Africa'),
      p_industry, p_business_function, '{}'::jsonb, coalesce(p_evidence, '[]'::jsonb), 'active',
      coalesce(p_is_sample, p_category = 'sample'), coalesce(p_profile, '{}'::jsonb), p_strategy_key, p_signal_id,
      25, 'discovered'
    ) returning * into p;
  else
    update public.lead_prospects set
      business_name = coalesce(nullif(trim(p_business_name), ''), business_name),
      email = coalesce(email_val, email),
      website = coalesce(p_website, website),
      industry = coalesce(p_industry, industry),
      business_function = coalesce(p_business_function, business_function),
      evidence = case
        when p_evidence is null or p_evidence = '[]'::jsonb then evidence
        else evidence || p_evidence
      end,
      profile = profile || coalesce(p_profile, '{}'::jsonb),
      source_strategy_key = coalesce(p_strategy_key, source_strategy_key),
      source_signal_id = coalesce(p_signal_id, source_signal_id),
      updated_at = now()
    where id = p.id
    returning * into p;
  end if;

  return to_jsonb(p);
end;
$$;

create or replace function public.ava_leads_get_morning_briefing(p_category text)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
  since timestamptz := (now() at time zone 'Africa/Johannesburg')::date::timestamptz;
begin
  return jsonb_build_object(
    'generated_at', now(),
    'timezone', 'Africa/Johannesburg',
    'new_signals', (select count(*) from public.market_signals where tenant_id = t and data_category = p_category and detected_at >= since),
    'new_prospects', (select count(*) from public.lead_prospects where tenant_id = t and data_category = p_category and created_at >= since),
    'qualified', (select count(*) from public.prospect_scores where tenant_id = t and data_category = p_category and scored_at >= since and band = 'queue_review'),
    'profiles_enriched', (select count(*) from public.prospect_observations where tenant_id = t and data_category = p_category and observed_at >= since),
    'propositions_prepared', (select count(*) from public.prospect_propositions where tenant_id = t and data_category = p_category and created_at >= since),
    'focus', coalesce((
      select jsonb_agg(jsonb_build_object('industry', industry, 'count', c) order by c desc)
      from (
        select coalesce(industry, 'Unknown') as industry, count(*)::int as c
        from public.lead_prospects
        where tenant_id = t and data_category = p_category and created_at >= since
        group by 1
        order by 2 desc
        limit 5
      ) x
    ), '[]'::jsonb),
    'priority_prospects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'business_name', p.business_name, 'industry', p.industry,
        'opportunity_score', p.opportunity_score, 'profile_completeness', p.profile_completeness,
        'intelligence_stage', p.intelligence_stage, 'open_path', '/broker/lead-intelligence?prospect=' || p.id
      ) order by p.opportunity_score desc nulls last)
      from (
        select * from public.lead_prospects
        where tenant_id = t and data_category = p_category and coalesce(opportunity_score, 0) >= 60
        order by opportunity_score desc nulls last
        limit 10
      ) p
    ), '[]'::jsonb),
    'links', jsonb_build_object(
      'control_centre', '/broker/lead-intelligence',
      'leads', '/broker/leads',
      'routes', '/broker/routes?group=leads'
    )
  );
end;
$$;

create or replace function public.ava_leads_get_costs(p_category text)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
begin
  return jsonb_build_object(
    'daily', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.period_key desc)
      from (select * from public.automation_budgets where tenant_id = t and data_category = p_category and period_type = 'daily' order by period_key desc limit 14) b
    ), '[]'::jsonb),
    'monthly', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.period_key desc)
      from (select * from public.automation_budgets where tenant_id = t and data_category = p_category and period_type = 'monthly' order by period_key desc limit 6) b
    ), '[]'::jsonb),
    'by_strategy', coalesce((
      select jsonb_agg(jsonb_build_object('strategy_key', strategy_key, 'cost_zar', cost_zar, 'jobs', jobs))
      from (
        select coalesce(strategy_key, 'none') as strategy_key, sum(cost_zar) as cost_zar, count(*)::int as jobs
        from public.automation_jobs
        where tenant_id = t and data_category = p_category and created_at > now() - interval '30 days'
        group by 1
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.ava_leads_list_prospects(
  p_category text,
  p_strategy_key text default null,
  p_min_score numeric default null,
  p_limit int default 50
) returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'business_name', p.business_name,
      'email', p.email,
      'website', p.website,
      'area', p.area,
      'industry', p.industry,
      'opportunity_score', p.opportunity_score,
      'profile_completeness', p.profile_completeness,
      'intelligence_stage', p.intelligence_stage,
      'contact_eligible', p.contact_eligible,
      'source_strategy_key', p.source_strategy_key,
      'verification_summary', p.verification_summary,
      'profile', p.profile,
      'open_path', '/broker/lead-intelligence?prospect=' || p.id
    ) order by p.opportunity_score desc nulls last, p.created_at desc)
    from (
      select * from public.lead_prospects
      where tenant_id = t and data_category = p_category
        and (p_strategy_key is null or source_strategy_key = p_strategy_key)
        and (p_min_score is null or coalesce(opportunity_score, 0) >= p_min_score)
      order by opportunity_score desc nulls last, created_at desc
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) p
  ), '[]'::jsonb);
end;
$$;

create or replace function public.ava_leads_contact_eligible(
  p_category text,
  p_prospect_id uuid
) returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
  p public.lead_prospects;
  suppressed boolean := false;
  perm public.contact_permissions;
begin
  select * into p from public.lead_prospects where id = p_prospect_id and tenant_id = t and data_category = p_category;
  if p.id is null then
    raise exception using message = 'not_found', detail = 'Prospect not found.';
  end if;
  if p.status = 'do_not_contact' then
    return jsonb_build_object('eligible', false, 'reason', 'do_not_contact');
  end if;
  select exists(
    select 1 from public.contact_suppressions s
    where s.tenant_id = t and s.data_category = p_category
      and (s.prospect_id = p.id or (p.email_normalised is not null and s.email_normalised = p.email_normalised))
  ) into suppressed;
  if suppressed then
    return jsonb_build_object('eligible', false, 'reason', 'suppressed');
  end if;
  select * into perm from public.contact_permissions
  where tenant_id = t and data_category = p_category and prospect_id = p.id
  order by created_at desc limit 1;
  if perm.id is null or perm.lawful_basis = 'none' then
    return jsonb_build_object('eligible', false, 'reason', 'no_lawful_basis', 'contact_eligible_flag', p.contact_eligible);
  end if;
  return jsonb_build_object('eligible', true, 'lawful_basis', perm.lawful_basis, 'channel', perm.channel);
end;
$$;

create or replace function public.ava_leads_get_analytics(p_category text, p_days int default 30)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
begin
  return jsonb_build_object(
    'daily', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.day desc)
      from (
        select * from public.ava_leads_analytics_daily
        where tenant_id = t and data_category = p_category
          and day >= ((now() at time zone 'Africa/Johannesburg')::date - greatest(1, least(coalesce(p_days, 30), 90)))
        order by day desc
      ) a
    ), '[]'::jsonb),
    'totals', (
      select jsonb_build_object(
        'prospects_discovered', coalesce(sum(prospects_discovered), 0),
        'prospects_qualified', coalesce(sum(prospects_qualified), 0),
        'propositions_prepared', coalesce(sum(propositions_prepared), 0),
        'broker_accepted', coalesce(sum(broker_accepted), 0),
        'converted', coalesce(sum(converted), 0),
        'cost_zar', coalesce(sum(cost_zar), 0)
      )
      from public.ava_leads_analytics_daily
      where tenant_id = t and data_category = p_category
        and day >= ((now() at time zone 'Africa/Johannesburg')::date - greatest(1, least(coalesce(p_days, 30), 90)))
    )
  );
end;
$$;

revoke all on function public.ava_leads_guard(text, boolean) from public, anon;
revoke all on function public.ava_leads_ensure_engine(text) from public, anon;
revoke all on function public.ava_leads_seed_strategies(text) from public, anon;
revoke all on function public.ava_leads_get_status(text) from public, anon;
revoke all on function public.ava_leads_configure(text, jsonb) from public, anon;
revoke all on function public.ava_leads_set_strategy(text, text, boolean, text, text) from public, anon;
revoke all on function public.ava_leads_create_job(text, text, text, text, jsonb, text) from public, anon;
revoke all on function public.ava_leads_claim_job(text, uuid, text, int) from public, anon;
revoke all on function public.ava_leads_update_job(text, uuid, text, text, jsonb, jsonb, numeric, numeric, jsonb, text, text) from public, anon;
revoke all on function public.ava_leads_cancel_job(text, uuid) from public, anon;
revoke all on function public.ava_leads_pause_job(text, uuid) from public, anon;
revoke all on function public.ava_leads_score_prospect(text, uuid, jsonb) from public, anon;
revoke all on function public.ava_leads_upsert_prospect(text, text, text, text, text, text, text, jsonb, jsonb, text, uuid, boolean) from public, anon;
revoke all on function public.ava_leads_get_morning_briefing(text) from public, anon;
revoke all on function public.ava_leads_get_costs(text) from public, anon;
revoke all on function public.ava_leads_list_prospects(text, text, numeric, int) from public, anon;
revoke all on function public.ava_leads_contact_eligible(text, uuid) from public, anon;
revoke all on function public.ava_leads_get_analytics(text, int) from public, anon;

grant execute on function public.ava_leads_get_status(text) to authenticated;
grant execute on function public.ava_leads_configure(text, jsonb) to authenticated;
grant execute on function public.ava_leads_set_strategy(text, text, boolean, text, text) to authenticated;
grant execute on function public.ava_leads_create_job(text, text, text, text, jsonb, text) to authenticated;
grant execute on function public.ava_leads_cancel_job(text, uuid) to authenticated;
grant execute on function public.ava_leads_pause_job(text, uuid) to authenticated;
grant execute on function public.ava_leads_score_prospect(text, uuid, jsonb) to authenticated;
grant execute on function public.ava_leads_upsert_prospect(text, text, text, text, text, text, text, jsonb, jsonb, text, uuid, boolean) to authenticated;
grant execute on function public.ava_leads_get_morning_briefing(text) to authenticated;
grant execute on function public.ava_leads_get_costs(text) to authenticated;
grant execute on function public.ava_leads_list_prospects(text, text, numeric, int) to authenticated;
grant execute on function public.ava_leads_contact_eligible(text, uuid) to authenticated;
grant execute on function public.ava_leads_get_analytics(text, int) to authenticated;
grant execute on function public.ava_leads_claim_job(text, uuid, text, int) to authenticated, service_role;
grant execute on function public.ava_leads_update_job(text, uuid, text, text, jsonb, jsonb, numeric, numeric, jsonb, text, text) to authenticated, service_role;
grant execute on function public.ava_leads_ensure_engine(text) to authenticated;
grant execute on function public.ava_leads_seed_strategies(text) to authenticated;

commit;
