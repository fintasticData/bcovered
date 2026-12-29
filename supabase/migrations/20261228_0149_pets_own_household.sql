-- B-Covered Pets: every signed-in user manages their own live pet household.
-- Staff logins get a separate pet account so their role and workspace stay unchanged.

begin;

create table if not exists public.pet_accounts (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  tenant_id uuid not null references public.organisations(id),
  data_category text not null default 'live' check (data_category = 'live'),
  customer_id uuid not null unique,
  created_at timestamptz not null default now(),
  foreign key (customer_id, data_category) references public.customers(id, data_category) on delete cascade
);
create index if not exists pet_accounts_tenant_idx on public.pet_accounts (tenant_id);
alter table public.pet_accounts enable row level security;
revoke all on public.pet_accounts from anon, authenticated;
grant select on public.pet_accounts to authenticated;
drop policy if exists pet_accounts_read on public.pet_accounts;
create policy pet_accounts_read on public.pet_accounts for select to authenticated using (user_id = (select auth.uid()));

create or replace function app.pet_customer_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select c.id from public.customers c where c.id = app.my_customer_id() and c.data_category = 'live'),
    (select a.customer_id from public.pet_accounts a where a.user_id = auth.uid())
  );
$$;

create or replace function app.pet_ensure_account()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  u public.app_users;
  c public.customers;
  v_email text;
  v_name text;
  v_parts text[];
  v_person uuid;
  v_tenant uuid;
begin
  if uid is null then
    raise exception using message = 'forbidden', detail = 'Log in to manage your pets.', errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('pet_account:' || uid::text, 0));

  select a.email, coalesce(nullif(trim(a.raw_user_meta_data ->> 'full_name'), ''), a.email) into v_email, v_name
    from auth.users a where a.id = uid;
  if v_email ~* '\.demo$' then
    raise exception using message = 'forbidden', detail = 'Log in with your own account to manage pets.', errcode = '42501';
  end if;

  select * into u from public.app_users x where x.id = uid;
  if u.id is null or (u.customer_id is null and not exists (
      select 1 from public.organisation_memberships m where m.user_id = uid and m.status = 'active')
      and coalesce(u.role, 'customer') in ('customer', 'visitor')) then
    perform public.ensure_client_profile();
    select * into u from public.app_users x where x.id = uid;
  end if;
  v_name := coalesce(nullif(trim(u.full_name), ''), v_name, 'Customer');

  select * into c from public.customers x where x.id = app.pet_customer_id();
  if c.id is null then
    v_tenant := coalesce(app.tenant_id(), 'a0000000-0000-4000-8000-000000000001'::uuid);
    insert into public.customers (tenant_id, customer_type, full_name, email, status, is_synthetic, created_by,
      data_origin, data_category, source_system, source_ref)
    values (v_tenant, 'personal', v_name, coalesce(u.email, v_email), 'prospect', false, uid,
      'live', 'live', 'pets', uid::text)
    on conflict (tenant_id, source_system, source_ref) where source_ref is not null do update set updated_at = now()
    returning * into c;
    insert into public.pet_accounts (user_id, tenant_id, customer_id) values (uid, c.tenant_id, c.id)
    on conflict (user_id) do update set customer_id = excluded.customer_id, tenant_id = excluded.tenant_id;
  end if;

  if not exists (select 1 from public.customer_persons cp
                  where cp.customer_id = c.id and cp.data_category = 'live' and cp.effective_to is null) then
    v_parts := regexp_split_to_array(trim(v_name), '\s+');
    insert into public.persons (tenant_id, data_category, first_names, surname, preferred_name, is_synthetic)
    values (c.tenant_id, 'live', v_parts[1],
      case when array_length(v_parts, 1) >= 2 then array_to_string(v_parts[2:], ' ') else v_parts[1] end,
      v_parts[1], false)
    returning id into v_person;
    insert into public.customer_persons (tenant_id, customer_id, person_id, role, is_primary, data_category)
    values (c.tenant_id, c.id, v_person, 'self', true, 'live');
  end if;
  return c.id;
end;
$$;

