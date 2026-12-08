-- P0: pc_file_policy reuse existing insured item + premium rate/due + commission; policy expiry dates
-- Also: bf_post_earning allows staff on live (scenario helpers stay demo-only via bf_require_demo)

alter table public.policies
  add column if not exists expiry_date date,
  add column if not exists renewal_date date;

-- Backfill in-force policies missing renewal/expiry (next anniversary-ish from inception)
update public.policies p
   set renewal_date = coalesce(p.renewal_date, (coalesce(p.inception_date, current_date) + interval '1 year')::date),
       expiry_date = coalesce(p.expiry_date, (coalesce(p.inception_date, current_date) + interval '1 year')::date)
 where p.status = 'in_force'
   and (p.expiry_date is null or p.renewal_date is null);

-- Staff may post earnings on live; scenario helpers keep app.bf_require_demo
create or replace function app.bf_require_staff_category(p_category text)
returns text language plpgsql as $$
declare cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
begin
  if not app.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if cat not in ('sample', 'live') then
    raise exception 'invalid_category' using errcode = 'P0001';
  end if;
  return cat;
end $$;

create or replace function public.bf_post_earning(
  p_policy_id uuid,
  p_eligible_amount numeric,
  p_period date,
  p_section text default null,
  p_earning_type text default 'ongoing',
  p_event_ref text default null,
  p_scenario_id text default null,
  p_category text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare cat text;
declare pol policies%rowtype;
declare pc policy_cover%rowtype;
declare resolved jsonb;
declare vid uuid;
declare rate numeric;
declare method text;
declare basis text;
declare gross numeric;
declare eid uuid;
declare existing uuid;
declare prior numeric;
declare delta numeric;
declare event text;
declare sp record;
declare alloc_amt numeric;
declare payable numeric;
begin
  cat := app.bf_require_staff_category(p_category);
  select * into pol from policies where id = p_policy_id and tenant_id = app.tenant_id() and data_category = cat;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into pc from policy_cover where policy_id = pol.id and data_category = cat limit 1;
  event := coalesce(p_event_ref, format('earn:%s:%s:%s', pol.id, p_period, coalesce(p_section,'all')));
  select id into existing from commission_earnings
   where tenant_id = app.tenant_id() and data_category = cat and event_ref = event;
  if existing is not null then
    return jsonb_build_object('outcome','saved','earning_id', existing, 'summary','Earning already posted','replayed', true);
  end if;

  select coalesce(sum(gross_amount),0) into prior from commission_earnings
   where tenant_id = app.tenant_id() and data_category = cat and policy_id = pol.id
     and period = p_period and coalesce(section_code,'') = coalesce(p_section,'');

  resolved := public.bf_resolve_scale(pol.provider_id, pol.line, p_section, p_period, cat);
  if resolved->>'outcome' <> 'ok' then
    insert into commission_earnings (
      tenant_id, data_category, customer_id, person_id, policy_id, insurer_id,
      earning_type, calc_method, basis, period, section_code, eligible_amount, rate, gross_amount,
      event_ref, hold_reason, scenario_id, source_ref, created_by
    ) values (
      app.tenant_id(), cat, pol.customer_id, pc.person_id, pol.id, pol.provider_id,
      p_earning_type, 'percent', 'eligible_monthly_premium', p_period, p_section, p_eligible_amount, null, 0,
      event, resolved->>'reason', p_scenario_id, event, auth.uid()
    ) returning id into eid;
    return jsonb_build_object('outcome','held','earning_id', eid, 'reason', resolved->>'reason', 'summary','Commission held for review');
  end if;

  vid := (resolved->'selected'->>'version_id')::uuid;
  rate := (resolved->'selected'->>'rate')::numeric;
  method := resolved->'selected'->>'calc_method';
  basis := resolved->'selected'->>'basis';
  gross := app.bf_calc_amount(p_eligible_amount, method, rate, (resolved->'selected'->>'fixed_amount')::numeric);
  delta := gross - prior;
  if delta = 0 and prior > 0 then
    return jsonb_build_object('outcome','saved','summary','No adjustment required; period already at target', 'gross_amount', gross, 'prior', prior);
  end if;
  if prior > 0 then
    gross := delta;
    event := event || ':adj';
    select id into existing from commission_earnings
     where tenant_id = app.tenant_id() and data_category = cat and event_ref = event;
    if existing is not null then
      return jsonb_build_object('outcome','saved','earning_id', existing, 'summary','Adjustment already posted','replayed', true);
    end if;
  end if;

  insert into commission_earnings (
    tenant_id, data_category, customer_id, person_id, policy_id, insurer_id, scale_version_id,
    earning_type, calc_method, basis, period, section_code, eligible_amount, rate, gross_amount,
    event_ref, adjustment_of, scenario_id, source_ref, created_by
  ) values (
    app.tenant_id(), cat, pol.customer_id, pc.person_id, pol.id, pol.provider_id, vid,
    coalesce(nullif(p_earning_type,''), resolved->'selected'->>'earning_type'), method, basis,
    p_period, p_section, p_eligible_amount, rate, gross,
    event, null, p_scenario_id, event, auth.uid()
  ) returning id into eid;

  for sp in
    select * from commission_split_lines
    where scale_version_id = vid and data_category = cat
      and (section_scope is null or section_scope = p_section)
  loop
    alloc_amt := round(gross * sp.share_percent / 100.0, 2);
    payable := case when sp.recipient_role = 'brokerage' then 0 else alloc_amt end;
    insert into commission_allocations (
      tenant_id, data_category, earning_id, recipient_role, recipient_user_id, recipient_member_id,
      recipient_name, share_percent, amount, payable_amount, paid_amount, scenario_id, source_ref
    ) values (
      app.tenant_id(), cat, eid, sp.recipient_role, sp.recipient_user_id, sp.recipient_member_id,
      sp.recipient_name, sp.share_percent, alloc_amt, payable, 0, p_scenario_id,
      event || ':' || sp.recipient_role
    );
  end loop;

  return jsonb_build_object(
    'outcome','saved','earning_id', eid, 'gross_amount', gross, 'prior', prior,
    'selected', resolved->'selected',
    'summary', format('Posted commission R%s for period %s', gross, p_period)
  );
end $$;

drop function if exists public.pc_file_policy(
  uuid, text, timestamptz, text, uuid, text, text, text, text, text, text, numeric, text, text, text, text, text, numeric
);

create or replace function public.pc_file_policy(
  p_person_id uuid,
  p_policy_number text,
  p_confirmed_effective_at timestamptz,
  p_confirmation_source text,
  p_provider_id uuid default null,
  p_insurer_name text default null,
  p_quote_id text default null,
  p_source_type text default null,
  p_schedule_note text default null,
  p_insurer_reference text default null,
  p_cover_type text default null,
  p_premium_amount numeric default null,
  p_premium_frequency text default null,
  p_idempotency_key text default null,
  p_category text default null,
  p_item_label text default null,
  p_item_type text default null,
  p_excess numeric default null,
  p_item_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(p_category, app.active_category());
  cust uuid;
  provider uuid;
  offer sales_offers%rowtype;
  pol policies%rowtype;
  cover_id uuid;
  ver_id uuid;
  item_id uuid;
  existing_item insured_items%rowtype;
  src_ref text;
  offer_insurer text;
  cover text;
  freq text;
  origin_val text := 'placed';
  eff date;
  exp date;
  item_type text;
  item_label text;
  prem numeric;
  prem_key text;
  due_key text;
begin
  perform app.pc_require_staff();
  if app.book_restricted() and not app.can_see_person(p_person_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_policy_number is null or trim(p_policy_number) = '' then
    raise exception 'policy_number is required';
  end if;
  if p_confirmed_effective_at is null then
    raise exception 'confirmed_effective_at is required';
  end if;

  if p_idempotency_key is not null and trim(p_idempotency_key) <> '' then
    src_ref := 'policy_setup:' || trim(p_idempotency_key);
    select * into pol from policies where tenant_id = app.tenant_id() and source_ref = src_ref limit 1;
    if found then
      select id into cover_id from policy_cover where policy_id = pol.id and data_category = pol.data_category limit 1;
      return jsonb_build_object(
        'outcome', 'saved',
        'policy_id', pol.id,
        'cover_id', cover_id,
        'reference', pol.reference,
        'policy_number', pol.policy_number,
        'summary', 'Replayed policy ' || coalesce(pol.policy_number, pol.reference),
        'replayed', true
      );
    end if;
  end if;

  select customer_id into cust from customer_persons where person_id = p_person_id limit 1;
  if cust is null then
    raise exception 'Client has no customer account';
  end if;

  provider := p_provider_id;
  if provider is null and p_insurer_name is not null and trim(p_insurer_name) <> '' then
    select id into provider from insurers where lower(name) = lower(trim(p_insurer_name)) limit 1;
  end if;

  if p_quote_id is not null and trim(p_quote_id) <> '' then
    select * into offer from sales_offers
     where tenant_id = app.tenant_id() and data_category = cat
       and (id::text = trim(p_quote_id) or reference = trim(p_quote_id))
       and person_id = p_person_id
     limit 1;
  end if;

  if provider is null and offer.id is not null then
    provider := offer.insurer_id;
    if provider is null and offer.insurer_name is not null then
      select id into provider from insurers where lower(name) = lower(trim(offer.insurer_name)) limit 1;
    end if;
  end if;

  if provider is null then
    select o.insurer_id into provider
      from sales_offers o
     where o.person_id = p_person_id and o.data_category = cat and o.tenant_id = app.tenant_id()
       and o.status in ('accepted', 'sold') and o.insurer_id is not null
     order by coalesce(o.accepted_at, o.updated_at) desc
     limit 1;
  end if;

  if provider is null then
    select o.insurer_name into offer_insurer
      from sales_offers o
     where o.person_id = p_person_id and o.data_category = cat and o.tenant_id = app.tenant_id()
       and o.status in ('accepted', 'sold') and nullif(trim(o.insurer_name), '') is not null
     order by coalesce(o.accepted_at, o.updated_at) desc
     limit 1;
    if offer_insurer is not null then
      select id into provider from insurers where lower(name) = lower(trim(offer_insurer)) limit 1;
    end if;
  end if;

  if provider is null then
    provider := 'a0000000-0000-4000-8000-000000000101';
  end if;

  cover := coalesce(nullif(trim(p_cover_type), ''), nullif(trim(offer.product), ''), 'motor');
  if cover not in ('motor','home','contents','motorbike','valuables','commercial_package','commercial_property','liability','fleet','life','disability','funeral','group_life','group_disability','other') then
    cover := 'other';
  end if;

  freq := coalesce(nullif(trim(p_premium_frequency), ''), offer.premium_frequency, 'monthly');
  if freq not in ('monthly','quarterly','annually','single') then
    freq := 'monthly';
  end if;

  if coalesce(p_source_type, '') = 'insurer_schedule' then
    origin_val := 'existing_declared';
  end if;

  eff := p_confirmed_effective_at::date;
  exp := (eff + interval '1 year')::date;
  prem := coalesce(p_premium_amount, offer.premium_amount);
  src_ref := case when p_idempotency_key is not null and trim(p_idempotency_key) <> ''
    then 'policy_setup:' || trim(p_idempotency_key) else null end;

  insert into policies (
    tenant_id, customer_id, line, provider_id, policy_number, origin, status,
    premium_amount, premium_frequency, inception_date, expiry_date, renewal_date,
    anniversary_month, source, data_category, data_origin,
    cover_type, source_ref, adviser_id
  ) values (
    app.tenant_id(), cust, 'short_term_personal', provider, trim(p_policy_number), origin_val, 'in_force',
    prem, freq, eff, exp, exp, extract(month from eff)::int, 'verified', cat,
    case when cat = 'sample' then 'demo' else 'live' end,
    cover, src_ref, auth.uid()
  ) returning * into pol;

  insert into policy_cover (tenant_id, data_category, policy_id, person_id, customer_id, sale_id)
  values (app.tenant_id(), cat, pol.id, p_person_id, cust, null)
  returning id into cover_id;

  insert into policy_versions (
    tenant_id, data_category, policy_id, version_no, entered_at, effective_at, terms, created_by
  ) values (
    app.tenant_id(), cat, pol.id, 1, now(), p_confirmed_effective_at,
    jsonb_strip_nulls(jsonb_build_object(
      'confirmation_source', p_confirmation_source,
      'insurer_reference', nullif(trim(coalesce(p_insurer_reference, '')), ''),
      'source_type', p_source_type,
      'schedule_note', nullif(trim(coalesce(p_schedule_note, '')), ''),
      'quote_id', nullif(trim(coalesce(p_quote_id, '')), ''),
      'offer_reference', offer.reference,
      'premium', prem,
      'excess', p_excess,
      'insurer_name', coalesce(nullif(trim(coalesce(p_insurer_name, '')), ''), offer.insurer_name)
    )),
    auth.uid()
  ) returning id into ver_id;

  item_type := coalesce(nullif(trim(p_item_type), ''),
    case cover when 'motor' then 'vehicle' when 'motorbike' then 'vehicle' when 'home' then 'building' when 'contents' then 'contents' else 'vehicle' end);
  if item_type not in ('vehicle','building','contents','equipment') then
    item_type := 'vehicle';
  end if;
  -- Map equipment to vehicle for policy_version item_type constraints if needed — store as contents-like label
  if item_type = 'equipment' then item_type := 'contents'; end if;

  item_label := nullif(trim(coalesce(p_item_label, '')), '');
  if item_label is null and cover in ('motor','motorbike') then
    item_label := 'Motor vehicle (details TBD)';
  elsif item_label is null and cover = 'contents' then
    item_label := 'Contents (details TBD)';
  elsif item_label is null and cover = 'home' then
    item_label := 'Building (details TBD)';
  end if;

  -- Reuse existing insured item when provided
  if p_item_id is not null then
    select * into existing_item from insured_items
     where id = p_item_id and person_id = p_person_id
       and tenant_id = app.tenant_id() and data_category = cat;
    if not found then
      raise exception 'insured_item_not_found' using errcode = 'P0002';
    end if;
    update insured_items
       set status = 'covered',
           display_label = coalesce(item_label, display_label),
           details = coalesce(details, '{}'::jsonb) || jsonb_build_object('source', 'policy_setup', 'cover_type', cover, 'policy_id', pol.id)
     where id = existing_item.id
     returning id into item_id;
    if item_type in ('vehicle', 'building', 'contents') then
      execute format(
        'update public.insured_items set item_type = %L where id = %L',
        item_type, item_id
      );
    end if;
    insert into policy_version_items (tenant_id, data_category, policy_version_id, insured_item_id, item_terms)
    values (app.tenant_id(), cat, ver_id, item_id, jsonb_build_object('role', coalesce(existing_item.item_type, item_type)));
  elsif item_label is not null then
    insert into insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
    values (
      app.tenant_id(), cat, p_person_id, item_type, 'covered', item_label,
      jsonb_strip_nulls(jsonb_build_object('source', 'policy_setup', 'cover_type', cover))
    ) returning id into item_id;

    insert into policy_version_items (tenant_id, data_category, policy_version_id, insured_item_id, item_terms)
    values (app.tenant_id(), cat, ver_id, item_id, jsonb_build_object('role', item_type));
  end if;

  -- Accept overlapping customer quote requests
  update customer_quote_requests q
     set status = 'accepted', updated_at = now()
   where q.tenant_id = app.tenant_id() and q.data_category = cat
     and q.person_id = p_person_id
     and q.status in ('submitted', 'with_broker', 'offers_ready')
     and (
       (item_id is not null and item_id = any (q.item_ids))
       or (p_quote_id is not null and (q.released_quote_id::text = trim(p_quote_id) or q.reference = trim(p_quote_id)))
     );

  -- Premium rate + due + commission (best-effort commission)
  if prem is not null and prem > 0 then
    prem_key := coalesce(src_ref, pol.id::text) || ':prem';
    due_key := coalesce(src_ref, pol.id::text) || ':due';
    perform public.pc_record_premium_rate(
      pol.id, prem, freq, eff, 'Policy filed', 'broker', null, item_id, true, true, prem_key, prem_key, cat
    );
    perform public.pc_record_policy_transaction(
      pol.id, 'due', prem, eff, pol.policy_number, 'broker', 'unreconciled', due_key, due_key, cat
    );
    begin
      perform public.bf_post_earning(
        pol.id, prem, date_trunc('month', eff)::date, null, 'new_business',
        'file:' || pol.id::text, null, cat
      );
    exception when others then
      null; -- missing scale / financial setup must not block filing
    end;
  end if;

  return jsonb_build_object(
    'outcome', 'saved',
    'policy_id', pol.id,
    'cover_id', cover_id,
    'version_id', ver_id,
    'item_id', item_id,
    'reference', pol.reference,
    'policy_number', pol.policy_number,
    'summary', 'Policy ' || pol.policy_number || ' filed (' || pol.reference || ')'
  );
end $$;

grant execute on function public.pc_file_policy(
  uuid, text, timestamptz, text, uuid, text, text, text, text, text, text, numeric, text, text, text, text, text, numeric, uuid
) to authenticated;
