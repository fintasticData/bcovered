-- P0: live renewals list + confirm (new term/version/rate)

create or replace function public.pc_list_renewals(
  p_within_days int default 90,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  days int := coalesce(p_within_days, 90);
begin
  perform app.pc_require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'policy_id', p.id,
      'policy_number', p.policy_number,
      'reference', p.reference,
      'status', p.status,
      'cover_type', p.cover_type,
      'premium_amount', p.premium_amount,
      'premium_frequency', p.premium_frequency,
      'inception_date', p.inception_date,
      'expiry_date', p.expiry_date,
      'renewal_date', p.renewal_date,
      'person_id', pc.person_id,
      'customer_id', p.customer_id,
      'customer_name', app.pc_person_name(pc.person_id),
      'insurer_name', (select i.name from insurers i where i.id = p.provider_id),
      'open_renewal_request_id', (
        select r.id from policy_service_requests r
         where r.policy_id = p.id and r.data_category = cat
           and r.request_type = 'renewal'
           and r.status not in ('confirmed', 'cancelled', 'withdrawn')
         order by r.created_at desc limit 1
      )
    ) order by coalesce(p.renewal_date, p.expiry_date) asc nulls last)
    from policies p
    join policy_cover pc on pc.policy_id = p.id and pc.data_category = p.data_category
    where p.tenant_id = app.tenant_id() and p.data_category = cat
      and p.status = 'in_force'
      and coalesce(p.renewal_date, p.expiry_date) is not null
      and coalesce(p.renewal_date, p.expiry_date) <= (current_date + (days || ' days')::interval)::date
      and (not app.book_restricted() or app.can_see_person(pc.person_id))
  ), '[]'::jsonb);
end $$;

revoke all on function public.pc_list_renewals(int, text) from public, anon;
grant execute on function public.pc_list_renewals(int, text) to authenticated;

create or replace function public.pc_confirm_renewal(
  p_request_id uuid default null,
  p_policy_id uuid default null,
  p_new_effective_at timestamptz default null,
  p_new_premium numeric default null,
  p_premium_frequency text default null,
  p_confirmation_source text default 'broker',
  p_idempotency_key text default null,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  req policy_service_requests%rowtype;
  pol policies%rowtype;
  pc policy_cover%rowtype;
  ver policy_versions%rowtype;
  new_ver_id uuid;
  ver_no int;
  eff timestamptz;
  eff_date date;
  exp date;
  prem numeric;
  freq text;
  src text;
  existing uuid;
begin
  perform app.pc_require_staff();

  if p_idempotency_key is not null and trim(p_idempotency_key) <> '' then
    src := 'renew_confirm:' || trim(p_idempotency_key);
    select id into existing from policy_versions
     where tenant_id = app.tenant_id() and data_category = cat
       and terms->>'idempotency_key' = src
     limit 1;
    if existing is not null then
      return jsonb_build_object('outcome','saved','version_id', existing, 'summary','Renewal already confirmed','replayed', true);
    end if;
  end if;

  if p_request_id is not null then
    select * into req from policy_service_requests
     where id = p_request_id and tenant_id = app.tenant_id() and data_category = cat;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
    if req.request_type <> 'renewal' then raise exception 'not_a_renewal'; end if;
  end if;

  select * into pol from policies
   where id = coalesce(p_policy_id, req.policy_id)
     and tenant_id = app.tenant_id() and data_category = cat;
  if not found then raise exception 'policy_not_found' using errcode = 'P0002'; end if;

  select * into pc from policy_cover where policy_id = pol.id and data_category = cat limit 1;
  if app.book_restricted() and not app.can_see_person(pc.person_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  eff := coalesce(p_new_effective_at, req.requested_effective_at, (coalesce(pol.renewal_date, pol.expiry_date, current_date)::timestamptz));
  eff_date := eff::date;
  exp := (eff_date + interval '1 year')::date;
  prem := coalesce(p_new_premium, (req.change->>'premium')::numeric, pol.premium_amount);
  freq := coalesce(nullif(trim(p_premium_frequency), ''), pol.premium_frequency, 'monthly');

  select * into ver from policy_versions
   where policy_id = pol.id and data_category = cat and superseded_at is null
   order by version_no desc limit 1;
  ver_no := coalesce(ver.version_no, 0) + 1;

  if ver.id is not null then
    update policy_versions set superseded_at = eff where id = ver.id;
  end if;

  insert into policy_versions (
    tenant_id, data_category, policy_id, version_no, entered_at, effective_at, terms, created_by
  ) values (
    app.tenant_id(), cat, pol.id, ver_no, now(), eff,
    jsonb_strip_nulls(jsonb_build_object(
      'renewal', true,
      'confirmation_source', p_confirmation_source,
      'premium', prem,
      'idempotency_key', src,
      'prior_version_id', ver.id
    )),
    auth.uid()
  ) returning id into new_ver_id;

  -- Carry forward items from prior version
  if ver.id is not null then
    insert into policy_version_items (tenant_id, data_category, policy_version_id, insured_item_id, item_terms)
    select app.tenant_id(), cat, new_ver_id, insured_item_id, item_terms
      from policy_version_items where policy_version_id = ver.id and data_category = cat;
  end if;

  update policies
     set premium_amount = prem,
         premium_frequency = freq,
         renewal_date = exp,
         expiry_date = exp,
         anniversary_month = extract(month from eff_date)::int,
         updated_at = now()
   where id = pol.id;

  if prem is not null and prem > 0 then
    perform public.pc_record_premium_rate(
      pol.id, prem, freq, eff_date, 'Renewal confirmed', 'broker', null, null, true, true,
      coalesce(src, 'renew:' || pol.id::text || ':' || ver_no::text),
      coalesce(src, 'renew:' || pol.id::text || ':' || ver_no::text),
      cat
    );
  end if;

  if req.id is not null then
    update policy_service_requests
       set status = 'confirmed', next_action = null, updated_at = now()
     where id = req.id;
  end if;

  return jsonb_build_object(
    'outcome', 'saved',
    'policy_id', pol.id,
    'version_id', new_ver_id,
    'renewal_date', exp,
    'expiry_date', exp,
    'summary', format('Renewal confirmed for %s through %s', pol.policy_number, exp)
  );
end $$;

revoke all on function public.pc_confirm_renewal(uuid, uuid, timestamptz, numeric, text, text, text, text) from public, anon;
grant execute on function public.pc_confirm_renewal(uuid, uuid, timestamptz, numeric, text, text, text, text) to authenticated;
