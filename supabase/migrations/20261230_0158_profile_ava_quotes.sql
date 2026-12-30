-- Save labelled Ava / QE quote packs onto the signed-in customer profile.
-- Personal fields are stripped before storage. Profile Quotes reads the redacted pack.

create or replace function app.profile_redact_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_text is null then null
    else regexp_replace(
      regexp_replace(
        regexp_replace(p_text, '\d{13}', '[redacted]', 'g'),
        '(?:\+27|0)\d{9}', '[redacted]', 'g'
      ),
      '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}', '[redacted]', 'gi'
    )
  end;
$$;

create or replace function app.profile_demo_label(p_source text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_source
    when 'qe_reference' then 'Labelled demo — reference pack, figures frozen at quotation time, not binding cover'
    when 'qe_sample' then 'Labelled demo — sample quotes, not binding cover'
    when 'qe_test' then 'Labelled demo — QE test quotes, not binding cover'
    when 'qe_live' then 'Indicative live quotes. Personal details are hidden.'
    else null
  end;
$$;

create or replace function app.profile_offer_premium(p_elem jsonb)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(p_elem ->> 'monthlyPremium', '')::numeric,
    nullif(p_elem ->> 'monthly', '')::numeric,
    nullif(p_elem ->> 'totalPremium', '')::numeric,
    0
  );
$$;

