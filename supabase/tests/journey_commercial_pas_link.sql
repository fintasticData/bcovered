-- Phase 3: promote commercial asset → PAS FKs; business_page_get shows policy_id.
-- Rolls back via ACCEPTANCE PASSED exception.

do $$
declare
  broker uuid := gen_random_uuid();
  b_email text := 'journey.p3+' || left(broker::text, 8) || '@example.test';
  setup jsonb;
  person uuid;
  cust uuid;
  bp_id uuid;
  asset_id uuid;
  promoted jsonb;
  promoted2 jsonb;
  page jsonb;
  asset_json jsonb;
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (broker, b_email, jsonb_build_object('full_name', 'P3 Broker', 'brokerage_name', 'P3 Brokers'), 'authenticated', 'authenticated');

  perform set_config('request.jwt.claims', jsonb_build_object('sub', broker, 'email', b_email, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', '{"x-data-category":"sample"}', true);
  set local role authenticated;

  setup := public.sales_setup_workspace(null, null, '082 333 0003', 'Durban');
  if setup ->> 'outcome' <> 'saved' then raise exception 'setup failed: %', setup; end if;

  perform public.sales_capture_enquiry('sample', 'P3', 'Biz', 'journey-p3-enq-1');
  select p.id, cp.customer_id into person, cust
    from persons p
    join customer_persons cp on cp.person_id = p.id
   where p.tenant_id = app.tenant_id()
   order by p.created_at desc
   limit 1;
  if person is null then raise exception 'person missing'; end if;

  insert into business_profiles (
    id, tenant_id, customer_id, registered_name, trading_name, industry_key, status, is_synthetic, data_category
  ) values (
    gen_random_uuid(), app.tenant_id(), cust, 'P3 Factory Pty', 'P3 Factory', 'manufacturing', 'active', true, 'sample'
  ) returning id into bp_id;

  insert into commercial_assets (
    id, tenant_id, business_profile_id, asset_class, description, quantity, declared_value, value_basis, source
  ) values (
    gen_random_uuid(), app.tenant_id(), bp_id, 'machinery', 'P3 Production line', 1, 250000, 'replacement', 'verified'
  ) returning id into asset_id;

  promoted := public.commercial_promote_asset_cover(
    asset_id, 'P3-POL-001', now(), 'broker', 1200, 'monthly', 'Test Insurer',
    'commercial_package', 'journey-p3-promote-1', 'sample'
  );
  if promoted ->> 'outcome' <> 'saved' then raise exception 'promote failed: %', promoted; end if;
  if promoted ->> 'policy_id' is null then raise exception 'policy_id missing'; end if;
  if promoted ->> 'insured_item_id' is null then raise exception 'insured_item_id missing'; end if;

  if not exists (
    select 1 from commercial_assets
     where id = asset_id and policy_id = (promoted ->> 'policy_id')::uuid
       and insured_item_id = (promoted ->> 'insured_item_id')::uuid
  ) then
    raise exception 'FKs not set on commercial_assets';
  end if;

  promoted2 := public.commercial_promote_asset_cover(
    asset_id, 'P3-POL-001', now(), 'broker', 1200, 'monthly', 'Test Insurer',
    'commercial_package', 'journey-p3-promote-1', 'sample'
  );
  if coalesce((promoted2 ->> 'replayed')::boolean, false) is not true
     and promoted2 ->> 'policy_id' is distinct from promoted ->> 'policy_id' then
    raise exception 'expected promote replay: %', promoted2;
  end if;

  page := public.business_page_get('sample', bp_id);
  select elem into asset_json
    from jsonb_array_elements(page -> 'assets') elem
   where elem ->> 'id' = asset_id::text
   limit 1;
  if asset_json is null then raise exception 'asset missing from business_page_get'; end if;
  if asset_json ->> 'policy_id' is null then raise exception 'business_page_get policy_id null: %', asset_json; end if;
  if asset_json ->> 'cover_status' <> 'covered' then raise exception 'expected covered: %', asset_json; end if;

  raise exception 'ACCEPTANCE PASSED';
exception
  when others then
    if SQLERRM = 'ACCEPTANCE PASSED' then
      raise notice 'ACCEPTANCE PASSED';
    else
      raise;
    end if;
end $$;
