-- Let signed-in staff use /account as a personal customer profile
-- without changing their broker role or workspace membership.

create or replace function app.profile_identity()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_client jsonb;
  v_user public.app_users;
  v_cust public.customers;
  v_person uuid;
  t uuid := 'a0000000-0000-4000-8000-000000000001';
  v_first text;
  v_surname text;
  v_parts text[];
  v_name text;
begin
  if uid is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := public.ensure_client_profile();
  if v_client ->> 'kind' = 'client' and (v_client ->> 'customer_id') is not null then
    return v_client;
  end if;

  select * into v_user from public.app_users where id = uid;
  v_name := coalesce(nullif(trim(v_user.full_name), ''), v_user.email, 'Customer');

  select c.* into v_cust
    from public.customers c
   where lower(c.email) = lower(coalesce(v_user.email, ''))
     and c.data_category = 'live'
   order by exists (
     select 1 from public.customer_persons cp
      where cp.customer_id = c.id and cp.role = 'self' and cp.effective_to is null
   ) desc, c.created_at desc
   limit 1;

  if v_cust.id is null then
    insert into public.customers (
      tenant_id, customer_type, full_name, email, phone, region, status,
      is_synthetic, created_by, data_origin, data_category
    ) values (
      t, 'personal', v_name, v_user.email, null, null, 'prospect',
      false, uid, 'live', 'live'
    )
    returning * into v_cust;
  end if;

  select cp.person_id into v_person
    from public.customer_persons cp
   where cp.customer_id = v_cust.id
     and cp.role = 'self'
     and cp.effective_to is null
     and cp.data_category = coalesce(v_cust.data_category, 'live')
   order by cp.is_primary desc, cp.created_at asc
   limit 1;

  if v_person is null then
    v_parts := regexp_split_to_array(trim(v_name), '\s+');
    v_first := coalesce(nullif(v_parts[1], ''), 'Customer');
    if array_length(v_parts, 1) >= 2 then
      v_surname := array_to_string(v_parts[2:array_length(v_parts, 1)], ' ');
    else
      v_surname := v_first;
    end if;

    insert into public.persons (
      tenant_id, data_category, first_names, surname, preferred_name, is_synthetic
    ) values (
      t, coalesce(v_cust.data_category, 'live'), v_first, v_surname, v_first, false
    )
    returning id into v_person;

    insert into public.customer_persons (
      tenant_id, customer_id, person_id, role, is_primary, data_category
    ) values (
      t, v_cust.id, v_person, 'self', true, coalesce(v_cust.data_category, 'live')
    );
  end if;

  return jsonb_build_object(
    'kind', 'client',
    'user_id', uid,
    'name', v_name,
    'email', v_user.email,
    'customer_id', v_cust.id,
    'person_id', v_person,
    'tenant_id', t,
    'staff', true
  );
end;
$$;

