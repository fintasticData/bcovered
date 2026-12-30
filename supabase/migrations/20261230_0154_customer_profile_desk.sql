-- Customer profile drafts, picks, cover closures, notification prefs,
-- customer document upload, shared desk mailbox, classified routing,
-- and audited desk / profile-ops RPCs.

-- ------------------------------------------------------------------ settings
alter table public.website_settings
  add column if not exists quote_valid_days int not null default 30
    check (quote_valid_days between 1 and 90),
  add column if not exists all_in_one_visible boolean not null default true,
  add column if not exists document_retention_days int not null default 365
    check (document_retention_days between 30 and 3650);

alter table public.customer_quote_requests
  add column if not exists picked_offer_id text,
  add column if not exists website_submission_id uuid references public.website_submissions(id);

alter table public.customer_documents
  add column if not exists profile_cover text
    check (profile_cover is null or profile_cover in ('vehicle','contents','building','all-in-one')),
  add column if not exists scan_status text not null default 'unchecked'
    check (scan_status in ('unchecked','clean','blocked')),
  add column if not exists retain_until date;

create index if not exists customer_quote_requests_submission_idx
  on public.customer_quote_requests (website_submission_id)
  where website_submission_id is not null;
create index if not exists customer_quote_requests_customer_idx
  on public.customer_quote_requests (customer_id, data_category, created_at desc);
create index if not exists customer_documents_profile_cover_idx
  on public.customer_documents (person_id, profile_cover)
  where profile_cover is not null;

