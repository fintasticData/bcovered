-- Journey A smoke checks for pc_file_policy item reuse + workboard quote source.
-- Safe acceptance style: creates rows then raises so the DO block rolls back.
-- Expect: ACCEPTANCE PASSED in the exception message.

do $$
declare
  broker uuid := gen_random_uuid();
  b_email text := 'journey.a+' || left(broker::text, 8) || '@example.test';
  setup jsonb;
  person uuid;
  item uuid;
  filed jsonb;
  filed2 jsonb;
  item_count int;
  rate_count int;
  due_count int;
  wb jsonb;
  quote_rows int;
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (broker, b_email, jsonb_build_object('full_name', 'Journey A Broker', 'brokerage_name', 'Journey A Brokers'), 'authenticated', 'authenticated');

  perform set_config('request.jwt.claims', jsonb_build_object('sub', broker, 'email', b_email, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', '{"x-data-category":"sample"}', true);
  set local role authenticated;

  setup := public.sales_setup_workspace(null, null, '082 111 0001', 'Cape Town');
  if setup ->> 'outcome' <> 'saved' then raise exception 'setup failed: %', setup; end if;

  -- Capture a person via enquiry
  perform public.sales_capture_enquiry('sample', 'Ava', 'Journey', 'journey-a-enq-1');
  select p.id into person
    from persons p
    join customer_persons cp on cp.person_id = p.id
   where p.tenant_id = app.tenant_id()
   order by p.created_at desc
   limit 1;
  if person is null then raise exception 'person missing'; end if;

  insert into insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
  values (app.tenant_id(), 'sample', person, 'vehicle', 'awaiting_cover', 'Journey A Hatch', jsonb_build_object('source','test'))
  returning id into item;

  filed := public.pc_file_policy(
    person, 'JA-POL-001', now(), 'test',
    null, 'Test Insurer', null, 'insurer_schedule', 'schedule note',
    'INS-REF-1', 'motor', 850, 'monthly', 'journey-a-file-1', 'sample',
    'Journey A Hatch', 'vehicle', 5000, item
  );
  if filed ->> 'outcome' <> 'saved' then raise exception 'file failed: %', filed; end if;
  if (filed ->> 'item_id')::uuid <> item then raise exception 'item id mismatch: % vs %', filed ->> 'item_id', item; end if;

  select count(*) into item_count from insured_items where person_id = person and data_category = 'sample';
  if item_count <> 1 then raise exception 'expected 1 insured item, got %', item_count; end if;

  select count(*) into rate_count from policy_premium_rates where policy_id = (filed ->> 'policy_id')::uuid;
  if rate_count < 1 then raise exception 'premium rate missing'; end if;

  select count(*) into due_count
    from policy_transactions
   where policy_id = (filed ->> 'policy_id')::uuid and txn_type = 'due';
  if due_count < 1 then raise exception 'due transaction missing'; end if;

  filed2 := public.pc_file_policy(
    person, 'JA-POL-001', now(), 'test',
    null, 'Test Insurer', null, 'insurer_schedule', 'schedule note',
    'INS-REF-1', 'motor', 850, 'monthly', 'journey-a-file-1', 'sample',
    'Journey A Hatch', 'vehicle', 5000, item
  );
  if coalesce((filed2 ->> 'replayed')::boolean, false) is not true then
    raise exception 'expected replay: %', filed2;
  end if;

  insert into customer_quote_requests (
    tenant_id, data_category, person_id, customer_id, reference, status, cover_requested, item_ids
  )
  select app.tenant_id(), 'sample', person, cp.customer_id, 'QR-JA-1', 'submitted', 'motor', array[item]
    from customer_persons cp where cp.person_id = person limit 1;

  wb := public.broker_workboard_list('team', 'sample');
  select count(*) into quote_rows
    from jsonb_array_elements(wb -> 'rows') r
   where r ->> 'source' = 'quote_request';
  if quote_rows < 1 then raise exception 'workboard missing quote_request: %', wb; end if;

  raise exception 'ACCEPTANCE PASSED: {"item_reused":true,"premium_rate":%, "due":%, "quote_on_workboard":%}',
    rate_count, due_count, quote_rows;
end $$;
