-- Allow Ava Leads worker (service_role / cron) to upsert prospects and record spend
-- without a staff JWT. Staff path still uses ava_leads_guard.

begin;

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
  t uuid;
  host text;
  p public.lead_prospects;
  email_val text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if auth.uid() is not null then
    t := public.ava_leads_guard(p_category, true);
  else
    select e.tenant_id into t
    from public.ava_leads_engine e
    where e.data_category = p_category
    order by e.updated_at desc nulls last
    limit 1;
    if t is null then
      raise exception using message = 'forbidden', detail = 'No Ava Leads engine tenant for worker upsert.';
    end if;
  end if;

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

create or replace function public.ava_leads_record_spend(
  p_category text,
  p_cost_zar numeric default 0,
  p_cost_usd numeric default 0
) returns void
language plpgsql
set search_path = public
as $$
declare
  t uuid;
  day_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM-DD');
  month_key text := to_char((now() at time zone 'Africa/Johannesburg')::date, 'YYYY-MM');
begin
  if auth.uid() is not null then
    t := public.ava_leads_guard(p_category, true);
  else
    select e.tenant_id into t
    from public.ava_leads_engine e
    where e.data_category = p_category
    order by e.updated_at desc nulls last
    limit 1;
    if t is null then
      return;
    end if;
  end if;

  insert into public.automation_budgets as b (tenant_id, data_category, period_type, period_key, spent_zar, spent_usd, operations_count)
  values (t, p_category, 'daily', day_key, coalesce(p_cost_zar, 0), coalesce(p_cost_usd, 0), 1)
  on conflict (tenant_id, data_category, period_type, period_key) do update
    set spent_zar = b.spent_zar + coalesce(p_cost_zar, 0),
        spent_usd = b.spent_usd + coalesce(p_cost_usd, 0),
        operations_count = b.operations_count + 1,
        updated_at = now();

  insert into public.automation_budgets as b (tenant_id, data_category, period_type, period_key, spent_zar, spent_usd, operations_count)
  values (t, p_category, 'monthly', month_key, coalesce(p_cost_zar, 0), coalesce(p_cost_usd, 0), 1)
  on conflict (tenant_id, data_category, period_type, period_key) do update
    set spent_zar = b.spent_zar + coalesce(p_cost_zar, 0),
        spent_usd = b.spent_usd + coalesce(p_cost_usd, 0),
        operations_count = b.operations_count + 1,
        updated_at = now();
end;
$$;

grant execute on function public.ava_leads_upsert_prospect(text, text, text, text, text, text, text, jsonb, jsonb, text, uuid, boolean) to authenticated, service_role;
grant execute on function public.ava_leads_record_spend(text, numeric, numeric) to authenticated, service_role;

commit;
