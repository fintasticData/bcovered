-- Ava Leads UX bridge: briefing SAST window, prospect list dates,
-- signal dedupe key, list_intelligence in-repo, convert_to_lead CRM bridge.

begin;

-- ------------------------------------------------------------------ signal uniqueness (dedupe first)
delete from public.market_opportunities a
using public.market_opportunities b
where a.tenant_id = b.tenant_id
  and a.data_category = b.data_category
  and a.strategy_key is not distinct from b.strategy_key
  and a.title = b.title
  and a.created_at < b.created_at;

update public.market_signals s
set signal_key = 'fleet_trend:logistics:gauteng:' || coalesce(
  (select o.strategy_key from public.market_opportunities o where o.signal_id = s.id limit 1),
  'fleet_hunter'
)
where s.signal_key is null
  and s.signal_type = 'fleet_trend'
  and s.title = 'Fleet and last-mile delivery activity (monitored)';

-- Point opportunities at the newest signal per key before deleting duplicates.
update public.market_opportunities o
set signal_id = keep.id
from public.market_signals drop_sig
join lateral (
  select s2.id
  from public.market_signals s2
  where s2.tenant_id = drop_sig.tenant_id
    and s2.data_category = drop_sig.data_category
    and s2.signal_key = drop_sig.signal_key
  order by s2.detected_at desc
  limit 1
) keep on true
where o.signal_id = drop_sig.id
  and drop_sig.signal_key is not null
  and drop_sig.id is distinct from keep.id;

delete from public.market_signals a
using public.market_signals b
where a.signal_key is not null
  and a.signal_key = b.signal_key
  and a.tenant_id = b.tenant_id
  and a.data_category = b.data_category
  and a.detected_at < b.detected_at;

create unique index if not exists market_signals_tenant_cat_key_uidx
  on public.market_signals (tenant_id, data_category, signal_key)
  where signal_key is not null;

create unique index if not exists market_opportunities_tenant_cat_strategy_title_uidx
  on public.market_opportunities (tenant_id, data_category, strategy_key, title);

-- ------------------------------------------------------------------ briefing (SAST midnight)
create or replace function public.ava_leads_get_morning_briefing(p_category text)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
  since timestamptz :=
    (((now() at time zone 'Africa/Johannesburg')::date)::timestamp)
    at time zone 'Africa/Johannesburg';
begin
  return jsonb_build_object(
    'generated_at', now(),
    'timezone', 'Africa/Johannesburg',
    'window_start', since,
    'new_signals', (select count(*) from public.market_signals where tenant_id = t and data_category = p_category and detected_at >= since),
    'new_prospects', (select count(*) from public.lead_prospects where tenant_id = t and data_category = p_category and created_at >= since),
    'touched_prospects', (select count(*) from public.lead_prospects where tenant_id = t and data_category = p_category and updated_at >= since),
    'qualified', (select count(*) from public.prospect_scores where tenant_id = t and data_category = p_category and scored_at >= since and band = 'queue_review'),
    'profiles_enriched', (select count(*) from public.prospect_observations where tenant_id = t and data_category = p_category and observed_at >= since),
    'propositions_prepared', (select count(*) from public.prospect_propositions where tenant_id = t and data_category = p_category and created_at >= since),
    'totals', jsonb_build_object(
      'signals', (select count(*) from public.market_signals where tenant_id = t and data_category = p_category),
      'prospects', (select count(*) from public.lead_prospects where tenant_id = t and data_category = p_category),
      'opportunities', (select count(*) from public.market_opportunities where tenant_id = t and data_category = p_category),
      'propositions', (select count(*) from public.prospect_propositions where tenant_id = t and data_category = p_category)
    ),
    'focus', coalesce((
      select jsonb_agg(jsonb_build_object('industry', industry, 'count', c) order by c desc)
      from (
        select coalesce(industry, 'Unknown') as industry, count(*)::int as c
        from public.lead_prospects
        where tenant_id = t and data_category = p_category and updated_at >= since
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
      'leads', '/broker/leads?source=ava_leads',
      'routes', '/broker/routes?group=leads'
    )
  );
end;
$$;

-- ------------------------------------------------------------------ list prospects (+ dates)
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
      'phone', p.phone,
      'website', p.website,
      'area', p.area,
      'industry', p.industry,
      'status', p.status,
      'customer_id', p.customer_id,
      'opportunity_score', p.opportunity_score,
      'profile_completeness', p.profile_completeness,
      'intelligence_stage', p.intelligence_stage,
      'contact_eligible', p.contact_eligible,
      'source_strategy_key', p.source_strategy_key,
      'verification_summary', p.verification_summary,
      'profile', p.profile,
      'created_at', p.created_at,
      'updated_at', p.updated_at,
      'next_review_at', p.next_review_at,
      'open_path', '/broker/lead-intelligence?prospect=' || p.id,
      'lead_open_path', (
        select '/broker/leads/' || l.id
        from public.leads l
        where l.prospect_id = p.id
        order by l.created_at desc
        limit 1
      )
    ) order by p.updated_at desc nulls last, p.opportunity_score desc nulls last)
    from (
      select * from public.lead_prospects
      where tenant_id = t and data_category = p_category
        and (p_strategy_key is null or source_strategy_key = p_strategy_key)
        and (p_min_score is null or coalesce(opportunity_score, 0) >= p_min_score)
      order by updated_at desc nulls last, opportunity_score desc nulls last, created_at desc
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) p
  ), '[]'::jsonb);
end;
$$;

-- ------------------------------------------------------------------ list intelligence (repo copy)
create or replace function public.ava_leads_list_intelligence(p_category text, p_limit integer default 40)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
  lim int := greatest(1, least(coalesce(p_limit, 40), 100));