create or replace function app.profile_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select (app.profile_identity() ->> 'person_id')::uuid;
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
            'description', coalesce(nullif(r.notes, ''), r.cover_requested, r.reference),
            'receivedAt', coalesce(r.comparison_at, r.updated_at, r.created_at),
            'status', r.status,
            'releasedQuoteId', r.released_quote_id,
            'offers', coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', o.id,
                'insurer', coalesce(i.name, o.option_label, 'Insurer'),
                'monthlyPremium', coalesce(o.monthly_premium, 0),
                'picked', r.picked_offer_id is not null and r.picked_offer_id = o.id::text
              ) order by o.monthly_premium)
              from public.quote_options o
              left join public.insurers i on i.id = o.insurer_id
             where r.released_quote_id is not null
               and o.quote_id = r.released_quote_id
               and coalesce(o.expires_at, coalesce(r.comparison_at, r.created_at) + make_interval(days => v_days)) > now()
            ), coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', coalesce(e.elem ->> 'id', e.elem ->> 'option_id', e.elem ->> 'insurerID', e.ord::text),
                'insurer', coalesce(e.elem ->> 'insurerName', e.elem ->> 'insurer', e.elem ->> 'name', 'Insurer'),
                'monthlyPremium', coalesce(
                  nullif(e.elem ->> 'monthlyPremium', '')::numeric,
                  nullif(e.elem ->> 'monthly', '')::numeric,
                  nullif(e.elem ->> 'totalPremium', '')::numeric,
                  0
                ),
                'picked', r.picked_offer_id is not null and r.picked_offer_id = coalesce(e.elem ->> 'id', e.elem ->> 'option_id', e.elem ->> 'insurerID', e.ord::text)
              ))
              from jsonb_array_elements(
                case
                  when jsonb_typeof(r.comparison_json -> 'quotes') = 'array' then r.comparison_json -> 'quotes'
                  when jsonb_typeof(r.comparison_json -> 'offers') = 'array' then r.comparison_json -> 'offers'
                  when jsonb_typeof(r.comparison_json) = 'array' then r.comparison_json
                  else '[]'::jsonb
                end
              ) with ordinality as e(elem, ord)
            ), '[]'::jsonb))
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

