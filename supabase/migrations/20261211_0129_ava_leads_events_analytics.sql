-- Phase G/H/I helpers: event automation rules + suppress outreach helper + analytics upsert.
-- Apply after 20261211_0128_ava_leads_capabilities.sql.

begin;

create or replace function public.ava_leads_record_event(
  p_category text,
  p_event_key text,
  p_payload jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  j jsonb;
  prospect_id uuid := nullif(p_payload ->> 'prospect_id', '')::uuid;
begin
  insert into public.automation_audit_log (tenant_id, data_category, action, actor_id, detail)
  values (t, p_category, 'event:' || p_event_key, auth.uid(), coalesce(p_payload, '{}'::jsonb));

  if p_event_key in ('prospect_opt_out', 'prospect_replied') and prospect_id is not null then
    update public.lead_prospects set
      status = case when p_event_key = 'prospect_opt_out' then 'do_not_contact' else status end,
      contact_eligible = false,
      updated_at = now()
    where id = prospect_id and tenant_id = t;

    if p_event_key = 'prospect_opt_out' then
      insert into public.contact_suppressions (tenant_id, data_category, prospect_id, reason)
      values (t, p_category, prospect_id, 'opt_out');
    end if;

    return jsonb_build_object('ok', true, 'event', p_event_key, 'prospect_id', prospect_id, 'outreach', 'stopped');
  end if;

  if p_event_key in ('company_expansion', 'contract_award') and prospect_id is not null then
    j := public.ava_leads_create_job(
      p_category,
      'enrich_profiles',
      coalesce(p_payload ->> 'strategy_key', 'fleet_hunter'),
      'event',
      p_payload,
      'event:' || p_event_key || ':' || prospect_id::text || ':' || to_char(now(), 'YYYYMMDDHH24')
    );
    return jsonb_build_object('ok', true, 'event', p_event_key, 'job', j);
  end if;

  if p_event_key = 'broker_rejects_lead' then
    insert into public.automation_audit_log (tenant_id, data_category, action, actor_id, detail)
    values (t, p_category, 'learning:broker_reject', auth.uid(), coalesce(p_payload, '{}'::jsonb));
    return jsonb_build_object('ok', true, 'event', p_event_key, 'recorded', true);
  end if;

  if p_event_key = 'research_source_failed' then
    update public.research_sources set
      last_error = coalesce(p_payload ->> 'error', 'source_failed'),
      updated_at = now()
    where source_key = p_payload ->> 'source_key';
    return jsonb_build_object('ok', true, 'event', p_event_key);
  end if;

  return jsonb_build_object('ok', true, 'event', p_event_key, 'handled', 'audit_only');
end;
$$;

create or replace function public.ava_leads_upsert_daily_analytics(
  p_category text,
  p_strategy_key text,
  p_prospects_discovered int default 0,
  p_prospects_qualified int default 0,
  p_propositions_prepared int default 0,
  p_broker_accepted int default 0,
  p_converted int default 0,
  p_cost_zar numeric default 0
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  d date := (now() at time zone 'Africa/Johannesburg')::date;
  row_id uuid;
begin
  insert into public.ava_leads_analytics_daily as a (
    tenant_id, data_category, day, strategy_key,
    prospects_discovered, prospects_qualified, propositions_prepared,
    broker_accepted, converted, cost_zar
  ) values (
    t, p_category, d, p_strategy_key,
    coalesce(p_prospects_discovered, 0), coalesce(p_prospects_qualified, 0),
    coalesce(p_propositions_prepared, 0), coalesce(p_broker_accepted, 0),
    coalesce(p_converted, 0), coalesce(p_cost_zar, 0)
  )
  on conflict (tenant_id, data_category, day, strategy_key) do update set
    prospects_discovered = a.prospects_discovered + excluded.prospects_discovered,
    prospects_qualified = a.prospects_qualified + excluded.prospects_qualified,
    propositions_prepared = a.propositions_prepared + excluded.propositions_prepared,
    broker_accepted = a.broker_accepted + excluded.broker_accepted,
    converted = a.converted + excluded.converted,
    cost_zar = a.cost_zar + excluded.cost_zar
  returning id into row_id;

  return jsonb_build_object('id', row_id, 'day', d, 'strategy_key', p_strategy_key);
end;
$$;

revoke all on function public.ava_leads_record_event(text, text, jsonb) from public, anon;
revoke all on function public.ava_leads_upsert_daily_analytics(text, text, int, int, int, int, int, numeric) from public, anon;
grant execute on function public.ava_leads_record_event(text, text, jsonb) to authenticated, service_role;
grant execute on function public.ava_leads_upsert_daily_analytics(text, text, int, int, int, int, int, numeric) to authenticated, service_role;

commit;
