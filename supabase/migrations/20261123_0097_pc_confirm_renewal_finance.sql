-- P2: renewal confirm posts due + best-effort commission (parity with pc_file_policy)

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
  due_key text;
  event_ref text;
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
  prem := coalesce(p_new_premium, (req.requested_change->>'premium')::numeric, pol.premium_amount);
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
    due_key := coalesce(src, 'renew:' || pol.id::text || ':' || ver_no::text) || ':due';
    event_ref := 'renew:' || pol.id::text || ':' || ver_no::text;

    perform public.pc_record_premium_rate(
      pol.id, prem, freq, eff_date, 'Renewal confirmed', 'broker', null, null, true, true,
      coalesce(src, event_ref),
      coalesce(src, event_ref),
      cat
    );
    perform public.pc_record_policy_transaction(
      pol.id, 'due', prem, eff_date, pol.policy_number, 'broker', 'unreconciled', due_key, due_key, cat
    );
    begin
      perform public.bf_post_earning(
        pol.id, prem, date_trunc('month', eff_date)::date, null, 'renewal',
        event_ref, null, cat
      );
    exception when others then
      null; -- missing scale must not block renewal
    end;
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