create or replace function app.pet_ctx(p_category text)
returns table (tenant_id uuid, data_category text, customer_id uuid, person_id uuid, member_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.customers;
  pid uuid;
begin
  if auth.uid() is null then
    raise exception using message = 'forbidden', detail = 'Log in to manage your pets.', errcode = '42501';
  end if;
  if p_category is distinct from 'live' then
    raise exception using message = 'forbidden', detail = 'Pets are managed in your own live account.', errcode = '42501';
  end if;
  select * into c from public.customers cu where cu.id = app.pet_customer_id();
  if c.id is null then
    raise exception using message = 'not_found', detail = 'Add a pet first.', errcode = 'P0002';
  end if;
  select cp.person_id into pid from public.customer_persons cp
   where cp.customer_id = c.id and cp.data_category = c.data_category and cp.effective_to is null
   order by (cp.role = 'self') desc, cp.is_primary desc, cp.created_at
   limit 1;
  if pid is null then
    raise exception using message = 'not_found', detail = 'Add a pet first.', errcode = 'P0002';
  end if;
  return query select c.tenant_id, c.data_category, c.id, pid,
    coalesce(c.assigned_member_id, (select p.assigned_member_id from public.persons p where p.id = pid));
end;
$$;

create or replace function app.pet_can_read(p_pet uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pets p
    where p.id = p_pet
      and (
        p.customer_id = app.pet_customer_id()
        or (p.tenant_id = app.tenant_id() and (
          exists (
            select 1 from public.pet_owners o
            where o.pet_id = p.id and o.customer_id = app.pet_customer_id() and o.effective_to is null
          )
          or (app.is_staff() and (not app.book_restricted() or app.can_see_customer(p.customer_id)))
        ))
      )
  );
$$;

create or replace function app.pet_my_household()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.customers;
  u public.app_users;
begin
  if auth.uid() is null then
    return null;
  end if;
  select * into c from public.customers cu where cu.id = app.pet_customer_id();
  if c.id is not null and exists (
    select 1 from public.customer_persons cp
     where cp.customer_id = c.id and cp.data_category = c.data_category and cp.effective_to is null
  ) then
    return app.pet_household('live');
  end if;
  select * into u from public.app_users x where x.id = auth.uid();
  return jsonb_build_object(
    'data_category', 'live',
    'tenant_id', coalesce(c.tenant_id, app.tenant_id(), 'a0000000-0000-4000-8000-000000000001'::uuid),
    'customer', jsonb_build_object('id', c.id,
      'full_name', coalesce(c.full_name, nullif(trim(u.full_name), ''), (select a.email from auth.users a where a.id = auth.uid())),
      'email', coalesce(c.email, u.email, (select a.email from auth.users a where a.id = auth.uid())),
      'phone', c.phone, 'region', c.region),
    'broker', null,
    'pets', '[]'::jsonb
  );
end;
$$;

-- Read model ----------------------------------------------------------------------
create or replace function app.pet_json(p public.pets)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_policy jsonb;
  v_claims jsonb;
  v_quotes jsonb;
  v_paid numeric;
  d jsonb := p.attributes -> 'declared_cover';
begin
  select jsonb_build_object(
      'id', po.id, 'reference', po.reference, 'policy_number', po.policy_number, 'status', po.status,
      'source', po.source, 'origin', po.origin, 'insurer_name', i.name, 'product_name', pr.name,
      'tier', r.tier, 'product_rule_id', r.id,
      'monthly_premium', coalesce((vi.item_terms ->> 'monthly_premium')::numeric, po.premium_amount),
      'annual_limit', coalesce((vi.item_terms ->> 'annual_limit')::numeric, r.annual_limit),
      'per_incident_limit', coalesce((vi.item_terms ->> 'per_incident_limit')::numeric, r.per_incident_limit),
      'excess_rule', coalesce(vi.item_terms -> 'excess_rule', r.excess_rule),
      'reimbursement_pct', coalesce((vi.item_terms ->> 'reimbursement_pct')::numeric, r.reimbursement_pct),
      'inception_date', po.inception_date, 'renewal_date', po.renewal_date,
      'is_simulated', false, 'editable', false
    ) into v_policy
    from public.policy_version_items vi
    join public.policy_versions v on v.id = vi.policy_version_id and v.superseded_at is null
    join public.policies po on po.id = v.policy_id
    join public.insurers i on i.id = po.provider_id
    left join public.product_versions pv on pv.id = po.product_version_id
    left join public.products pr on pr.id = pv.product_id
    left join public.pet_product_rules r on r.product_version_id = po.product_version_id
      and r.tenant_id = po.tenant_id and r.data_category = po.data_category
   where vi.insured_item_id = p.insured_item_id and po.tenant_id = p.tenant_id and po.data_category = p.data_category
   order by case po.status when 'in_force' then 0 when 'reinstated' then 0 when 'accepted' then 1
              when 'underwriting' then 2 when 'application_submitted' then 3 when 'proposed' then 4 else 9 end,
            po.created_at desc
   limit 1;

  if v_policy is not null then
    select coalesce(sum(case when t.txn_type = 'payment' then t.amount else -t.amount end), 0) into v_paid
      from public.claim_transactions t join public.claims c on c.id = t.claim_id
     where c.policy_id = (v_policy ->> 'id')::uuid and t.status = 'confirmed'
       and exists (select 1 from public.claim_affected_items a where a.claim_id = c.id and a.insured_item_id = p.insured_item_id);
    v_policy := v_policy || jsonb_build_object(
      'benefits_used', v_paid,
      'remaining_benefits', case when v_policy ->> 'source' = 'verified' and v_policy ->> 'status' in ('in_force', 'reinstated')
        and v_policy ->> 'annual_limit' is not null
        then greatest((v_policy ->> 'annual_limit')::numeric - v_paid, 0) end);
  elsif jsonb_typeof(d) = 'object' then
    v_policy := jsonb_build_object(
      'id', p.id, 'reference', coalesce(d ->> 'policy_number', 'Added by you'), 'policy_number', d ->> 'policy_number',
      'status', 'in_force', 'source', 'declared', 'origin', 'existing_declared',
      'insurer_name', d ->> 'insurer_name', 'product_name', d ->> 'product_name', 'tier', d ->> 'tier', 'product_rule_id', null,
      'monthly_premium', d -> 'monthly_premium', 'annual_limit', d -> 'annual_limit', 'per_incident_limit', d -> 'per_incident_limit',
      'excess_rule', case when d ->> 'excess' is not null then jsonb_build_object('kind', 'fixed', 'amount', d -> 'excess') end,
      'reimbursement_pct', d -> 'reimbursement_pct', 'inception_date', d ->> 'inception_date', 'renewal_date', d ->> 'renewal_date',
      'is_simulated', false, 'editable', true, 'benefits_used', null, 'remaining_benefits', null);
  end if;

  select coalesce(jsonb_agg(x.item order by x.at desc), '[]'::jsonb) into v_claims from (
    select c.incident_at as at, jsonb_build_object(
      'id', c.id, 'reference', c.reference, 'status', c.status, 'incident_type', c.incident_type,
      'incident_at', c.incident_at, 'description', c.description, 'amount_claimed', c.amount_claimed,
      'settlement_amount', c.settlement_amount, 'decision', c.decision, 'next_action', c.next_action,
      'evidence', coalesce((select jsonb_agg(jsonb_build_object('label', e.label, 'status', e.status) order by e.label)
        from public.claim_evidence_requirements e where e.claim_id = c.id), '[]'::jsonb)
    ) as item
    from public.claims c
   where c.tenant_id = p.tenant_id and c.data_category = p.data_category
     and exists (select 1 from public.claim_affected_items a where a.claim_id = c.id and a.insured_item_id = p.insured_item_id)
    union all
    select (s.details ->> 'incident_at')::timestamptz, jsonb_build_object(
      'id', s.id, 'reference', s.reference, 'status', s.status, 'incident_type', s.details ->> 'incident_type',
      'incident_at', s.details ->> 'incident_at', 'description', s.details ->> 'message', 'amount_claimed', s.details -> 'amount_claimed',
      'settlement_amount', null, 'decision', null, 'next_action', s.next_action, 'evidence', '[]'::jsonb,
      'withdrawable', s.status in ('received', 'with_concierge', 'action_needed'))
    from public.concierge_requests s
   where s.customer_id = p.customer_id and s.data_category = p.data_category and s.insured_item_id = p.insured_item_id
     and s.details ? 'pet_claim' and s.status <> 'withdrawn'
  ) x;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id, 'reference', q.reference, 'status', q.status, 'cover_requested', q.cover_requested,
      'created_at', q.created_at, 'notes', q.notes, 'comparison', q.comparison_json
    ) order by q.created_at desc), '[]'::jsonb) into v_quotes
    from public.customer_quote_requests q
   where q.customer_id = p.customer_id and q.data_category = p.data_category and p.insured_item_id = any (q.item_ids)
     and q.status <> 'withdrawn';

  return to_jsonb(p) || jsonb_build_object(
    'policy', v_policy,
    'claims', v_claims,
    'quotes', v_quotes,
    'vaccinations', coalesce((select jsonb_agg(to_jsonb(x) order by x.next_due_on nulls last) from public.pet_vaccinations x where x.pet_id = p.id), '[]'::jsonb),
    'medical', coalesce((select jsonb_agg(to_jsonb(x) order by x.occurred_on desc nulls last) from public.pet_medical_history x where x.pet_id = p.id and x.archived_at is null), '[]'::jsonb),
    'reminders', coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from public.pet_reminders x where x.pet_id = p.id and x.status <> 'cancelled'), '[]'::jsonb),
    'vets', coalesce((select jsonb_agg(to_jsonb(x) order by x.is_preferred desc, x.created_at) from public.pet_vets x where x.pet_id = p.id), '[]'::jsonb),
    'owners', coalesce((select jsonb_agg(jsonb_build_object('relationship', o.relationship, 'is_primary', o.is_primary,
        'name', coalesce(nullif(trim(coalesce(pe.first_names, '') || ' ' || coalesce(pe.surname, '')), ''), cu.full_name)))
      from public.pet_owners o join public.customers cu on cu.id = o.customer_id left join public.persons pe on pe.id = o.person_id
      where o.pet_id = p.id and o.effective_to is null), '[]'::jsonb),
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d2.id, 'title', d2.title, 'category', d2.category,
        'mime_type', d2.mime_type, 'file_size', d2.file_size, 'bucket', d2.bucket, 'storage_path', d2.storage_path,
        'created_at', d2.created_at) order by d2.created_at desc)
      from public.customer_documents d2 where d2.pet_id = p.id and d2.customer_visible), '[]'::jsonb),
    'activity', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'body', a.body, 'at', a.occurred_at) order by a.occurred_at desc)
      from (select * from public.client_interactions ci
             where ci.tenant_id = p.tenant_id and ci.data_category = p.data_category
               and ci.subject_table = 'pets' and ci.subject_id = p.id and ci.direction <> 'internal'
             order by ci.occurred_at desc limit 30) a), '[]'::jsonb),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'reference', s.reference, 'kind', s.request_kind,
        'title', s.title, 'status', s.status, 'next_action', s.next_action, 'details', s.details, 'created_at', s.created_at) order by s.created_at desc)
      from public.concierge_requests s
      where s.customer_id = p.customer_id and s.data_category = p.data_category and s.insured_item_id = p.insured_item_id
        and s.status <> 'withdrawn' and not coalesce(s.details ? 'pet_claim', false)), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'detail', t.detail, 'audience', t.audience, 'due_date', t.due_date) order by t.created_at desc)
      from public.tasks t
      where t.customer_id = p.customer_id and t.data_category = p.data_category and t.status = 'open'
        and t.subject_table = 'pets' and t.subject_id = p.id), '[]'::jsonb)
  );