begin
  return jsonb_build_object(
    'signals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'summary', s.summary, 'signal_type', s.signal_type,
        'industry', s.industry, 'region', s.region, 'strength', s.strength,
        'status', s.status, 'detected_at', s.detected_at, 'signal_key', s.signal_key
      ) order by s.detected_at desc)
      from (
        select * from public.market_signals
        where tenant_id = t and data_category = p_category
        order by detected_at desc
        limit lim
      ) s
    ), '[]'::jsonb),
    'opportunities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'title', o.title, 'summary', o.summary, 'strategy_key', o.strategy_key,
        'products', o.products, 'target_industries', o.target_industries,
        'status', o.status, 'signal_id', o.signal_id, 'created_at', o.created_at
      ) order by o.created_at desc)
      from (
        select * from public.market_opportunities
        where tenant_id = t and data_category = p_category
        order by created_at desc limit lim
      ) o
    ), '[]'::jsonb),
    'evidence', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'title', e.title, 'url', e.url, 'excerpt', e.excerpt,
        'reliability', e.reliability, 'retrieved_at', e.retrieved_at, 'source_id', e.source_id
      ) order by e.retrieved_at desc)
      from (
        select * from public.research_evidence
        where tenant_id = t and data_category = p_category
        order by retrieved_at desc limit lim
      ) e
    ), '[]'::jsonb),
    'propositions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'prospect_id', p.prospect_id, 'title', p.title, 'body', p.body,
        'products', p.products, 'status', p.status, 'created_at', p.created_at
      ) order by p.created_at desc)
      from (
        select * from public.prospect_propositions
        where tenant_id = t and data_category = p_category
        order by created_at desc limit lim
      ) p
    ), '[]'::jsonb)
  );
end;
$$;

-- ------------------------------------------------------------------ convert prospect → CRM lead
create or replace function public.ava_leads_convert_to_lead(
  p_category text,
  p_prospect_id uuid,
  p_product_category text default 'Commercial motor'
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, true);
  p public.lead_prospects;
  c public.customers;
  l public.leads;
  v_cover text := coalesce(nullif(trim(p_product_category), ''), 'Commercial motor');
  v_sample boolean := (p_category = 'sample');
  area_link jsonb;
  was_new_customer boolean := false;
  was_new_lead boolean := false;
begin
  select * into p
  from public.lead_prospects
  where id = p_prospect_id and tenant_id = t and data_category = p_category;

  if p.id is null then
    raise exception using message = 'not_found', detail = 'Prospect not found.';
  end if;

  if coalesce(trim(p.business_name), '') = '' then
    raise exception using message = 'validation', detail = 'Business name is required to convert.';
  end if;

  if p.customer_id is null then
    insert into public.customers (
      tenant_id, customer_type, full_name, email, phone, region, status, is_synthetic,
      created_by, data_origin, data_category, source_system, source_ref
    )
    values (
      t, 'commercial', p.business_name, p.email, p.phone, p.area, 'prospect', v_sample,
      auth.uid(),
      case p_category when 'sample' then 'demo' else 'live' end,
      p_category, 'ava_leads', p.id::text
    )
    returning * into c;
    update public.lead_prospects set customer_id = c.id, updated_at = now() where id = p.id;
    p.customer_id := c.id;
    was_new_customer := true;
  else
    select * into c from public.customers where id = p.customer_id;
  end if;

  insert into public.leads (
    tenant_id, customer_id, line, product_category, status, urgency, qualification, missing_info,
    source, created_by, data_category, prospect_id
  )
  values (
    t, p.customer_id, 'commercial', v_cover, 'lead', null,
    jsonb_build_object(
      'summary', coalesce(
        'Ava Lead Intelligence — ' || coalesce(p.industry, 'commercial') || ' prospect',
        'Ava Lead Intelligence prospect'
      ),
      'prospect_id', p.id,
      'area', p.area,
      'industry', p.industry,
      'business_function', p.business_function,
      'source_strategy_key', p.source_strategy_key,
      'opportunity_score', p.opportunity_score,
      'profile_completeness', p.profile_completeness
    ),
    '["Contact person","Assets and sums insured","Current insurance","Verify research assumptions"]'::jsonb,
    'ava_leads',
    auth.uid(),
    p_category,
    p.id
  )
  on conflict (prospect_id, product_category) where prospect_id is not null do nothing
  returning * into l;

  if l.id is null then
    select * into l from public.leads
    where prospect_id = p.id and product_category = v_cover;
  else
    was_new_lead := true;
  end if;

  update public.lead_prospects
  set intelligence_stage = 'convert', updated_at = now()
  where id = p.id;

  begin
    area_link := app.ensure_customer_area_for_customer(p.customer_id);
  exception when others then
    area_link := '{}'::jsonb;
  end;

  return jsonb_build_object(
    'ok', true,
    'prospect_id', p.id,
    'lead_id', l.id,
    'customer_id', p.customer_id,
    'was_new_customer', was_new_customer,
    'was_new_lead', was_new_lead,
    'product_category', v_cover,
    'business_profile_id', area_link ->> 'business_profile_id',
    'open_path', '/broker/leads/' || l.id,
    'leads_list_path', '/broker/leads?source=ava_leads'
  );
end;
$$;

revoke all on function public.ava_leads_list_intelligence(text, integer) from public, anon;
revoke all on function public.ava_leads_convert_to_lead(text, uuid, text) from public, anon;

grant execute on function public.ava_leads_get_morning_briefing(text) to authenticated;
grant execute on function public.ava_leads_list_prospects(text, text, numeric, int) to authenticated;
grant execute on function public.ava_leads_list_intelligence(text, integer) to authenticated;
grant execute on function public.ava_leads_convert_to_lead(text, uuid, text) to authenticated;

commit;
