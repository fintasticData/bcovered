-- Journey A / Phase 2: renewal confirm writes rate + due; cancel confirm sets status.
-- Safe acceptance: rolls back via raised exception. Expect ACCEPTANCE PASSED.

do $$
declare
  broker uuid := gen_random_uuid();
  b_email text := 'journey.a.fin+' || left(broker::text, 8) || '@example.test';
  setup jsonb;
  person uuid;
  filed jsonb;
  pol_id uuid;
  renewed jsonb;
  renewed2 jsonb;
  rate_count int;
  due_count int;
  cancel_req jsonb;
  cancel_id uuid;
  cancelled jsonb;
  pol_status text;
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (broker, b_email, jsonb_build_object('full_name', 'Journey A Fin Broker', 'brokerage_name', 'Journey A Fin Brokers'), 'authenticated', 'authenticated');

  perform set_config('request.jwt.claims', jsonb_build_object('sub', broker, 'email', b_email, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', '{"x-data-category":"sample"}', true);
  set local role authenticated;

  setup := public.sales_setup_workspace(null, null, '082 222 0002', 'Johannesburg');
  if setup ->> 'outcome' <> 'saved' then raise exception 'setup failed: %', setup; end if;

  perform public.sales_capture_enquiry('sample', 'Fin', 'Journey', 'journey-a-fin-enq-1');
  select p.id into person
    from persons p
    join customer_persons cp on cp.person_id = p.id
   where p.tenant_id = app.tenant_id()
   order by p.created_at desc
   limit 1;
  if person is null then raise exception 'person missing'; end if;

  filed := public.pc_file_policy(
    person, 'JA-FIN-001', now(), 'test',
    null, 'Test Insurer', null, 'insurer_schedule', 'schedule note',
    'INS-FIN-1', 'motor', 900, 'monthly', 'journey-a-fin-file-1', 'sample',
    'Journey Fin Hatch', 'vehicle', 5000, null
  );
  if filed ->> 'outcome' <> 'saved' then raise exception 'file failed: %', filed; end if;
  pol_id := (filed ->> 'policy_id')::uuid;

  update policies
     set renewal_date = current_date + 30,
         expiry_date = current_date + 30
   where id = pol_id;

  renewed := public.pc_confirm_renewal(
    null, pol_id, (current_date + 30)::timestamptz, 950, 'monthly', 'broker',
    'journey-a-renew-1', 'sample'
  );
  if renewed ->> 'outcome' <> 'saved' then raise exception 'renew failed: %', renewed; end if;

  select count(*) into rate_count from policy_premium_rates r where r.policy_id = pol_id;
  if rate_count < 2 then raise exception 'expected file+renew rates, got %', rate_count; end if;

  select count(*) into due_count
    from policy_transactions t
   where t.policy_id = pol_id and t.txn_type = 'due';
  if due_count < 2 then raise exception 'expected file+renew dues, got %', due_count; end if;

  renewed2 := public.pc_confirm_renewal(
    null, pol_id, (current_date + 30)::timestamptz, 950, 'monthly', 'broker',
    'journey-a-renew-1', 'sample'
  );
  if coalesce((renewed2 ->> 'replayed')::boolean, false) is not true then
    raise exception 'expected renew replay: %', renewed2;
  end if;

  filed := public.pc_file_policy(
    person, 'JA-FIN-CXL', now(), 'test',
    null, 'Test Insurer', null, 'insurer_schedule', 'schedule note',
    'INS-FIN-CXL', 'motor', 700, 'monthly', 'journey-a-fin-cxl-file', 'sample',
    'Journey Fin Cancel Car', 'vehicle', 4000, null
  );
  pol_id := (filed ->> 'policy_id')::uuid;

  cancel_req := public.pc_create_cancellation(
    person, pol_id, now() + interval '7 days', 'test cancel', 'broker', 'acceptance',
    'journey-a-cxl-1', 'sample'
  );
  if cancel_req ->> 'outcome' <> 'saved' then raise exception 'cancel create failed: %', cancel_req; end if;
  cancel_id := (cancel_req ->> 'request_id')::uuid;

  cancelled := public.pc_confirm_cancellation(
    cancel_id, now() + interval '7 days', 'insurer', 'journey-a-cxl-confirm-1', 'sample'
  );
  if cancelled ->> 'outcome' <> 'saved' then raise exception 'cancel confirm failed: %', cancelled; end if;
  if cancelled ->> 'status' <> 'cancelled' then raise exception 'expected cancelled status: %', cancelled; end if;

  select p.status into pol_status from policies p where p.id = pol_id;
  if pol_status <> 'cancelled' then raise exception 'policy status %, expected cancelled', pol_status; end if;

  raise exception 'ACCEPTANCE PASSED';
exception
  when others then
    if SQLERRM = 'ACCEPTANCE PASSED' then
      raise notice 'ACCEPTANCE PASSED';
    else
      raise;
    end if;
end $$;