end;
$$;

-- Writes --------------------------------------------------------------------------
create or replace function app.pet_save(p_category text, p_pet jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ctx record;
  p public.pets;
  v_id uuid := nullif(p_pet ->> 'id', '')::uuid;
  v_item uuid;
  v_breed uuid;
  v_species text := p_pet ->> 'species';
  v_name text := trim(coalesce(p_pet ->> 'name', ''));
  v_dob date := nullif(p_pet ->> 'date_of_birth', '')::date;
  v_new boolean := false;
begin
  if p_category = 'live' then perform app.pet_ensure_account(); end if;
  select * into ctx from app.pet_ctx(p_category);
  if v_name = '' then
    raise exception using message = 'validation', detail = 'Give your pet a name.', errcode = '22023';
  end if;
  if v_dob is not null and v_dob > current_date then
    raise exception using message = 'validation', detail = 'Date of birth cannot be in the future.', errcode = '22023';
  end if;
  select b.id into v_breed from public.pet_breeds b where b.species = v_species and lower(b.name) = lower(p_pet ->> 'breed');

  if v_id is null then
    if (select count(*) from public.pets x where x.customer_id = ctx.customer_id and x.archived_at is null) >= 25 then
      raise exception using message = 'validation', detail = 'This household has reached the limit of 25 pets.', errcode = '22023';
    end if;
    v_new := true;
    insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
    values (ctx.tenant_id, ctx.data_category, ctx.person_id, 'pet', 'awaiting_cover', v_name,
      jsonb_build_object('species', v_species, 'breed', p_pet ->> 'breed', 'source', 'pets'))
    returning id into v_item;
    insert into public.pets (tenant_id, data_category, customer_id, person_id, insured_item_id, name, species, created_by, retention_until)
    values (ctx.tenant_id, ctx.data_category, ctx.customer_id, ctx.person_id, v_item, v_name, v_species, auth.uid(),
      (current_date + interval '5 years')::date)
    returning * into p;
    insert into public.pet_owners (tenant_id, data_category, pet_id, customer_id, person_id, relationship, is_primary)
    values (ctx.tenant_id, ctx.data_category, p.id, ctx.customer_id, ctx.person_id, 'owner', true);
  else
    p := app.pet_owned(p_category, v_id);
    if p_pet ? 'version' and (p_pet ->> 'version')::int <> p.version then
      raise exception using message = 'conflict', detail = 'This pet was updated elsewhere. Refresh and try again.', errcode = '40001';
    end if;
  end if;

  update public.pets x set
    name = v_name,
    species = v_species,
    species_detail = nullif(trim(p_pet ->> 'species_detail'), ''),
    breed_id = v_breed,
    breed = nullif(trim(p_pet ->> 'breed'), ''),
    gender = coalesce(nullif(p_pet ->> 'gender', ''), 'unknown'),
    sterilised = nullif(p_pet ->> 'sterilised', '')::boolean,
    date_of_birth = v_dob,
    colour = nullif(trim(p_pet ->> 'colour'), ''),
    weight_kg = nullif(p_pet ->> 'weight_kg', '')::numeric,
    acquisition_date = nullif(p_pet ->> 'acquisition_date', '')::date,
    household = nullif(trim(p_pet ->> 'household'), ''),
    microchip_number = nullif(trim(p_pet ->> 'microchip_number'), ''),
    registration_number = nullif(trim(p_pet ->> 'registration_number'), ''),
    lifestyle = nullif(p_pet ->> 'lifestyle', ''),
    working_animal = coalesce(nullif(p_pet ->> 'working_animal', '')::boolean, false),
    activity_level = nullif(p_pet ->> 'activity_level', '')
  where x.id = p.id
  returning * into p;

  update public.insured_items i set display_label = p.name, updated_at = now(),
    details = i.details || jsonb_build_object('species', p.species, 'breed', p.breed, 'pet_id', p.id)
  where i.id = p.insured_item_id;

  if nullif(trim(p_pet ->> 'existing_conditions'), '') is not null and v_new then
    insert into public.pet_medical_history (tenant_id, data_category, pet_id, kind, title, ongoing)
    values (p.tenant_id, p.data_category, p.id, 'condition', left(trim(p_pet ->> 'existing_conditions'), 200), true);
  end if;
  if nullif(trim(p_pet ->> 'vet_practice'), '') is not null then
    update public.pet_vets v set practice_name = trim(p_pet ->> 'vet_practice'),
      vet_name = nullif(trim(p_pet ->> 'vet_name'), ''), phone = nullif(trim(p_pet ->> 'vet_phone'), '')
     where v.pet_id = p.id and v.is_preferred;
    if not found then
      insert into public.pet_vets (tenant_id, data_category, pet_id, practice_name, vet_name, phone)
      values (p.tenant_id, p.data_category, p.id, trim(p_pet ->> 'vet_practice'),
        nullif(trim(p_pet ->> 'vet_name'), ''), nullif(trim(p_pet ->> 'vet_phone'), ''));
    end if;
  elsif p_pet ? 'vet_practice' then
    delete from public.pet_vets v where v.pet_id = p.id and v.is_preferred;
  end if;

  perform app.pet_log(p, case when v_new then p.name || ' was added to My Pets.' else p.name || '''s profile was updated.' end);
  return app.pet_json(p);
end;
$$;

create or replace function app.pet_withdraw_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.concierge_requests;
begin
  update public.concierge_requests set status = 'withdrawn', next_action = null, updated_at = now()
   where id = p_id returning * into s;
  update public.service_jobs set status = 'cancelled', next_action = null
   where concierge_request_id = p_id and status not in ('completed', 'cancelled');
  if s.details ? 'task_id' then
    update public.tasks set status = 'cancelled' where id = (s.details ->> 'task_id')::uuid and status = 'open';
  end if;
end;
$$;

create or replace function app.pet_withdraw_quote(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.customer_quote_requests;
begin
  update public.customer_quote_requests set status = 'withdrawn', updated_at = now() where id = p_id returning * into q;
  update public.leads set closed_at_stage = status, status = 'closed', closed_reason = 'Withdrawn by customer',
    closed_at = now(), next_action = null, updated_at = now()
   where id = nullif(q.comparison_json ->> 'lead_id', '')::uuid and status <> 'closed';
  update public.tasks set status = 'cancelled' where tenant_id = q.tenant_id and dedupe_key = 'pet-quote:' || q.id and status = 'open';
end;
$$;

create or replace function app.pet_remove(p_category text, p_pet_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.pets := app.pet_owned(p_category, p_pet_id);
  r record;
begin
  if exists (
    select 1 from public.policy_version_items vi
      join public.policy_versions v on v.id = vi.policy_version_id and v.superseded_at is null
      join public.policies po on po.id = v.policy_id
     where vi.insured_item_id = p.insured_item_id and po.status in ('in_force', 'reinstated')
  ) then
    raise exception using message = 'validation', detail = p.name || ' has an active policy. Ask your broker to remove this pet.', errcode = '22023';
  end if;
  for r in select q.id, q.item_ids from public.customer_quote_requests q
            where q.customer_id = p.customer_id and q.data_category = p.data_category
              and p.insured_item_id = any (q.item_ids) and q.status in ('draft', 'submitted', 'with_broker', 'offers_ready') loop
    if cardinality(r.item_ids) = 1 then
      perform app.pet_withdraw_quote(r.id);
    else
      update public.customer_quote_requests set item_ids = array_remove(item_ids, p.insured_item_id), updated_at = now() where id = r.id;
    end if;
  end loop;
  for r in select s.id from public.concierge_requests s
            where s.customer_id = p.customer_id and s.data_category = p.data_category and s.insured_item_id = p.insured_item_id
              and s.status in ('received', 'with_concierge', 'action_needed') loop
    perform app.pet_withdraw_request(r.id);
  end loop;
  update public.tasks set status = 'cancelled'
   where customer_id = p.customer_id and data_category = p.data_category and subject_table = 'pets' and subject_id = p.id and status = 'open';
  update public.pets set status = 'archived', archived_at = now() where id = p.id returning * into p;
  update public.insured_items set status = 'removed', updated_at = now() where id = p.insured_item_id;
  perform app.pet_log(p, p.name || ' was removed from My Pets.');
  return jsonb_build_object('id', p.id, 'removed', true);
end;
$$;

create or replace function app.pet_add_record(p_category text, p_pet_id uuid, p_kind text, p_record jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.pets := app.pet_owned(p_category, p_pet_id);
  v_id uuid := nullif(p_record ->> 'id', '')::uuid;
  v_title text := left(trim(coalesce(p_record ->> 'title', '')), 200);
  v_date date := nullif(p_record ->> 'date', '')::date;
  v_due date := nullif(p_record ->> 'due_on', '')::date;
  v_details text := nullif(trim(p_record ->> 'details'), '');
  v_kind text := nullif(p_record ->> 'kind', '');
  v_num numeric;
  k text;
  s public.concierge_requests;
begin
  if p_kind = 'reminder_done' then
    update public.pet_reminders set status = 'done' where id = v_id and pet_id = p.id;
    return app.pet_json(p);
  end if;

  if p_kind = 'cover' then
    if nullif(trim(p_record ->> 'insurer_name'), '') is null then
      raise exception using message = 'validation', detail = 'Enter the insurer’s name.', errcode = '22023';
    end if;
    foreach k in array array['monthly_premium', 'annual_limit', 'per_incident_limit', 'excess', 'reimbursement_pct'] loop
      v_num := nullif(p_record ->> k, '')::numeric;
      if v_num < 0 or (k = 'reimbursement_pct' and v_num > 100) then
        raise exception using message = 'validation', detail = 'Check the amounts entered for this cover.', errcode = '22023';
      end if;
    end loop;
    update public.pets set attributes = attributes || jsonb_build_object('declared_cover', jsonb_build_object(
      'insurer_name', left(trim(p_record ->> 'insurer_name'), 120),
      'product_name', left(nullif(trim(p_record ->> 'product_name'), ''), 120),
      'policy_number', left(nullif(trim(p_record ->> 'policy_number'), ''), 80),
      'tier', case when p_record ->> 'tier' in ('accident', 'standard', 'comprehensive', 'premium') then p_record ->> 'tier' end,
      'monthly_premium', nullif(p_record ->> 'monthly_premium', '')::numeric,
      'annual_limit', nullif(p_record ->> 'annual_limit', '')::numeric,
      'per_incident_limit', nullif(p_record ->> 'per_incident_limit', '')::numeric,
      'excess', nullif(p_record ->> 'excess', '')::numeric,
      'reimbursement_pct', nullif(p_record ->> 'reimbursement_pct', '')::numeric,
      'inception_date', nullif(p_record ->> 'inception_date', '')::date,
      'renewal_date', nullif(p_record ->> 'renewal_date', '')::date))
     where id = p.id returning * into p;
    perform app.pet_log(p, 'Existing cover saved: ' || trim(p_record ->> 'insurer_name'));
    return app.pet_json(p);
  end if;

  if p_kind = 'service' then
    select * into s from public.concierge_requests x
     where x.id = v_id and x.customer_id = p.customer_id and x.data_category = p.data_category and x.insured_item_id = p.insured_item_id;
    if s.id is null then raise exception using message = 'not_found', detail = 'We could not find that request.', errcode = 'P0002'; end if;
    if s.status not in ('received', 'with_concierge', 'action_needed') then
      raise exception using message = 'validation', detail = 'This request can no longer be changed.', errcode = '22023';
    end if;
    update public.concierge_requests set updated_at = now(), details = details || jsonb_build_object(
      'message', left(coalesce(v_details, ''), 1000),
      'address', left(coalesce(nullif(trim(p_record ->> 'address'), ''), 'To be confirmed'), 300),
      'preferred_date', v_due)
     where id = s.id;
    update public.service_jobs set
      work_description = coalesce(v_details, work_description),
      service_address = left(coalesce(nullif(trim(p_record ->> 'address'), ''), 'To be confirmed'), 300),
      preferred_window = jsonb_build_object('date', v_due)
     where concierge_request_id = s.id;
    perform app.pet_log(p, 'Request updated (' || s.reference || ').');
    return app.pet_json(p);
  end if;

  if v_title = '' then
    raise exception using message = 'validation', detail = 'Add a short description.', errcode = '22023';
  end if;

  if p_kind = 'medical' then
    if v_id is null then
      insert into public.pet_medical_history (tenant_id, data_category, pet_id, kind, title, details, occurred_on, ongoing)
      values (p.tenant_id, p.data_category, p.id, coalesce(v_kind, 'condition'), v_title, v_details, v_date,
        coalesce((p_record ->> 'ongoing')::boolean, false));
    else
      update public.pet_medical_history set kind = coalesce(v_kind, 'condition'), title = v_title, details = v_details,
        occurred_on = v_date, ongoing = coalesce((p_record ->> 'ongoing')::boolean, false)
       where id = v_id and pet_id = p.id and archived_at is null;
      if not found then raise exception using message = 'not_found', detail = 'We could not find that record.', errcode = 'P0002'; end if;
    end if;
    perform app.pet_log(p, case when v_id is null then 'Medical record added: ' else 'Medical record updated: ' end || v_title);
  elsif p_kind = 'vaccination' then
    if v_id is null then
      insert into public.pet_vaccinations (tenant_id, data_category, pet_id, vaccine, administered_on, next_due_on, notes)
      values (p.tenant_id, p.data_category, p.id, v_title, v_date, v_due, v_details)
      returning id into v_id;
      perform app.pet_log(p, 'Vaccination recorded: ' || v_title);
    else
      update public.pet_vaccinations set vaccine = v_title, administered_on = v_date, next_due_on = v_due, notes = v_details
       where id = v_id and pet_id = p.id;
      if not found then raise exception using message = 'not_found', detail = 'We could not find that record.', errcode = 'P0002'; end if;
      delete from public.pet_reminders where pet_id = p.id and status = 'scheduled' and attributes ->> 'vaccination_id' = v_id::text;
      perform app.pet_log(p, 'Vaccination updated: ' || v_title);
    end if;
    if v_due is not null then
      insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on, attributes)
      values (p.tenant_id, p.data_category, p.id, 'vaccination', v_title || ' vaccination', v_due, jsonb_build_object('vaccination_id', v_id));
    end if;
  elsif p_kind = 'reminder' then
    if v_due is null then
      raise exception using message = 'validation', detail = 'Choose a reminder date.', errcode = '22023';
    end if;
    if v_id is null then
      insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on)
      values (p.tenant_id, p.data_category, p.id, coalesce(v_kind, 'other'), v_title, v_due);
    else
      update public.pet_reminders set kind = coalesce(v_kind, 'other'), title = v_title, due_on = v_due
       where id = v_id and pet_id = p.id;
      if not found then raise exception using message = 'not_found', detail = 'We could not find that record.', errcode = 'P0002'; end if;
    end if;
    perform app.pet_log(p, case when v_id is null then 'Reminder set: ' else 'Reminder updated: ' end || v_title);
  elsif p_kind = 'vet' then
    if v_id is null then
      insert into public.pet_vets (tenant_id, data_category, pet_id, practice_name, vet_name, phone, email, address, is_preferred)
      values (p.tenant_id, p.data_category, p.id, v_title, nullif(trim(p_record ->> 'vet_name'), ''), nullif(trim(p_record ->> 'phone'), ''),
        nullif(trim(p_record ->> 'email'), ''), nullif(trim(p_record ->> 'address'), ''),
        not exists (select 1 from public.pet_vets v where v.pet_id = p.id and v.is_preferred));
    else
      update public.pet_vets set practice_name = v_title, vet_name = nullif(trim(p_record ->> 'vet_name'), ''),
        phone = nullif(trim(p_record ->> 'phone'), ''), email = nullif(trim(p_record ->> 'email'), ''),
        address = nullif(trim(p_record ->> 'address'), '')
       where id = v_id and pet_id = p.id;
      if not found then raise exception using message = 'not_found', detail = 'We could not find that vet.', errcode = 'P0002'; end if;
    end if;
    perform app.pet_log(p, 'Vet details saved: ' || v_title);
  elsif p_kind = 'document' then
    update public.customer_documents set title = v_title,
      category = case when v_kind in ('policy_wording', 'policy_schedule', 'claim_report', 'evidence', 'supporting', 'other') then v_kind else category end
     where id = v_id and pet_id = p.id and customer_visible;
    if not found then raise exception using message = 'not_found', detail = 'We could not find that document.', errcode = 'P0002'; end if;
    perform app.pet_log(p, 'Document updated: ' || v_title);
  else
    raise exception using message = 'validation', detail = 'Unknown record type.', errcode = '22023';
  end if;
  return app.pet_json(p);
end;
$$;

create or replace function app.pet_remove_record(p_category text, p_pet_id uuid, p_kind text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.pets := app.pet_owned(p_category, p_pet_id);
  v_label text;
begin
  case p_kind
    when 'medical' then
      update public.pet_medical_history set archived_at = now() where id = p_id and pet_id = p.id and archived_at is null returning title into v_label;
    when 'vaccination' then
      delete from public.pet_vaccinations where id = p_id and pet_id = p.id returning vaccine into v_label;
      delete from public.pet_reminders where pet_id = p.id and status = 'scheduled' and attributes ->> 'vaccination_id' = p_id::text;
    when 'reminder' then
      update public.pet_reminders set status = 'cancelled' where id = p_id and pet_id = p.id returning title into v_label;
    when 'vet' then
      delete from public.pet_vets where id = p_id and pet_id = p.id returning practice_name into v_label;
      update public.pet_vets set is_preferred = true
       where id = (select v.id from public.pet_vets v where v.pet_id = p.id order by v.created_at limit 1)
         and not exists (select 1 from public.pet_vets v where v.pet_id = p.id and v.is_preferred);
    when 'document' then
      update public.customer_documents set customer_visible = false where id = p_id and pet_id = p.id and customer_visible returning title into v_label;
    when 'photo' then
      update public.pets set photo_media_asset_id = null, photo_storage_path = null where id = p.id returning * into p;
      v_label := 'Photo';
    when 'cover' then
      update public.pets set attributes = attributes - 'declared_cover' where id = p.id returning * into p;
      v_label := 'Existing cover';
    when 'quote' then
      select q.reference into v_label from public.customer_quote_requests q
       where q.id = p_id and q.customer_id = p.customer_id and q.data_category = p.data_category
         and p.insured_item_id = any (q.item_ids) and q.status in ('draft', 'submitted', 'with_broker', 'offers_ready');
      if v_label is not null then perform app.pet_withdraw_quote(p_id); end if;
    when 'service', 'claim' then
      select s.reference into v_label from public.concierge_requests s
       where s.id = p_id and s.customer_id = p.customer_id and s.data_category = p.data_category
         and s.insured_item_id = p.insured_item_id and s.status in ('received', 'with_concierge', 'action_needed');
      if v_label is not null then perform app.pet_withdraw_request(p_id); end if;
    else
      raise exception using message = 'validation', detail = 'Unknown record type.', errcode = '22023';
  end case;
  if v_label is null then
    raise exception using message = 'not_found', detail = 'That item can no longer be removed.', errcode = 'P0002';
  end if;
  perform app.pet_log(p, 'Removed: ' || v_label);
  return app.pet_json(p);
end;
$$;

-- Quotes go to a broker -----------------------------------------------------------
create or replace function app.pet_request_quotes(p_category text, p_pet_ids uuid[], p_tier text, p_addons text[], p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ctx record;
  existing public.customer_quote_requests;
  r public.pet_product_rules;
  p public.pets;
  v_items uuid[];
  v_offers jsonb := '[]'::jsonb;
  v_lines jsonb;
  v_total numeric;
  v_rate jsonb;
  v_ok integer;
  v_lead uuid;
  v_req public.customer_quote_requests;
  v_count integer;
  v_name text;
  v_ins_name text;
  v_names text;
  v_tier text := case when p_tier in ('accident', 'standard', 'comprehensive', 'premium') then p_tier end;
begin
  select * into ctx from app.pet_ctx(p_category);
  select * into existing from public.customer_quote_requests q
   where q.tenant_id = ctx.tenant_id and q.data_category = ctx.data_category and q.idempotency_key = p_key;
  if existing.id is not null then
    if existing.customer_id <> ctx.customer_id then raise exception 'forbidden' using errcode = '42501'; end if;
    return jsonb_build_object('id', existing.id, 'reference', existing.reference, 'comparison', existing.comparison_json);
  end if;

  select array_agg(x.insured_item_id), count(*), string_agg(x.name, ', ' order by x.created_at) into v_items, v_count, v_names from public.pets x
   where x.id = any (p_pet_ids) and x.customer_id = ctx.customer_id and x.data_category = ctx.data_category and x.archived_at is null;
  if coalesce(v_count, 0) = 0 or v_count <> cardinality(p_pet_ids) then
    raise exception using message = 'validation', detail = 'Choose pets from your own household.', errcode = '22023';
  end if;

  insert into public.leads (tenant_id, data_category, customer_id, line, product_category, status, urgency, qualification, source, created_by, next_action, last_activity_at)
  values (ctx.tenant_id, ctx.data_category, ctx.customer_id, 'personal', 'pet', 'lead', 'medium',
    jsonb_build_object('pet_ids', to_jsonb(p_pet_ids), 'pets', v_names, 'tier', v_tier, 'addons', to_jsonb(coalesce(p_addons, '{}'))),
    'website', auth.uid(), 'Prepare pet insurance quotes', now())
  returning id into v_lead;

  for r in select * from public.pet_product_rules x
            where x.tenant_id = ctx.tenant_id and x.data_category = ctx.data_category and x.published
              and (v_tier is null or x.tier = v_tier) loop
    v_lines := '[]'::jsonb; v_total := 0; v_ok := 0;
    for p in select * from public.pets x where x.id = any (p_pet_ids) order by x.created_at loop
      v_rate := app.pet_rate(r, p, v_count, p_addons);
      v_lines := v_lines || jsonb_build_array(v_rate || jsonb_build_object('pet_id', p.id, 'pet_name', p.name));
      if (v_rate ->> 'eligible')::boolean then
        v_ok := v_ok + 1; v_total := v_total + (v_rate ->> 'monthly')::numeric;
      end if;
    end loop;
    if v_ok = 0 then continue; end if;
    select pr.name, i.name into v_name, v_ins_name
      from public.product_versions pv join public.products pr on pr.id = pv.product_id join public.insurers i on i.id = pr.provider_id
     where pv.id = r.product_version_id;
    v_offers := v_offers || jsonb_build_array(jsonb_build_object(
      'product_rule_id', r.id, 'insurer_name', v_ins_name, 'product_name', v_name, 'tier', r.tier,
      'monthly', v_total, 'annual', v_total * 12, 'pets', v_lines, 'eligible_count', v_ok));
  end loop;

  insert into public.customer_quote_requests (tenant_id, data_category, person_id, customer_id, reference, status, cover_requested,
    item_ids, notes, idempotency_key, comparison_json, comparison_source, comparison_at)
  values (ctx.tenant_id, ctx.data_category, ctx.person_id, ctx.customer_id,
    app.next_number(ctx.tenant_id, 'quote_request', ctx.data_category), 'with_broker',
    'Pet insurance · ' || coalesce(initcap(v_tier), 'All levels'), v_items, 'Pets: ' || v_names, p_key,
    jsonb_build_object('simulated', false, 'lead_id', v_lead, 'tier', v_tier, 'addons', to_jsonb(coalesce(p_addons, '{}')), 'offers', v_offers),
    'pets', now())
  returning * into v_req;

  select * into p from public.pets x where x.id = any (p_pet_ids) order by x.created_at limit 1;
  insert into public.tasks (tenant_id, data_category, customer_id, person_id, subject_table, subject_id, kind, audience, title, detail, due_date, dedupe_key)
  values (ctx.tenant_id, ctx.data_category, ctx.customer_id, ctx.person_id, 'pets', p.id, 'broker_review', 'broker',
    left('Pet quote request · ' || v_names, 160), v_req.cover_requested || ' (' || v_req.reference || ')', now() + interval '1 day', 'pet-quote:' || v_req.id);

  for p in select * from public.pets x where x.id = any (p_pet_ids) loop
    perform app.pet_log(p, 'Quote requested (' || v_req.reference || ').');
  end loop;
  return jsonb_build_object('id', v_req.id, 'reference', v_req.reference, 'comparison', v_req.comparison_json);
end;
$$;

create or replace function app.pet_report_claim(p_category text, p_pet_id uuid, p_claim jsonb, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ctx record;
  p public.pets := app.pet_owned(p_category, p_pet_id);
  c public.claims;
  s public.concierge_requests;
  v_pol uuid;
  v_ver uuid;
  v_task uuid;
  v_at timestamptz := coalesce(nullif(p_claim ->> 'incident_on', '')::date::timestamptz, now());
  v_desc text := left(trim(coalesce(p_claim ->> 'description', '')), 2000);
  v_type text := case when p_claim ->> 'incident_type' in ('accident', 'illness', 'routine') then p_claim ->> 'incident_type' else 'accident' end;
  v_amount numeric := nullif(p_claim ->> 'amount', '')::numeric;
begin
  select * into ctx from app.pet_ctx(p_category);
  select cl.* into c from public.claim_events e join public.claims cl on cl.id = e.claim_id
   where e.idempotency_key = 'pet:' || p_key and cl.person_id = p.person_id limit 1;
  if c.id is not null then return jsonb_build_object('id', c.id, 'reference', c.reference); end if;
  select * into s from public.concierge_requests x
   where x.customer_id = p.customer_id and x.data_category = p.data_category and x.details ->> 'pet_claim' = p_key limit 1;
  if s.id is not null then return jsonb_build_object('id', s.id, 'reference', s.reference); end if;
  if v_desc = '' then raise exception using message = 'validation', detail = 'Tell us what happened.', errcode = '22023'; end if;
  if v_at > now() + interval '1 day' then raise exception using message = 'validation', detail = 'The incident date cannot be in the future.', errcode = '22023'; end if;
  if v_amount < 0 then raise exception using message = 'validation', detail = 'Enter a valid amount.', errcode = '22023'; end if;
  select po.id, v.id into v_pol, v_ver
    from public.policy_version_items vi join public.policy_versions v on v.id = vi.policy_version_id and v.superseded_at is null
    join public.policies po on po.id = v.policy_id
   where vi.insured_item_id = p.insured_item_id and po.status in ('in_force', 'reinstated')
   order by po.created_at desc limit 1;
  if v_pol is null then
    if not p.attributes ? 'declared_cover' then
      raise exception using message = 'validation', detail = 'Add ' || p.name || '’s cover before reporting a claim.', errcode = '22023';
    end if;
    insert into public.tasks (tenant_id, data_category, customer_id, person_id, subject_table, subject_id, kind, audience, title, detail, due_date, dedupe_key)
    values (p.tenant_id, p.data_category, p.customer_id, p.person_id, 'pets', p.id, 'broker_review', 'broker', 'Pet claim · ' || p.name,
      left(v_desc, 1000), now() + interval '1 day', 'pet-claim:' || p_key)
    returning id into v_task;
    insert into public.concierge_requests (tenant_id, data_category, reference, person_id, customer_id, insured_item_id, request_kind,
      title, status, next_action, responsible_party, owner_member_id, details, created_by)
    values (p.tenant_id, p.data_category, app.next_number(p.tenant_id, 'concierge_request', p.data_category), p.person_id, p.customer_id,
      p.insured_item_id, 'assist', 'Pet claim · ' || p.name, 'received', 'Broker to review your claim', 'concierge', ctx.member_id,
      jsonb_build_object('pet_id', p.id, 'task_id', v_task, 'pet_claim', p_key, 'message', v_desc, 'incident_type', v_type,
        'incident_at', v_at, 'amount_claimed', v_amount, 'cover', p.attributes -> 'declared_cover'), auth.uid())
    returning * into s;
    perform app.pet_log(p, 'Claim reported (' || s.reference || ').');
    return jsonb_build_object('id', s.id, 'reference', s.reference);
  end if;
  insert into public.claims (tenant_id, data_category, person_id, policy_id, policy_version_id, original_policy_version_id,
    incident_at, incident_time_unknown, incident_type, description, status, owner_member_id, next_action, due_at, created_by,
    intake_source, amount_claimed)
  values (p.tenant_id, p.data_category, p.person_id, v_pol, v_ver, v_ver, v_at, true, v_type,
    v_desc, 'awaiting_evidence', ctx.member_id, 'Upload the vet invoice and treatment notes', now() + interval '3 days', auth.uid(),
    'customer', v_amount)
  returning * into c;
  insert into public.claim_affected_items (tenant_id, data_category, claim_id, insured_item_id, display_label, item_type, snapshot, section_code, policy_version_id)
  values (p.tenant_id, p.data_category, c.id, p.insured_item_id, p.name, 'pet',
    jsonb_build_object('pet_id', p.id, 'species', p.species, 'breed', p.breed), 'pet', v_ver);
  insert into public.claim_evidence_requirements (tenant_id, data_category, claim_id, label, status) values
    (p.tenant_id, p.data_category, c.id, 'Veterinary invoice', 'outstanding'),
    (p.tenant_id, p.data_category, c.id, 'Treatment notes', 'outstanding');
  insert into public.claim_events (tenant_id, data_category, claim_id, event_type, to_status, actor_user_id, note, visibility, idempotency_key)
  values (p.tenant_id, p.data_category, c.id, 'created', c.status, auth.uid(), 'Pet claim reported by customer', 'shared', 'pet:' || p_key);
  perform app.pet_log(p, 'Claim reported (' || c.reference || ').');
  return jsonb_build_object('id', c.id, 'reference', c.reference);
end;
$$;

create or replace function app.pet_service_providers(p_category text, p_trade text, p_area text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid;
begin
  if auth.uid() is null or p_category is distinct from 'live' then
    raise exception using message = 'forbidden', detail = 'Log in to see pet services.', errcode = '42501';
  end if;
  select c.tenant_id into v_tenant from public.customers c where c.id = app.pet_customer_id();
  v_tenant := coalesce(v_tenant, app.tenant_id(), 'a0000000-0000-4000-8000-000000000001'::uuid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.trading_name, 'phone', s.phone, 'suburb', s.suburb, 'city', s.city,
      'address', s.address_formatted, 'after_hours', s.after_hours_available, 'hours', s.operating_hours,
      'trades', (select jsonb_agg(t.code) from public.service_provider_trades st join public.service_trade_types t on t.id = st.trade_type_id where st.provider_id = s.id)
    ) order by s.after_hours_available desc, s.trading_name)
    from public.service_providers s
    where s.tenant_id = v_tenant and s.data_category = 'live' and s.active
      and exists (select 1 from public.service_provider_trades st join public.service_trade_types t on t.id = st.trade_type_id
                   where st.provider_id = s.id and t.code like 'pet\_%' and (coalesce(p_trade, '') = '' or t.code = p_trade))
      and (coalesce(trim(p_area), '') = ''
        or s.city ilike '%' || trim(p_area) || '%' or s.suburb ilike '%' || trim(p_area) || '%'
        or exists (select 1 from public.service_provider_areas a where a.provider_id = s.id and a.area_label ilike '%' || trim(p_area) || '%'))
  ), '[]'::jsonb);
end;
$$;

create or replace function app.pet_request_service(p_category text, p_pet_id uuid, p_service jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ctx record;
  p public.pets := app.pet_owned(p_category, p_pet_id);
  v_trade public.service_trade_types;
  v_req public.concierge_requests;
  v_provider public.service_providers;
  v_code text := p_service ->> 'trade';
  v_label text := jsonb_build_object(
    'pet_vet', 'Veterinary appointment', 'pet_emergency_vet', 'Emergency vet', 'pet_grooming', 'Grooming',
    'pet_boarding', 'Boarding', 'pet_sitting', 'Pet sitting', 'pet_walking', 'Dog walking',
    'pet_transport', 'Pet transport', 'pet_training', 'Training', 'pet_supplies', 'Pet supplies',
    'pet_lost', 'Lost pet notice') ->> (p_service ->> 'trade');
  v_msg text := left(trim(coalesce(p_service ->> 'message', '')), 1000);
  v_addr text := left(coalesce(nullif(trim(p_service ->> 'address'), ''), 'To be confirmed'), 300);
begin
  select * into ctx from app.pet_ctx(p_category);
  if v_label is null then raise exception using message = 'validation', detail = 'Choose a service.', errcode = '22023'; end if;
  insert into public.service_trade_types (tenant_id, data_category, code, label)
  values (p.tenant_id, p.data_category, v_code, v_label)
  on conflict (tenant_id, data_category, code) do nothing;
  select * into v_trade from public.service_trade_types t
   where t.tenant_id = p.tenant_id and t.data_category = p.data_category and t.code = v_code and t.active;
  if v_trade.id is null then raise exception using message = 'validation', detail = 'This service is not available right now.', errcode = '22023'; end if;
  if nullif(p_service ->> 'provider_id', '') is not null then
    select * into v_provider from public.service_providers s
     where s.id = (p_service ->> 'provider_id')::uuid and s.tenant_id = p.tenant_id and s.data_category = p.data_category and s.active;
  end if;
  insert into public.concierge_requests (tenant_id, data_category, reference, person_id, customer_id, insured_item_id, request_kind,
    title, status, next_action, responsible_party, owner_member_id, details, created_by)
  values (p.tenant_id, p.data_category, app.next_number(p.tenant_id, 'concierge_request', p.data_category), p.person_id, p.customer_id,
    p.insured_item_id, 'pet_service', v_trade.label || ' · ' || p.name, 'received', 'Concierge to arrange', 'concierge', ctx.member_id,
    jsonb_build_object('pet_id', p.id, 'trade', v_trade.code, 'message', v_msg, 'address', v_addr,
      'preferred_date', nullif(p_service ->> 'preferred_date', ''), 'provider_id', v_provider.id, 'provider_name', v_provider.trading_name),
    auth.uid())
  returning * into v_req;
  if v_trade.code not in ('pet_lost', 'pet_supplies') then
    insert into public.service_jobs (tenant_id, data_category, concierge_request_id, insured_item_id, person_id, customer_id, trade_type_id,
      work_description, urgency, preferred_window, service_address, status, authority_status, payment_responsibility, next_action, created_by)
    values (p.tenant_id, p.data_category, v_req.id, p.insured_item_id, p.person_id, p.customer_id, v_trade.id,
      coalesce(nullif(v_msg, ''), v_trade.label || ' for ' || p.name),
      case when v_trade.code = 'pet_emergency_vet' then 'emergency' else 'standard' end,
      jsonb_build_object('date', nullif(p_service ->> 'preferred_date', '')), v_addr, 'seeking_provider', 'not_required', 'customer',
      'Allocate a provider', auth.uid());
  end if;
  perform app.pet_log(p, v_trade.label || ' requested (' || v_req.reference || ').');
  return jsonb_build_object('id', v_req.id, 'reference', v_req.reference);
end;
$$;

-- Retire the simulated application flow -------------------------------------------
drop function if exists public.pet_apply(uuid, uuid, text);
drop function if exists public.pet_demo_confirm(uuid, text);
drop function if exists app.pet_apply(text, uuid, uuid);
drop function if exists app.pet_demo_confirm(text, uuid);

create or replace function public.pet_remove(p_pet_id uuid, p_category text default 'live')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_remove(p_category, p_pet_id) $$;

create or replace function public.pet_remove_record(p_pet_id uuid, p_kind text, p_id uuid default null, p_category text default 'live')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_remove_record(p_category, p_pet_id, p_kind, p_id) $$;

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('app', 'public') and p.proname in (
       'pet_customer_id', 'pet_ensure_account', 'pet_withdraw_request', 'pet_withdraw_quote', 'pet_remove', 'pet_remove_record')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('pet_remove', 'pet_remove_record') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

commit;