-- ------------------------------------------------------------------ new tables
create table if not exists public.customer_profile_drafts (
  customer_id uuid primary key references public.customers(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  data_category text not null default 'live' check (data_category in ('sample','live')),
  answers jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_profile_prefs (
  customer_id uuid primary key references public.customers(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  data_category text not null default 'live' check (data_category in ('sample','live')),
  email_quotes_ready boolean not null default true,
  whatsapp_quotes_ready boolean not null default false,
  renewal_reminder boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_cover_closures (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null default 'live' check (data_category in ('sample','live')),
  customer_id uuid not null references public.customers(id) on delete cascade,
  cover text not null check (cover in ('vehicle','contents','building')),
  confirmed_at timestamptz not null default now(),
  confirmed_by uuid references public.app_users(id),
  notes text,
  unique (customer_id, cover, data_category)
);

create index if not exists customer_cover_closures_customer_idx
  on public.customer_cover_closures (customer_id, data_category);

alter table public.customer_profile_drafts enable row level security;
alter table public.customer_profile_prefs enable row level security;
alter table public.customer_cover_closures enable row level security;

revoke all on public.customer_profile_drafts, public.customer_profile_prefs, public.customer_cover_closures
  from anon, authenticated;
grant select on public.customer_profile_drafts, public.customer_profile_prefs, public.customer_cover_closures
  to authenticated;
grant select, insert, update, delete on public.customer_profile_drafts, public.customer_profile_prefs, public.customer_cover_closures
  to service_role;

drop policy if exists customer_profile_drafts_own on public.customer_profile_drafts;
create policy customer_profile_drafts_own on public.customer_profile_drafts
  for select to authenticated
  using (customer_id = (select app.my_customer_id()));
drop policy if exists customer_profile_drafts_admin on public.customer_profile_drafts;
create policy customer_profile_drafts_admin on public.customer_profile_drafts
  for select to authenticated
  using ((select app.website_admin()));

drop policy if exists customer_profile_prefs_own on public.customer_profile_prefs;
create policy customer_profile_prefs_own on public.customer_profile_prefs
  for select to authenticated
  using (customer_id = (select app.my_customer_id()));
drop policy if exists customer_profile_prefs_admin on public.customer_profile_prefs;
create policy customer_profile_prefs_admin on public.customer_profile_prefs
  for select to authenticated
  using ((select app.website_admin()));

drop policy if exists customer_cover_closures_own on public.customer_cover_closures;
create policy customer_cover_closures_own on public.customer_cover_closures
  for select to authenticated
  using (customer_id = (select app.my_customer_id()));
drop policy if exists customer_cover_closures_admin on public.customer_cover_closures;
create policy customer_cover_closures_admin on public.customer_cover_closures
  for select to authenticated
  using ((select app.website_admin()));

-- ------------------------------------------------------------------ mailbox grants
-- Writes stay on SECURITY DEFINER RPCs. Members keep SELECT, filtered by RLS.
revoke insert, update, delete, truncate, references, trigger
  on public.mailbox_instances, public.mailbox_members, public.message_refs
  from anon, authenticated;
revoke all on public.mailbox_instances, public.mailbox_members, public.message_refs from anon;
grant select on public.mailbox_instances, public.mailbox_members, public.message_refs to authenticated;

-- ------------------------------------------------------------------ helpers
create or replace function app.profile_fail(p_msg text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception '%', p_msg using errcode = 'P0001';
end;
$$;

create or replace function app.profile_audit(p_action text, p_table text, p_id uuid, p_after jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_events (
    tenant_id, actor_type, actor_id, action, entity_table, entity_id, after, actor_scope, data_category
  ) values (
    'a0000000-0000-4000-8000-000000000001',
    'user',
    coalesce(auth.uid(), '00000000-0000-4000-8000-000000000000'),
    p_action,
    p_table,
    p_id,
    coalesce(p_after, '{}'::jsonb),
    'tenant',
    'live'
  );
end;
$$;

create or replace function app.quote_valid_days()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select quote_valid_days from public.website_settings
                    where tenant_id = 'a0000000-0000-4000-8000-000000000001'), 30);
$$;

create or replace function app.document_retention_days()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select document_retention_days from public.website_settings
                    where tenant_id = 'a0000000-0000-4000-8000-000000000001'), 365);
$$;

create or replace function app.profile_cover_from_request(p_cover text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_cover is null then 'vehicle'
    when lower(p_cover) in ('vehicle','car','motor','comprehensive','car insurance') then 'vehicle'
    when lower(p_cover) in ('contents','home contents','home contents insurance') then 'contents'
    when lower(p_cover) in ('building','home','building insurance') then 'building'
    when lower(p_cover) in ('all-in-one','all in one') then 'all-in-one'
    when lower(p_cover) like '%content%' then 'contents'
    when lower(p_cover) like '%build%' or lower(p_cover) like '%home%' then 'building'
    else 'vehicle'
  end;
$$;

create or replace function app.profile_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cp.person_id
    from public.customer_persons cp
   where cp.customer_id = app.my_customer_id()
     and cp.data_category = 'live'
     and cp.effective_to is null
   order by cp.is_primary desc, cp.created_at asc
   limit 1;
$$;

create or replace function app.desk_mailbox_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.mailbox_instances
   where kind = 'shared' and address = 'desk@mail.bcovered.co.za' and data_category = 'live'
   limit 1;
$$;

create or replace function app.sync_desk_members()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desk uuid := app.desk_mailbox_id();
begin
  if v_desk is null then
    return;
  end if;
  insert into public.mailbox_members (mailbox_id, user_id, access)
  select v_desk, r.user_id, 'manage'
    from public.site_access_roles r
   where r.role in ('system_owner', 'developer')
  on conflict do nothing;
  delete from public.mailbox_members m
   where m.mailbox_id = v_desk
     and not exists (
       select 1 from public.site_access_roles r
        where r.user_id = m.user_id and r.role in ('system_owner', 'developer')
     );
end;
$$;

create or replace function app.ensure_desk_mailbox()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := app.desk_mailbox_id();
  v_owner uuid;
begin
  if v_id is not null then
    perform app.sync_desk_members();
    return v_id;
  end if;

  select r.user_id into v_owner
    from public.site_access_roles r
   where r.role in ('system_owner', 'developer')
   order by case r.role when 'system_owner' then 0 else 1 end, r.user_id
   limit 1;

  if v_owner is null then
    v_owner := auth.uid();
  end if;
  if v_owner is null then
    perform app.profile_fail('The desk mailbox is not ready yet.');
  end if;

  insert into public.mailbox_instances (tenant_id, owner_id, kind, label, address, data_category)
  values (
    'a0000000-0000-4000-8000-000000000001',
    v_owner,
    'shared',
    'BCovered desk',
    'desk@mail.bcovered.co.za',
    'live'
  )
  returning id into v_id;

  perform app.sync_desk_members();
  return v_id;
end;
$$;

create or replace function app.desk_put(
  p_mailbox uuid,
  p_source text,
  p_from text,
  p_from_name text,
  p_subject text,
  p_body text,
  p_category text,
  p_thread text,
  p_folder text,
  p_to text[],
  p_meta jsonb,
  p_read boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_cat text := case when p_category in ('quote','claim','endorsement','renewal','general') then p_category else 'general' end;
begin
  insert into public.message_refs (
    mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body,
    category, thread_id, folder, sender_user_id, to_addresses, read_at, meta
  ) values (
    p_mailbox,
    'a0000000-0000-4000-8000-000000000001',
    p_source,
    p_from,
    p_from_name,
    left(coalesce(p_subject, ''), 200),
    left(coalesce(p_body, ''), 280),
    p_body,
    v_cat,
    p_thread,
    coalesce(p_folder, 'inbox'),
    auth.uid(),
    coalesce(p_to, '{}'),
    case when p_read then now() end,
    coalesce(p_meta, '{}'::jsonb)
  )
  on conflict (mailbox_id, source_message_id) do update
    set subject = excluded.subject
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function app.customer_mailbox_for_email(p_email text)
returns public.mailbox_instances
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_mb public.mailbox_instances;
begin
  select u.id into v_user
    from public.app_users u
   where lower(u.email) = lower(p_email)
   limit 1;
  if v_user is null then
    return null;
  end if;
  return public.mailbox_provision(v_user);
end;
$$;

create or replace function app.route_website_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desk uuid;
  v_customer uuid;
  v_person uuid;
  v_cover text;
  v_subject text;
  v_body text;
  v_cat text;
  v_mb public.mailbox_instances;
begin
  v_desk := app.ensure_desk_mailbox();
  v_cat := case when new.form_type = 'contact' then 'general' else 'quote' end;
  v_subject := case new.form_type
    when 'car' then 'Car quote request'
    when 'home_contents' then 'Home contents quote request'
    when 'building' then 'Building quote request'
    else 'Website contact'
  end || ' · ' || new.reference;
  v_body := format(
    '%s %s submitted %s.%sEmail: %s%sPhone: %s%sOpen Website admin for the full answers. ID numbers stay off this message.',
    new.first_name, new.surname, replace(new.form_type, '_', ' '),
    E'\n', new.email, E'\n', new.phone, E'\n'
  );

  perform app.desk_put(
    v_desk, 'web-' || new.id::text, coalesce(new.email, 'website@bcovered.local'),
    trim(new.first_name || ' ' || new.surname), v_subject, v_body, v_cat,
    'web-' || new.id::text, 'inbox', array['desk@mail.bcovered.co.za'],
    jsonb_build_object('kind', 'website_submission', 'form', new.form_type, 'reference', new.reference, 'submission_id', new.id),
    false
  );

  if new.form_type in ('car', 'home_contents', 'building') then
    select u.customer_id into v_customer
      from public.app_users u
     where lower(u.email) = lower(new.email)
       and u.customer_id is not null
     limit 1;
    if v_customer is not null then
      select cp.person_id into v_person
        from public.customer_persons cp
       where cp.customer_id = v_customer and cp.data_category = 'live' and cp.effective_to is null
       order by cp.is_primary desc
       limit 1;
      v_cover := case new.form_type
        when 'car' then 'Car Insurance'
        when 'home_contents' then 'Home Contents Insurance'
        else 'Building Insurance'
      end;
      if v_person is not null then
        insert into public.customer_quote_requests (
          tenant_id, data_category, person_id, customer_id, reference, status, cover_requested,
          item_ids, notes, idempotency_key, website_submission_id
        ) values (
          new.tenant_id, 'live', v_person, v_customer, new.reference, 'submitted', v_cover,
          '{}', 'Website ' || replace(new.form_type, '_', ' ') || ' quote request.',
          'website:' || new.idempotency_key, new.id
        )
        on conflict (tenant_id, data_category, idempotency_key) do nothing;
      end if;

      v_mb := app.customer_mailbox_for_email(new.email);
      if v_mb.id is not null then
        perform app.desk_put(
          v_mb.id, 'web-ack-' || new.id::text, 'desk@mail.bcovered.co.za', 'BCovered',
          'We have your quote request',
          'We received your ' || replace(new.form_type, '_', ' ') || ' details. Reference ' || new.reference ||
            '. Quotes stay valid for 30 days once they are ready. We will write here when you can compare them.',
          'quote', 'web-' || new.id::text, 'inbox', array[v_mb.address],
          jsonb_build_object('kind', 'quote_ack', 'reference', new.reference, 'action', 'quotes'),
          false
        );
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists website_submissions_desk on public.website_submissions;
create trigger website_submissions_desk
  after insert on public.website_submissions
  for each row execute function app.route_website_submission();

create or replace function app.route_privacy_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desk uuid;
begin
  v_desk := app.ensure_desk_mailbox();
  perform app.desk_put(
    v_desk, 'privacy-' || new.id::text, coalesce(new.contact, 'privacy@bcovered.local'),
    'Privacy request', 'Privacy request · ' || coalesce(new.reference, new.id::text),
    'A privacy request was logged. Handle it in Website admin. Do not copy identity documents into mail.',
    'general', 'privacy-' || new.id::text, 'inbox', array['desk@mail.bcovered.co.za'],
    jsonb_build_object('kind', 'privacy', 'reference', new.reference, 'privacy_id', new.id),
    false
  );
  return new;
end;
$$;

drop trigger if exists privacy_requests_desk on public.privacy_requests;
create trigger privacy_requests_desk
  after insert on public.privacy_requests
  for each row execute function app.route_privacy_request();

-- ------------------------------------------------------------------ desk RPCs
create or replace function public.ensure_desk_mailbox()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_row public.mailbox_instances;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.website_admin() then perform app.profile_fail('Desk mail is only for website admins.'); end if;
  v_id := app.ensure_desk_mailbox();
  select * into v_row from public.mailbox_instances where id = v_id;
  perform app.profile_audit('desk.ensure', 'mailbox_instances', v_id, jsonb_build_object('address', v_row.address));
  return jsonb_build_object('id', v_row.id, 'address', v_row.address, 'label', v_row.label);
end;
$$;

create or replace function public.desk_open_message(p_message_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desk uuid;
  r public.message_refs;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.website_admin() then perform app.profile_fail('Desk mail is only for website admins.'); end if;
  v_desk := app.ensure_desk_mailbox();
  select * into r from public.message_refs where id = p_message_id and mailbox_id = v_desk;
  if r.id is null then perform app.profile_fail('That desk message is not available.'); end if;
  update public.message_refs set read_at = coalesce(read_at, now()) where id = r.id;
  perform app.profile_audit(
    'desk.open', 'message_refs', r.id,
    jsonb_build_object('subject', r.subject, 'kind', r.meta ->> 'kind', 'reference', r.meta ->> 'reference')
  );
  return jsonb_build_object(
    'id', r.id, 'folder', r.folder, 'from_address', r.from_address, 'from_name', r.from_name,
    'to_addresses', r.to_addresses, 'subject', r.subject, 'snippet', r.snippet, 'body', r.body,
    'category', r.category, 'thread_id', r.thread_id, 'received_at', r.received_at,
    'read_at', coalesce(r.read_at, now()), 'meta', r.meta
  );
end;
$$;

create or replace function public.desk_send(
  p_to text[],
  p_subject text,
  p_body text,
  p_category text default 'general',
  p_thread text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desk public.mailbox_instances;
  recipients text[];
  addr text;
  v_mb public.mailbox_instances;
  src text := 'desk-' || gen_random_uuid()::text;
  thread text;
  delivered int := 0;
  v_cat text := coalesce(nullif(p_category, ''), 'general');
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.website_admin() then perform app.profile_fail('Desk mail is only for website admins.'); end if;
  select * into v_desk from public.mailbox_instances where id = app.ensure_desk_mailbox();

  select coalesce(array_agg(distinct lower(trim(a))), '{}')
    into recipients
    from unnest(coalesce(p_to, '{}')) a
   where trim(a) <> '';
  if cardinality(recipients) = 0 then perform app.profile_fail('Add at least one recipient.'); end if;
  if length(trim(coalesce(p_subject, ''))) = 0 then perform app.profile_fail('Add a subject.'); end if;
  if length(trim(coalesce(p_body, ''))) = 0 then perform app.profile_fail('Write a message before sending.'); end if;
  if length(p_subject) > 200 or length(p_body) > 10000 then perform app.profile_fail('Subject or message is too long.'); end if;

  thread := coalesce(nullif(p_thread, ''), 'thread-' || src);

  foreach addr in array recipients loop
    select * into v_mb from public.mailbox_instances i
     where i.address = addr and i.kind = 'provisioned'
     limit 1;
    if v_mb.id is null then
      -- Visitor with no login: keep the reply on the desk thread only.
      continue;
    end if;
    perform app.desk_put(
      v_mb.id, src, v_desk.address, v_desk.label, p_subject, p_body, v_cat, thread, 'inbox',
      recipients, jsonb_build_object('kind', 'desk_reply', 'internal', true), false
    );
    delivered := delivered + 1;
  end loop;

  perform app.desk_put(
    v_desk.id, src || '-sent', v_desk.address, v_desk.label, p_subject, p_body, v_cat, thread, 'sent',
    recipients, jsonb_build_object('kind', 'desk_sent', 'internal', true), true
  );

  perform app.profile_audit(
    'desk.send', 'mailbox_instances', v_desk.id,
    jsonb_build_object('delivered', delivered, 'to_count', cardinality(recipients), 'subject', left(p_subject, 80))
  );
  return jsonb_build_object('source_message_id', src, 'delivered', delivered, 'to', recipients);
end;
$$;

-- ------------------------------------------------------------------ profile RPCs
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
  v_client := public.ensure_client_profile();
  if v_client ->> 'kind' is distinct from 'client' then
    -- Brokers still get a profile shell from their login identity.
    select * into v_user from public.app_users where id = uid;
    return jsonb_build_object(
      'customer', jsonb_build_object(
        'firstName', split_part(coalesce(v_user.full_name, 'there'), ' ', 1),
        'fullName', coalesce(v_user.full_name, ''),
        'loginEmail', coalesce(v_user.email, ''),
        'role', v_user.role
      ),
      'messages', '[]'::jsonb,
      'answers', '{}'::jsonb,
      'quotes', '[]'::jsonb,
      'pending', '[]'::jsonb,
      'documents', '[]'::jsonb,
      'notifications', jsonb_build_object('emailQuotesReady', true, 'whatsappQuotesReady', false, 'renewalReminder', false),
      'closedCovers', '[]'::jsonb,
      'petSteps', jsonb_build_object('details', false, 'documents', false, 'quote', false, 'picked', false, 'closed', false),
      'trackerSteps', jsonb_build_object('details', false, 'documents', false, 'quote', false, 'picked', false, 'closed', false),
      'quoteValidDays', v_days,
      'allInOneVisible', true,
      'broker', true
    );
  end if;

  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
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
    'broker', false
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
  v_client := public.ensure_client_profile();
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
  v_client := public.ensure_client_profile();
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
  v_client := public.ensure_client_profile();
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
  v_client := public.ensure_client_profile();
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
  v_client := public.ensure_client_profile();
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

create or replace function public.customer_profile_set_document_cover(p_document_id uuid, p_cover text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := app.profile_person_id();
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_cover is not null and p_cover <> '' and p_cover not in ('vehicle','contents','building','all-in-one') then
    perform app.profile_fail('Choose what the document covers.');
  end if;
  update public.customer_documents
     set profile_cover = nullif(p_cover, ''),
         title = case
           when nullif(p_cover, '') is null then 'New document'
           when p_cover = 'all-in-one' then 'All-in-one policy'
           when p_cover = 'vehicle' then 'Vehicle policy'
           when p_cover = 'contents' then 'Home contents policy'
           else 'Building policy'
         end,
         updated_at = now()
   where id = p_document_id
     and person_id = v_person
     and customer_visible
     and source = 'uploaded';
  if not found then perform app.profile_fail('That document is not on your profile.'); end if;
end;
$$;

create or replace function public.customer_profile_remove_document(p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := app.profile_person_id();
  d public.customer_documents;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  select * into d from public.customer_documents
   where id = p_document_id and person_id = v_person and source = 'uploaded';
  if d.id is null then perform app.profile_fail('That document is not on your profile.'); end if;
  delete from public.customer_documents where id = d.id;
  delete from public.media_assets where id = d.media_asset_id;
  delete from storage.objects where bucket_id = 'media-docs' and name = d.storage_path;
end;
$$;

create or replace function public.profile_ops_get()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.website_admin() then perform app.profile_fail('Profile records are only for website admins.'); end if;
  perform app.profile_audit('profile_ops.open', 'website_settings', 'a0000000-0000-4000-8000-000000000001', '{}'::jsonb);

  return jsonb_build_object(
    'settings', (
      select jsonb_build_object(
        'quoteValidDays', quote_valid_days,
        'allInOneVisible', all_in_one_visible,
        'documentRetentionDays', document_retention_days
      ) from public.website_settings where tenant_id = 'a0000000-0000-4000-8000-000000000001'
    ),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'reference', r.reference, 'status', r.status, 'cover', r.cover_requested,
        'customerId', r.customer_id, 'createdAt', r.created_at, 'pickedOfferId', r.picked_offer_id,
        'releasedQuoteId', r.released_quote_id, 'submissionId', r.website_submission_id
      ) order by r.created_at desc)
      from public.customer_quote_requests r
      where r.data_category = 'live'
    ), '[]'::jsonb),
    'submissions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'reference', s.reference, 'form', s.form_type, 'status', s.status,
        'name', s.first_name || ' ' || s.surname, 'email', s.email, 'createdAt', s.created_at
      ) order by s.created_at desc)
      from public.website_submissions s
    ), '[]'::jsonb),
    'picks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'reference', r.reference, 'cover', r.cover_requested,
        'pickedOfferId', r.picked_offer_id, 'updatedAt', r.updated_at
      ) order by r.updated_at desc)
      from public.customer_quote_requests r
      where r.data_category = 'live' and r.status = 'accepted'
    ), '[]'::jsonb),
    'closures', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'customerId', c.customer_id, 'cover', c.cover, 'confirmedAt', c.confirmed_at, 'notes', c.notes
      ) order by c.confirmed_at desc)
      from public.customer_cover_closures c
    ), '[]'::jsonb),
    'policies', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'customerId', p.customer_id, 'coverType', p.cover_type, 'status', p.status,
        'origin', p.origin, 'policyNumber', p.policy_number
      ) order by p.policy_number)
      from public.policies p
      where p.data_category = 'live' and p.cover_type in ('motor','contents','home')
    ), '[]'::jsonb),
    'documents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'fileName', d.original_filename, 'cover', d.profile_cover, 'scanStatus', d.scan_status,
        'retainUntil', d.retain_until, 'createdAt', d.created_at, 'personId', d.person_id
      ) order by d.created_at desc)
      from public.customer_documents d
      where d.data_category = 'live' and d.source = 'uploaded'
    ), '[]'::jsonb),
    'vehicles', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'make', v.make, 'model', v.model, 'variant', v.variant, 'yearFrom', v.year_from, 'yearTo', v.year_to, 'active', v.active) order by v.make, v.model)
      from public.vehicle_catalogue v
    ), '[]'::jsonb),
    'suburbs', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'postalCode', s.postal_code, 'suburb', s.suburb, 'city', s.city, 'active', s.active) order by s.postal_code, s.suburb)
      from public.suburb_catalogue s
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.profile_ops_save_settings(p_days int, p_all_in_one boolean, p_retention int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.website_admin() then perform app.profile_fail('Profile records are only for website admins.'); end if;
  update public.website_settings
     set quote_valid_days = greatest(1, least(coalesce(p_days, 30), 90)),
         all_in_one_visible = coalesce(p_all_in_one, true),
         document_retention_days = greatest(30, least(coalesce(p_retention, 365), 3650)),
         updated_at = now()
   where tenant_id = 'a0000000-0000-4000-8000-000000000001';
  perform app.profile_audit('profile_ops.settings', 'website_settings', 'a0000000-0000-4000-8000-000000000001',
    jsonb_build_object('quoteValidDays', p_days, 'allInOneVisible', p_all_in_one, 'documentRetentionDays', p_retention));
  return public.profile_ops_get() -> 'settings';
end;
$$;

create or replace function public.profile_ops_confirm_cover(p_customer_id uuid, p_cover text, p_notes text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.website_admin() then perform app.profile_fail('Profile records are only for website admins.'); end if;
  if p_cover not in ('vehicle','contents','building') then perform app.profile_fail('Choose vehicle, contents or building.'); end if;
  insert into public.customer_cover_closures (tenant_id, customer_id, cover, confirmed_by, notes)
  values ('a0000000-0000-4000-8000-000000000001', p_customer_id, p_cover, auth.uid(), p_notes)
  on conflict (customer_id, cover, data_category) do update
    set confirmed_at = now(), confirmed_by = auth.uid(), notes = excluded.notes
  returning id into v_id;
  perform app.profile_audit('profile_ops.confirm_cover', 'customer_cover_closures', v_id,
    jsonb_build_object('customerId', p_customer_id, 'cover', p_cover));
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.profile_ops_link_submission(p_submission_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.website_submissions;
  v_customer uuid;
  v_person uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.website_admin() then perform app.profile_fail('Profile records are only for website admins.'); end if;
  select * into s from public.website_submissions where id = p_submission_id;
  if s.id is null then perform app.profile_fail('That submission was not found.'); end if;
  select u.customer_id into v_customer from public.app_users u where lower(u.email) = lower(s.email) and u.customer_id is not null limit 1;
  if v_customer is null then perform app.profile_fail('No signed-in customer uses that email yet.'); end if;
  select cp.person_id into v_person from public.customer_persons cp
   where cp.customer_id = v_customer and cp.data_category = 'live' and cp.effective_to is null
   order by cp.is_primary desc limit 1;
  if v_person is null then perform app.profile_fail('That customer has no person record yet.'); end if;
  insert into public.customer_quote_requests (
    tenant_id, data_category, person_id, customer_id, reference, status, cover_requested,
    item_ids, notes, idempotency_key, website_submission_id
  ) values (
    s.tenant_id, 'live', v_person, v_customer, s.reference, 'submitted',
    case s.form_type when 'car' then 'Car Insurance' when 'home_contents' then 'Home Contents Insurance' when 'building' then 'Building Insurance' else s.form_type end,
    '{}', 'Linked from website submission.', 'website:' || s.idempotency_key, s.id
  )
  on conflict (tenant_id, data_category, idempotency_key) do update
    set website_submission_id = excluded.website_submission_id, customer_id = excluded.customer_id;
  perform app.profile_audit('profile_ops.link_submission', 'website_submissions', s.id, jsonb_build_object('customerId', v_customer));
  return jsonb_build_object('ok', true, 'customerId', v_customer);
end;
$$;

-- Seed the desk if a website admin already exists. No generated IDs are hardcoded.
do $$
begin
  if exists (select 1 from public.site_access_roles where role in ('system_owner', 'developer')) then
    perform app.ensure_desk_mailbox();
  end if;
end;
$$;

-- ------------------------------------------------------------------ grants
revoke all on function app.profile_fail(text) from public, anon, authenticated;
revoke all on function app.profile_audit(text, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function app.quote_valid_days() from public, anon, authenticated;
revoke all on function app.document_retention_days() from public, anon, authenticated;
revoke all on function app.profile_cover_from_request(text) from public, anon, authenticated;
revoke all on function app.profile_person_id() from public, anon, authenticated;
revoke all on function app.desk_mailbox_id() from public, anon, authenticated;
revoke all on function app.sync_desk_members() from public, anon, authenticated;
revoke all on function app.ensure_desk_mailbox() from public, anon, authenticated;
revoke all on function app.desk_put(uuid, text, text, text, text, text, text, text, text, text[], jsonb, boolean) from public, anon, authenticated;
revoke all on function app.customer_mailbox_for_email(text) from public, anon, authenticated;
revoke all on function app.route_website_submission() from public, anon, authenticated;
revoke all on function app.route_privacy_request() from public, anon, authenticated;

revoke all on function public.ensure_desk_mailbox() from public, anon;
revoke all on function public.desk_open_message(uuid) from public, anon;
revoke all on function public.desk_send(text[], text, text, text, text) from public, anon;
revoke all on function public.customer_profile_get() from public, anon;
revoke all on function public.customer_profile_save_answers(jsonb) from public, anon;
revoke all on function public.customer_profile_save_notifications(boolean, boolean, boolean) from public, anon;
revoke all on function public.customer_profile_pick_quote(uuid, text) from public, anon;
revoke all on function public.customer_profile_prepare_upload(text, text, bigint) from public, anon;
revoke all on function public.customer_profile_register_document(text, text, text, bigint) from public, anon;
revoke all on function public.customer_profile_set_document_cover(uuid, text) from public, anon;
revoke all on function public.customer_profile_remove_document(uuid) from public, anon;
revoke all on function public.profile_ops_get() from public, anon;
revoke all on function public.profile_ops_save_settings(int, boolean, int) from public, anon;
revoke all on function public.profile_ops_confirm_cover(uuid, text, text) from public, anon;
revoke all on function public.profile_ops_link_submission(uuid) from public, anon;

grant execute on function public.ensure_desk_mailbox() to authenticated;
grant execute on function public.desk_open_message(uuid) to authenticated;
grant execute on function public.desk_send(text[], text, text, text, text) to authenticated;
grant execute on function public.customer_profile_get() to authenticated;
grant execute on function public.customer_profile_save_answers(jsonb) to authenticated;
grant execute on function public.customer_profile_save_notifications(boolean, boolean, boolean) to authenticated;
grant execute on function public.customer_profile_pick_quote(uuid, text) to authenticated;
grant execute on function public.customer_profile_prepare_upload(text, text, bigint) to authenticated;
grant execute on function public.customer_profile_register_document(text, text, text, bigint) to authenticated;
grant execute on function public.customer_profile_set_document_cover(uuid, text) to authenticated;
grant execute on function public.customer_profile_remove_document(uuid) to authenticated;
grant execute on function public.profile_ops_get() to authenticated;
grant execute on function public.profile_ops_save_settings(int, boolean, int) to authenticated;
grant execute on function public.profile_ops_confirm_cover(uuid, text, text) to authenticated;
grant execute on function public.profile_ops_link_submission(uuid) to authenticated;