create or replace function public.customer_profile_save_answers(p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_merged jsonb;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then perform app.profile_fail('Please check the details and try again.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_customer is null then perform app.profile_fail('Open a customer profile to save details.'); end if;

  insert into public.customer_profile_drafts (customer_id, tenant_id, answers)
  values (v_customer, 'a0000000-0000-4000-8000-000000000001', p_answers)
  on conflict (customer_id) do update
    set answers = public.customer_profile_drafts.answers || excluded.answers,
        updated_at = now()
  returning answers into v_merged;

  if v_person is not null and (v_merged ? 'vehicleMake' or v_merged ? 'vehicleYear') then
    if exists (
      select 1 from public.insured_items
       where person_id = v_person and data_category = 'live' and item_type = 'vehicle' and status <> 'removed'
    ) then
      update public.insured_items
         set details = coalesce(details, '{}'::jsonb) || v_merged,
             display_label = coalesce(nullif(trim(concat_ws(' ', v_merged ->> 'vehicleYear', v_merged ->> 'vehicleMake', v_merged ->> 'vehicleModel')), ''), display_label),
             updated_at = now()
       where person_id = v_person and data_category = 'live' and item_type = 'vehicle' and status <> 'removed';
    else
      insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
      values (
        'a0000000-0000-4000-8000-000000000001', 'live', v_person, 'vehicle', 'awaiting_cover',
        trim(concat_ws(' ', v_merged ->> 'vehicleYear', v_merged ->> 'vehicleMake', v_merged ->> 'vehicleModel')),
        v_merged
      );
    end if;
  end if;

  if v_person is not null and v_merged ? 'address' then
    update public.insured_items
       set details = coalesce(details, '{}'::jsonb) || v_merged, updated_at = now()
     where person_id = v_person and data_category = 'live' and item_type in ('contents', 'building') and status <> 'removed';
  end if;

  return v_merged;
end;
$$;

create or replace function public.customer_profile_save_notifications(p_email boolean, p_whatsapp boolean, p_renewal boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  if v_customer is null then perform app.profile_fail('Open a customer profile to save notifications.'); end if;
  insert into public.customer_profile_prefs (customer_id, tenant_id, email_quotes_ready, whatsapp_quotes_ready, renewal_reminder)
  values (v_customer, 'a0000000-0000-4000-8000-000000000001', coalesce(p_email, true), false, false)
  on conflict (customer_id) do update
    set email_quotes_ready = coalesce(p_email, true),
        whatsapp_quotes_ready = false,
        renewal_reminder = false,
        updated_at = now();
  return jsonb_build_object('emailQuotesReady', coalesce(p_email, true), 'whatsappQuotesReady', false, 'renewalReminder', false);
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
      from jsonb_array_elements(
        case
          when jsonb_typeof(r.comparison_json -> 'quotes') = 'array' then r.comparison_json -> 'quotes'
          when jsonb_typeof(r.comparison_json -> 'offers') = 'array' then r.comparison_json -> 'offers'
          when jsonb_typeof(r.comparison_json) = 'array' then r.comparison_json
          else '[]'::jsonb
        end
      ) with ordinality as e(elem, ord)
     where coalesce(e.elem ->> 'id', e.elem ->> 'option_id', e.elem ->> 'insurerID', e.ord::text) = p_offer_id
     limit 1;
  end if;

  if not coalesce(v_ok, false) then
    perform app.profile_fail('That offer is no longer available.');
  end if;

  update public.customer_quote_requests
     set status = 'accepted', picked_offer_id = p_offer_id, updated_at = now()
   where id = r.id;

  v_mb := public.mailbox_provision(auth.uid());
  v_desk := app.ensure_desk_mailbox();
  perform app.desk_put(
    v_mb.id, 'pick-' || r.id::text, 'desk@mail.bcovered.co.za', 'BCovered',
    'You picked ' || coalesce(v_insurer, 'an insurer'),
    coalesce(v_insurer, 'The insurer') || ' will call you to finalise your insurance. Reference ' || r.reference || '.',
    'quote', 'pick-' || r.id::text, 'inbox', array[v_mb.address],
    jsonb_build_object('kind', 'pick', 'reference', r.reference, 'action', 'quotes'),
    false
  );
  perform app.desk_put(
    v_desk, 'pick-desk-' || r.id::text, coalesce(v_mb.address, 'customer'),
    'Customer pick', 'Pick Me · ' || r.reference,
    'A customer picked ' || coalesce(v_insurer, 'an offer') || ' on request ' || r.reference || '.',
    'quote', 'pick-' || r.id::text, 'inbox', array['desk@mail.bcovered.co.za'],
    jsonb_build_object('kind', 'pick', 'reference', r.reference, 'request_id', r.id),
    false
  );

  return jsonb_build_object('ok', true, 'replay', false, 'request_id', r.id, 'offer_id', p_offer_id, 'insurer', v_insurer);
end;
$$;

create or replace function public.customer_profile_prepare_upload(p_file_name text, p_mime text, p_size bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_person uuid;
  v_ext text;
  v_safe text;
  v_path text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_person := (v_client ->> 'person_id')::uuid;
  if v_person is null then perform app.profile_fail('Open a customer profile to upload documents.'); end if;
  if p_size is null or p_size <= 0 or p_size > 10485760 then perform app.profile_fail('Each file must be 10 MB or smaller.'); end if;
  v_ext := lower(regexp_replace(coalesce(p_file_name, ''), '^.*\.', ''));
  if v_ext not in ('pdf', 'jpg', 'jpeg', 'png') then perform app.profile_fail('Use a PDF, JPG or PNG file.'); end if;
  if p_mime is not null and p_mime not in ('application/pdf', 'image/jpeg', 'image/png') then
    perform app.profile_fail('Use a PDF, JPG or PNG file.');
  end if;
  v_safe := regexp_replace(coalesce(p_file_name, 'document'), '[^A-Za-z0-9._-]+', '-', 'g');
  v_path := 'a0000000-0000-4000-8000-000000000001/' || v_person::text || '/profile/' || gen_random_uuid()::text || '-' || left(v_safe, 80);
  return jsonb_build_object('bucket', 'media-docs', 'storage_path', v_path, 'person_id', v_person);
end;
$$;

create or replace function public.customer_profile_register_document(
  p_storage_path text,
  p_file_name text,
  p_mime text,
  p_size bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_ext text;
  v_asset uuid;
  v_doc public.customer_documents;
  v_desk uuid;
  v_kind text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_person is null then perform app.profile_fail('Open a customer profile to upload documents.'); end if;
  if p_storage_path is null or p_storage_path not like ('a0000000-0000-4000-8000-000000000001/' || v_person::text || '/profile/%') then
    perform app.profile_fail('That upload path is not allowed.');
  end if;
  if p_size is null or p_size <= 0 or p_size > 10485760 then perform app.profile_fail('Each file must be 10 MB or smaller.'); end if;
  v_ext := lower(regexp_replace(coalesce(p_file_name, ''), '^.*\.', ''));
  if v_ext not in ('pdf', 'jpg', 'jpeg', 'png') then perform app.profile_fail('Use a PDF, JPG or PNG file.'); end if;
  if not exists (
    select 1 from storage.objects o
     where o.bucket_id = 'media-docs' and o.name = p_storage_path
  ) then
    perform app.profile_fail('The file did not finish uploading. Please try again.');
  end if;

  v_kind := case when v_ext = 'pdf' then 'document' else 'image' end;
  insert into public.media_assets (
    tenant_id, bucket, kind, purpose, file_name, mime_type, file_size, storage_path, owner_table, owner_id, uploaded_by
  ) values (
    'a0000000-0000-4000-8000-000000000001', 'media-docs', v_kind, 'profile_document',
    p_file_name, coalesce(p_mime, 'application/octet-stream'), p_size, p_storage_path, 'persons', v_person, auth.uid()
  ) returning id into v_asset;

  insert into public.customer_documents (
    tenant_id, data_category, person_id, media_asset_id, bucket, storage_path, title, original_filename,
    extension, mime_type, file_size, category, source, status, customer_visible, created_by, issued_at,
    scan_status, retain_until
  ) values (
    'a0000000-0000-4000-8000-000000000001', 'live', v_person, v_asset, 'media-docs', p_storage_path,
    'New document', p_file_name, v_ext, coalesce(p_mime, 'application/octet-stream'), p_size,
    'supporting', 'uploaded', 'issued', true, auth.uid(), now(),
    'unchecked', current_date + app.document_retention_days()
  ) returning * into v_doc;

  v_desk := app.ensure_desk_mailbox();
  perform app.desk_put(
    v_desk, 'doc-' || v_doc.id::text, coalesce((select email from public.app_users where id = auth.uid()), 'customer'),
    'Customer upload', 'Policy document uploaded',
    'A customer uploaded a policy document. Cover is not set yet. Scan status is unchecked.',
    'general', 'doc-' || v_doc.id::text, 'inbox', array['desk@mail.bcovered.co.za'],
    jsonb_build_object('kind', 'document', 'document_id', v_doc.id, 'customer_id', v_customer),
    false
  );

  return jsonb_build_object(
    'id', v_doc.id, 'fileName', v_doc.original_filename, 'sizeBytes', v_doc.file_size,
    'addedAt', v_doc.created_at, 'cover', ''
  );
end;
$$;

revoke all on function app.profile_identity() from public, anon, authenticated;
revoke all on function app.profile_person_id() from public, anon, authenticated;
revoke all on function public.customer_profile_get() from public, anon;
revoke all on function public.customer_profile_save_answers(jsonb) from public, anon;
revoke all on function public.customer_profile_save_notifications(boolean, boolean, boolean) from public, anon;
revoke all on function public.customer_profile_pick_quote(uuid, text) from public, anon;
revoke all on function public.customer_profile_prepare_upload(text, text, bigint) from public, anon;
revoke all on function public.customer_profile_register_document(text, text, text, bigint) from public, anon;
grant execute on function public.customer_profile_get() to authenticated;
grant execute on function public.customer_profile_save_answers(jsonb) to authenticated;
grant execute on function public.customer_profile_save_notifications(boolean, boolean, boolean) to authenticated;
grant execute on function public.customer_profile_pick_quote(uuid, text) to authenticated;
grant execute on function public.customer_profile_prepare_upload(text, text, bigint) to authenticated;
grant execute on function public.customer_profile_register_document(text, text, text, bigint) to authenticated;