create or replace function app.profile_offer_quoted(p_elem jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_elem ? 'quoted' then coalesce((p_elem ->> 'quoted')::boolean, false)
    when p_elem ? 'hasQuote' then coalesce((p_elem ->> 'hasQuote')::boolean, false)
      and app.profile_offer_premium(p_elem) > 0
    else app.profile_offer_premium(p_elem) > 0
  end;
$$;

create or replace function app.profile_offer_excess(p_elem jsonb)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v numeric;
begin
  if nullif(p_elem ->> 'basicExcess', '') is not null then
    return (p_elem ->> 'basicExcess')::numeric;
  end if;
  select nullif(x.elem ->> 'value', '')::numeric into v
    from jsonb_array_elements(coalesce(p_elem -> 'items' -> 0 -> 'excess', '[]'::jsonb)) as x(elem)
   where lower(coalesce(x.elem ->> 'name', '')) = 'basic'
   limit 1;
  if v is not null then return v; end if;
  select nullif(x.elem ->> 'value', '')::numeric into v
    from jsonb_array_elements(coalesce(p_elem -> 'items' -> 0 -> 'excess', '[]'::jsonb)) as x(elem)
   limit 1;
  return coalesce(v, 0);
end;
$$;

create or replace function app.profile_comparison_offers(p_comparison jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_comparison -> 'quotes') = 'array' then p_comparison -> 'quotes'
    when jsonb_typeof(p_comparison -> 'offers') = 'array' then p_comparison -> 'offers'
    when jsonb_typeof(p_comparison) = 'array' then p_comparison
    else '[]'::jsonb
  end;
$$;

create or replace function public.customer_profile_save_ava_quote(
  p_comparison jsonb,
  p_source text,
  p_description text default null,
  p_idempotency_key text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_tenant uuid := 'a0000000-0000-4000-8000-000000000001';
  v_source text := coalesce(nullif(trim(p_source), ''), 'qe_sample');
  v_key text;
  v_desc text;
  v_pack jsonb;
  v_quotes jsonb := '[]'::jsonb;
  v_elem jsonb;
  v_row public.customer_quote_requests;
  v_quoted int := 0;
  v_mb public.mailbox_instances;
  v_label text;
begin
  if uid is null then perform app.profile_fail('Sign in first.'); end if;
  if v_source not in ('qe_test', 'qe_live', 'qe_sample', 'qe_reference') then
    perform app.profile_fail('That quote source cannot be saved to your profile.');
  end if;
  if p_comparison is null or jsonb_typeof(p_comparison) <> 'object' then
    perform app.profile_fail('The quote pack is incomplete.');
  end if;

  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_customer is null or v_person is null then
    perform app.profile_fail('Open a customer profile to save quotes.');
  end if;

  for v_elem in
    select value from jsonb_array_elements(app.profile_comparison_offers(p_comparison))
  loop
    v_quotes := v_quotes || jsonb_build_array(jsonb_build_object(
      'id', coalesce(v_elem ->> 'id', v_elem ->> 'quoteID', v_elem ->> 'option_id', v_elem ->> 'insurerID'),
      'insurerName', app.profile_redact_text(coalesce(v_elem ->> 'insurerName', v_elem ->> 'insurer', v_elem ->> 'name', 'Insurer')),
      'monthlyPremium', app.profile_offer_premium(v_elem),
      'basicExcess', app.profile_offer_excess(v_elem),
      'quoted', app.profile_offer_quoted(v_elem),
      'reason', app.profile_redact_text(coalesce(v_elem ->> 'reason', v_elem ->> 'note', ''))
    ));
    if app.profile_offer_quoted(v_elem) then
      v_quoted := v_quoted + 1;
    end if;
  end loop;

  if v_quoted < 1 then
    perform app.profile_fail('There are no priced offers to save.');
  end if;

  v_label := app.profile_demo_label(v_source);
  v_pack := jsonb_build_object(
    'quotes', v_quotes,
    'requestID', coalesce(p_comparison -> 'requestID', p_comparison -> 'qeRequestId'),
    'source', v_source,
    'demo', v_source is distinct from 'qe_live',
    'demoLabel', v_label,
    'vehicleSummary', app.profile_redact_text(coalesce(p_comparison ->> 'vehicleSummary', p_description, 'Motor quote comparison'))
  );

  v_desc := app.profile_redact_text(coalesce(nullif(trim(p_description), ''), v_pack ->> 'vehicleSummary', 'Motor quote comparison'));
  v_key := coalesce(
    nullif(trim(p_idempotency_key), ''),
    'ava-profile:' || v_customer::text || ':' || v_source || ':' || coalesce(v_pack ->> 'requestID', 'pack')
  );

  select * into v_row
    from public.customer_quote_requests
   where tenant_id = v_tenant
     and data_category = 'live'
     and customer_id = v_customer
     and idempotency_key = v_key;

  if v_row.id is not null and v_row.status = 'accepted' then
    v_key := v_key || ':' || extract(epoch from now())::bigint::text;
    v_row.id := null;
  end if;

  if v_row.id is not null then
    update public.customer_quote_requests
       set comparison_json = v_pack,
           comparison_source = v_source,
           comparison_at = now(),
           notes = v_desc,
           cover_requested = 'motor',
           status = 'offers_ready',
           picked_offer_id = null,
           updated_at = now()
     where id = v_row.id
     returning * into v_row;
  else
    insert into public.customer_quote_requests (
      tenant_id, data_category, person_id, customer_id, reference, status,
      cover_requested, notes, idempotency_key, comparison_json, comparison_source, comparison_at
    ) values (
      v_tenant, 'live', v_person, v_customer, app.next_number(v_tenant, 'quote_request', 'live'),
      'offers_ready', 'motor', v_desc, v_key, v_pack, v_source, now()
    )
    returning * into v_row;
  end if;

  v_mb := public.mailbox_provision(uid);
  perform app.desk_put(
    v_mb.id, 'ava-quote-' || v_row.id::text, 'desk@mail.bcovered.co.za', 'BCovered',
    'Quotes ready to compare',
    coalesce(v_label, 'Your quotes are ready.') || ' Open Quotes to compare. Reference ' || v_row.reference || '.',
    'quote', 'ava-quote-' || v_row.id::text, 'inbox', array[v_mb.address],
    jsonb_build_object('kind', 'ava_quote', 'reference', v_row.reference, 'action', 'quotes', 'source', v_source),
    false
  );

  return jsonb_build_object(
    'ok', true,
    'request_id', v_row.id,
    'reference', v_row.reference,
    'source', v_source,
    'demo', v_source is distinct from 'qe_live',
    'demoLabel', v_label
  );
end;
$$;

create or replace function public.customer_profile_get()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_user public.app_users;
  v_cust public.customers;
  v_answers jsonb := '{}'::jsonb;
  v_prefs public.customer_profile_prefs;
  v_mb public.mailbox_instances;
  v_days int := app.quote_valid_days();
  v_closed text[] := '{}';
  v_pet jsonb;
  v_tracker jsonb;
begin
  if uid is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_customer is null then perform app.profile_fail('Open a customer profile to continue.'); end if;

  select * into v_user from public.app_users where id = uid;
  select * into v_cust from public.customers where id = v_customer;

  select answers into v_answers from public.customer_profile_drafts where customer_id = v_customer;
  if v_answers is null or v_answers = '{}'::jsonb then
    select coalesce((
      select case s.form_type
        when 'car' then jsonb_strip_nulls(jsonb_build_object(
          'vehicleYear', s.answers ->> 'VehicleYear',
          'vehicleMake', s.answers ->> 'Make',
          'vehicleModel', s.answers ->> 'Model',
          'vehicleVariant', s.answers ->> 'Variant',
          'yearsInsured', s.answers ->> 'ClaimHistory',
          'claimFree', s.answers ->> 'NCBHistory'
        ))
        when 'home_contents' then jsonb_strip_nulls(jsonb_build_object(
          'address', s.answers ->> 'hc-address',
          'use', s.answers ->> 'hc-use',
          'ownership', s.answers ->> 'hc-own',
          'occupancy', s.answers ->> 'hc-occ',
          'occupiedBy', s.answers ->> 'hc-by',
          'areaType', s.answers ->> 'hc-area',
          'neighbours', s.answers ->> 'hc-near',
          'bedrooms', s.answers ->> 'hc-beds'
        ))
        else jsonb_strip_nulls(jsonb_build_object(
          'address', s.answers ->> 'bi-address',
          'use', s.answers ->> 'bi-use',
          'ownership', s.answers ->> 'bi-own',
          'occupancy', s.answers ->> 'bi-occ',
          'occupiedBy', s.answers ->> 'bi-by',
          'buildingValue', s.answers ->> 'bi-value'
        ))
      end
      from public.website_submissions s
     where lower(s.email) = lower(coalesce(v_user.email, v_cust.email, ''))
       and s.form_type in ('car','home_contents','building')
     order by s.created_at desc
     limit 1
    ), '{}'::jsonb) into v_answers;
  end if;

  insert into public.customer_profile_prefs (customer_id, tenant_id)
  values (v_customer, 'a0000000-0000-4000-8000-000000000001')
  on conflict (customer_id) do nothing;
  select * into v_prefs from public.customer_profile_prefs where customer_id = v_customer;

  v_mb := public.mailbox_provision(uid);

  select coalesce(array_agg(distinct c.cover), '{}') into v_closed
    from (
      select case p.cover_type when 'motor' then 'vehicle' when 'contents' then 'contents' when 'home' then 'building' end as cover
        from public.policies p
       where p.customer_id = v_customer
         and p.data_category = 'live'
         and p.status = 'in_force'
         and p.origin = 'placed'
         and p.cover_type in ('motor','contents','home')
      union
      select x.cover from public.customer_cover_closures x
       where x.customer_id = v_customer and x.data_category = 'live'
    ) c
   where c.cover is not null;

  select jsonb_build_object(
    'details', exists (select 1 from public.pets p where p.customer_id = v_customer and p.archived_at is null),
    'documents', exists (
      select 1 from public.customer_documents d
       where d.person_id = v_person and d.pet_id is not null and d.customer_visible
    ),
    'quote', exists (
      select 1 from public.customer_quote_requests r
       where r.customer_id = v_customer and r.data_category = 'live'
         and lower(coalesce(r.cover_requested, '')) like '%pet%'
         and r.status in ('offers_ready','accepted')
    ),
    'picked', exists (
      select 1 from public.customer_quote_requests r
       where r.customer_id = v_customer and r.data_category = 'live'
         and lower(coalesce(r.cover_requested, '')) like '%pet%'
         and r.status = 'accepted'
    ),
    'closed', exists (
      select 1 from public.pets p
       where p.customer_id = v_customer and p.archived_at is null
         and exists (
           select 1 from public.policies pol
            where pol.customer_id = v_customer and pol.data_category = 'live'
              and pol.status = 'in_force' and pol.origin = 'placed'
              and pol.cover_type ilike '%pet%'
         )
    )
  ) into v_pet;

  v_tracker := jsonb_build_object(
    'details', coalesce(v_user.full_name, '') <> '',
    'documents', false,
    'quote', false,
    'picked', false,
    'closed', false
  );

  return jsonb_build_object(
    'customer', jsonb_build_object(
      'firstName', split_part(coalesce(nullif(trim(v_user.full_name), ''), v_cust.full_name, 'there'), ' ', 1),
      'fullName', coalesce(nullif(trim(v_user.full_name), ''), v_cust.full_name, ''),
      'loginEmail', coalesce(v_user.email, v_cust.email, ''),
      'memberMail', v_mb.address,
      'role', v_user.role
    ),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'title', coalesce(m.subject, 'Message'),
        'body', coalesce(m.body, m.snippet, ''),
        'sentAt', m.received_at,
        'read', m.read_at is not null,
        'action', case
          when m.meta ->> 'action' = 'quotes' then jsonb_build_object('label', 'See quotes', 'section', 'quotes')
          when m.category = 'quote' then jsonb_build_object('label', 'See quotes', 'section', 'quotes')
          else null
        end
      ) order by m.received_at desc)
      from public.message_refs m
     where m.mailbox_id = v_mb.id and coalesce(m.folder, 'inbox') = 'inbox'
    ), '[]'::jsonb),
    'answers', coalesce(v_answers, '{}'::jsonb),
    'quotes', coalesce((
      select jsonb_agg(q.grp order by q.received_at desc)
      from (
        select
          coalesce(r.comparison_at, r.updated_at, r.created_at) as received_at,
          jsonb_build_object(
            'id', r.id,
            'cover', app.profile_cover_from_request(r.cover_requested),
            'description', app.profile_redact_text(coalesce(nullif(r.notes, ''), r.comparison_json ->> 'vehicleSummary', r.cover_requested, r.reference)),
            'receivedAt', coalesce(r.comparison_at, r.updated_at, r.created_at),
            'status', r.status,
            'releasedQuoteId', r.released_quote_id,
            'source', r.comparison_source,
            'demo', coalesce((r.comparison_json ->> 'demo')::boolean, r.comparison_source in ('qe_test', 'qe_sample', 'qe_reference')),
            'demoLabel', coalesce(r.comparison_json ->> 'demoLabel', app.profile_demo_label(r.comparison_source)),
            'qeRequestId', r.comparison_json -> 'requestID',
            'offers', coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', o.id,
                'insurer', coalesce(i.name, o.option_label, 'Insurer'),
                'monthlyPremium', coalesce(o.monthly_premium, 0),
                'basicExcess', 0,
                'picked', r.picked_offer_id is not null and r.picked_offer_id = o.id::text
              ) order by o.monthly_premium)
              from public.quote_options o
              left join public.insurers i on i.id = o.insurer_id
             where r.released_quote_id is not null
               and o.quote_id = r.released_quote_id
               and coalesce(o.expires_at, coalesce(r.comparison_at, r.created_at) + make_interval(days => v_days)) > now()
            ), coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', coalesce(e.elem ->> 'id', e.elem ->> 'option_id', e.elem ->> 'quoteID', e.elem ->> 'insurerID', e.ord::text),
                'insurer', app.profile_redact_text(coalesce(e.elem ->> 'insurerName', e.elem ->> 'insurer', e.elem ->> 'name', 'Insurer')),
                'monthlyPremium', app.profile_offer_premium(e.elem),
                'basicExcess', app.profile_offer_excess(e.elem),
                'picked', r.picked_offer_id is not null and r.picked_offer_id = coalesce(e.elem ->> 'id', e.elem ->> 'option_id', e.elem ->> 'quoteID', e.elem ->> 'insurerID', e.ord::text)
              ) order by app.profile_offer_premium(e.elem))
              from jsonb_array_elements(app.profile_comparison_offers(r.comparison_json)) with ordinality as e(elem, ord)
             where app.profile_offer_quoted(e.elem)
            ), '[]'::jsonb)),
            'unquoted', coalesce((
              select jsonb_agg(jsonb_build_object(
                'insurer', app.profile_redact_text(coalesce(e.elem ->> 'insurerName', e.elem ->> 'insurer', e.elem ->> 'name', 'Insurer')),
                'reason', app.profile_redact_text(coalesce(nullif(e.elem ->> 'reason', ''), 'This insurer did not provide a quote.'))
              ))
              from jsonb_array_elements(app.profile_comparison_offers(r.comparison_json)) with ordinality as e(elem, ord)
             where not app.profile_offer_quoted(e.elem)
            ), '[]'::jsonb)
          ) as grp
        from public.customer_quote_requests r
       where r.customer_id = v_customer
         and r.data_category = 'live'
         and r.status in ('offers_ready', 'accepted')
         and coalesce(r.comparison_at, r.updated_at, r.created_at) > now() - make_interval(days => v_days)
      ) q
      where jsonb_array_length(q.grp -> 'offers') > 0
    ), '[]'::jsonb),
    'pending', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'cover', app.profile_cover_from_request(r.cover_requested),
        'description', coalesce(r.cover_requested, r.reference),
        'status', r.status,
        'receivedAt', r.created_at
      ) order by r.created_at desc)
      from public.customer_quote_requests r
     where r.customer_id = v_customer
       and r.data_category = 'live'
       and r.status in ('submitted', 'with_broker')
    ), '[]'::jsonb),
    'documents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id,
        'fileName', d.original_filename,
        'sizeBytes', coalesce(d.file_size, 0),
        'addedAt', d.created_at,
        'cover', coalesce(d.profile_cover, '')
      ) order by d.created_at desc)
      from public.customer_documents d
     where d.person_id = v_person
       and d.data_category = 'live'
       and d.customer_visible
       and (d.retain_until is null or d.retain_until >= current_date)
    ), '[]'::jsonb),
    'notifications', jsonb_build_object(
      'emailQuotesReady', v_prefs.email_quotes_ready,
      'whatsappQuotesReady', false,
      'renewalReminder', false
    ),
    'closedCovers', to_jsonb(v_closed),
    'petSteps', v_pet,
    'trackerSteps', v_tracker,
    'quoteValidDays', v_days,
    'allInOneVisible', coalesce((select all_in_one_visible from public.website_settings
                                  where tenant_id = 'a0000000-0000-4000-8000-000000000001'), true),
    'broker', exists (
      select 1 from public.organisation_memberships
       where user_id = uid and status = 'active'
    )
  );
end;
$$;

create or replace function public.customer_profile_pick_quote(p_request_id uuid, p_offer_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  r public.customer_quote_requests;
  v_days int := app.quote_valid_days();
  v_ok boolean := false;
  v_insurer text;
  v_mb public.mailbox_instances;
  v_desk uuid;
  v_demo boolean;
  v_customer_body text;
  v_desk_body text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  select * into r from public.customer_quote_requests
   where id = p_request_id and customer_id = v_customer and data_category = 'live';
  if r.id is null then perform app.profile_fail('That quote is not on your profile.'); end if;

  if r.status = 'accepted' and r.picked_offer_id = p_offer_id then
    return jsonb_build_object('ok', true, 'replay', true, 'request_id', r.id, 'offer_id', p_offer_id);
  end if;
  if r.status = 'accepted' then
    perform app.profile_fail('You already picked a quote for this request.');
  end if;
  if r.status is distinct from 'offers_ready' then
    perform app.profile_fail('Those quotes are not ready to pick yet.');
  end if;
  if coalesce(r.comparison_at, r.updated_at, r.created_at) <= now() - make_interval(days => v_days) then
    perform app.profile_fail('Those quotes are older than 30 days. Please ask for new ones.');
  end if;

  select true, coalesce(i.name, o.option_label)
    into v_ok, v_insurer
    from public.quote_options o
    left join public.insurers i on i.id = o.insurer_id
   where r.released_quote_id is not null
     and o.quote_id = r.released_quote_id
     and o.id::text = p_offer_id
     and coalesce(o.expires_at, coalesce(r.comparison_at, r.created_at) + make_interval(days => v_days)) > now();

  if not coalesce(v_ok, false) then
    select true, coalesce(e.elem ->> 'insurerName', e.elem ->> 'insurer', e.elem ->> 'name')
      into v_ok, v_insurer
      from jsonb_array_elements(app.profile_comparison_offers(r.comparison_json)) with ordinality as e(elem, ord)
     where coalesce(e.elem ->> 'id', e.elem ->> 'option_id', e.elem ->> 'quoteID', e.elem ->> 'insurerID', e.ord::text) = p_offer_id
       and app.profile_offer_quoted(e.elem)
     limit 1;
  end if;

  if not coalesce(v_ok, false) then
    perform app.profile_fail('That offer is no longer available.');
  end if;

  update public.customer_quote_requests
     set status = 'accepted', picked_offer_id = p_offer_id, updated_at = now()
   where id = r.id;

  v_demo := coalesce((r.comparison_json ->> 'demo')::boolean, r.comparison_source in ('qe_test', 'qe_sample', 'qe_reference'));
  v_customer_body := case
    when v_demo then
      'This is a labelled demo. BCovered recorded that you picked ' || coalesce(v_insurer, 'an insurer') ||
      '. It does not bind cover. Reference ' || r.reference || '.'
    else
      coalesce(v_insurer, 'The insurer') || ' will call you to finalise your insurance. Reference ' || r.reference || '.'
  end;
  v_desk_body := case
    when v_demo then
      'A customer picked ' || coalesce(v_insurer, 'an offer') || ' on labelled demo request ' || r.reference || '.'
    else
      'A customer picked ' || coalesce(v_insurer, 'an offer') || ' on request ' || r.reference || '.'
  end;

  v_mb := public.mailbox_provision(auth.uid());
  v_desk := app.ensure_desk_mailbox();
  perform app.desk_put(
    v_mb.id, 'pick-' || r.id::text, 'desk@mail.bcovered.co.za', 'BCovered',
    'You picked ' || coalesce(v_insurer, 'an insurer'),
    v_customer_body,
    'quote', 'pick-' || r.id::text, 'inbox', array[v_mb.address],
    jsonb_build_object('kind', 'pick', 'reference', r.reference, 'action', 'quotes'),
    false
  );
  perform app.desk_put(
    v_desk, 'pick-desk-' || r.id::text, coalesce(v_mb.address, 'customer'),
    'Customer pick', 'Pick Me · ' || r.reference,
    v_desk_body,
    'quote', 'pick-' || r.id::text, 'inbox', array['desk@mail.bcovered.co.za'],
    jsonb_build_object('kind', 'pick', 'reference', r.reference, 'request_id', r.id),
    false
  );

  return jsonb_build_object('ok', true, 'replay', false, 'request_id', r.id, 'offer_id', p_offer_id, 'insurer', v_insurer);
end;
$$;

revoke all on function app.profile_redact_text(text) from public, anon, authenticated;
revoke all on function app.profile_demo_label(text) from public, anon, authenticated;
revoke all on function app.profile_offer_premium(jsonb) from public, anon, authenticated;
revoke all on function app.profile_offer_quoted(jsonb) from public, anon, authenticated;
revoke all on function app.profile_offer_excess(jsonb) from public, anon, authenticated;
revoke all on function app.profile_comparison_offers(jsonb) from public, anon, authenticated;
revoke all on function public.customer_profile_save_ava_quote(jsonb, text, text, text) from public, anon;
grant execute on function public.customer_profile_save_ava_quote(jsonb, text, text, text) to authenticated;
grant execute on function public.customer_profile_get() to authenticated;
grant execute on function public.customer_profile_pick_quote(uuid, text) to authenticated;
