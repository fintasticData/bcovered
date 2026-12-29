-- B-Covered Pets functions.
-- Implementations live in app (security definer, explicit ownership checks).
-- public wrappers are security invoker entry points for the Data API.

begin;

-- Public catalogue: only published products ---------------------------------------
create or replace function public.pet_catalogue(p_category text default 'sample')
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.item order by x.insurer, x.tier_rank, x.name), '[]'::jsonb)
  from (
    select i.name as insurer, pr.name as name,
      array_position(array['accident', 'standard', 'comprehensive', 'premium'], r.tier) as tier_rank,
      jsonb_build_object(
        'id', r.id,
        'product_version_id', r.product_version_id,
        'insurer_id', i.id,
        'insurer_name', i.name,
        'product_name', pr.name,
        'tier', r.tier,
        'summary', r.summary,
        'underwriter_name', r.underwriter_name,
        'species', to_jsonb(r.species),
        'min_age_weeks', r.min_age_weeks,
        'max_entry_age_years', r.max_entry_age_years,
        'excluded_breeds', to_jsonb(r.excluded_breeds),
        'base_monthly_premium', r.base_monthly_premium,
        'rating_factors', r.rating_factors,
        'annual_limit', r.annual_limit,
        'per_incident_limit', r.per_incident_limit,
        'excess_rule', r.excess_rule,
        'reimbursement_pct', r.reimbursement_pct,
        'waiting_periods', r.waiting_periods,
        'pre_existing_terms', r.pre_existing_terms,
        'multi_pet_discount_pct', r.multi_pet_discount_pct,
        'max_pets_per_policy', r.max_pets_per_policy,
        'claims_payment_methods', to_jsonb(r.claims_payment_methods),
        'wording_url', r.wording_url,
        'wording_summary', r.wording_summary,
        'partnership_status', r.partnership_status,
        'verification_status', r.verification_status,
        'data_category', r.data_category,
        'benefits', coalesce((
          select jsonb_agg(jsonb_build_object(
            'key', b.benefit_key, 'label', b.label, 'availability', b.availability,
            'annual_limit', b.annual_limit, 'per_incident_limit', b.per_incident_limit,
            'waiting_days', b.waiting_days, 'addon_monthly_premium', b.addon_monthly_premium, 'notes', b.notes
          ) order by b.benefit_key)
          from public.pet_benefits b where b.product_rule_id = r.id
        ), '[]'::jsonb)
      ) as item
    from public.pet_product_rules r
    join public.product_versions pv on pv.id = r.product_version_id
    join public.products pr on pr.id = pv.product_id
    join public.insurers i on i.id = pr.provider_id
    where r.published
      and pr.is_active
      and r.data_category = case when p_category = 'live' then 'live' else 'sample' end
      and r.tenant_id = coalesce(
        (select o.tenant_id from public.pet_product_rules o
          where o.tenant_id = app.tenant_id() and o.published
            and o.data_category = case when p_category = 'live' then 'live' else 'sample' end limit 1),
        'a0000000-0000-4000-8000-000000000001'::uuid)
  ) x;
$$;
revoke all on function public.pet_catalogue(text) from public;
grant execute on function public.pet_catalogue(text) to anon, authenticated;

-- Caller context ------------------------------------------------------------------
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
    raise exception using message = 'forbidden', detail = 'Sign in to manage your pets.', errcode = '42501';
  end if;
  select * into c from public.customers cu where cu.id = app.my_customer_id();
  if c.id is null then
    raise exception using message = 'forbidden', detail = 'A customer profile is needed to manage pets.', errcode = '42501';
  end if;
  if p_category is distinct from c.data_category then
    raise exception using message = 'forbidden', detail = 'This customer profile belongs to a different data mode.', errcode = '42501';
  end if;
  select cp.person_id into pid from public.customer_persons cp
   where cp.customer_id = c.id and cp.data_category = c.data_category and cp.effective_to is null
   order by (cp.role = 'self') desc, cp.is_primary desc, cp.created_at
   limit 1;
  if pid is null then
    raise exception using message = 'forbidden', detail = 'Your customer profile has no linked person.', errcode = '42501';
  end if;
  return query select c.tenant_id, c.data_category, c.id, pid,
    coalesce(c.assigned_member_id, (select p.assigned_member_id from public.persons p where p.id = pid));
end;
$$;

create or replace function app.pet_owned(p_category text, p_pet uuid)
returns public.pets
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ctx record;
  p public.pets;
begin
  select * into ctx from app.pet_ctx(p_category);
  select * into p from public.pets x
   where x.id = p_pet and x.tenant_id = ctx.tenant_id and x.data_category = ctx.data_category
     and x.customer_id = ctx.customer_id and x.archived_at is null;
  if p.id is null then
    raise exception using message = 'not_found', detail = 'We could not find that pet.', errcode = 'P0002';
  end if;
  return p;
end;
$$;

create or replace function app.pet_log(p public.pets, p_body text, p_kind text default 'note')
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.client_interactions (tenant_id, data_category, kind, body, person_id, customer_id,
    subject_table, subject_id, business_line, created_by, idempotency_key, direction, event)
  values (p.tenant_id, p.data_category, p_kind, p_body, p.person_id, p.customer_id,
    'pets', p.id, 'short_term_personal', auth.uid(), 'pet:' || gen_random_uuid()::text, 'inbound', 'logged');
$$;

-- Pricing and eligibility (mirrored in src/pets/lib/quoteEngine.ts) ---------------
create or replace function app.pet_rate(r public.pet_product_rules, p public.pets, p_pet_count integer, p_addons text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_size text;
  v_days integer;
  v_years numeric;
  v_max numeric;
  v_base numeric;
  v_factor numeric := 1;
  v_addon numeric := 0;
  v_disc numeric := 0;
  v_monthly numeric;
begin
  if not (p.species = any (r.species)) then
    return jsonb_build_object('eligible', false, 'reason', 'This product does not cover this type of pet.');
  end if;
  if p.date_of_birth is null then
    return jsonb_build_object('eligible', false, 'reason', 'Add a date of birth to check eligibility.');
  end if;
  select b.size_class into v_size from public.pet_breeds b where b.id = p.breed_id;
  v_size := coalesce(v_size, 'medium');
  v_days := current_date - p.date_of_birth;
  v_years := v_days / 365.25;
  if v_days < r.min_age_weeks * 7 then
    return jsonb_build_object('eligible', false, 'reason', format('Pets must be at least %s weeks old.', r.min_age_weeks));
  end if;
  v_max := coalesce((r.max_entry_age_years ->> (p.species || '_' || v_size))::numeric, (r.max_entry_age_years ->> p.species)::numeric);
  if v_max is not null and v_years >= v_max then
    return jsonb_build_object('eligible', false, 'reason', format('New pets must be younger than %s years.', v_max));
  end if;
  if p.breed is not null and lower(p.breed) in (select lower(x) from unnest(r.excluded_breeds) x) then
    return jsonb_build_object('eligible', false, 'reason', 'This product does not cover this breed.');
  end if;
  v_base := (r.base_monthly_premium ->> p.species)::numeric;
  if v_base is null then
    return jsonb_build_object('eligible', false, 'reason', 'No premium is configured for this pet.');
  end if;
  select coalesce((band ->> 'factor')::numeric, 1) into v_factor
    from jsonb_array_elements(coalesce(r.rating_factors -> 'age_bands', '[]'::jsonb)) with ordinality as t(band, n)
   where v_years < (band ->> 'under_years')::numeric
   order by n limit 1;
  v_factor := coalesce(v_factor, 1) * coalesce((r.rating_factors -> 'size' ->> v_size)::numeric, 1);
  select coalesce(sum(b.addon_monthly_premium), 0) into v_addon
    from public.pet_benefits b
   where b.product_rule_id = r.id and b.availability = 'optional' and b.benefit_key = any (coalesce(p_addons, '{}'));
  if p_pet_count > 1 then v_disc := r.multi_pet_discount_pct; end if;
  v_monthly := round((v_base * v_factor + v_addon) * (1 - v_disc / 100));
  return jsonb_build_object('eligible', true, 'monthly', v_monthly, 'discount_pct', v_disc, 'addons_monthly', v_addon);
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
      'is_simulated', po.data_category = 'sample'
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
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'reference', c.reference, 'status', c.status, 'incident_type', c.incident_type,
      'incident_at', c.incident_at, 'description', c.description, 'amount_claimed', c.amount_claimed,
      'settlement_amount', c.settlement_amount, 'decision', c.decision, 'next_action', c.next_action,
      'evidence', coalesce((select jsonb_agg(jsonb_build_object('label', e.label, 'status', e.status) order by e.label)
        from public.claim_evidence_requirements e where e.claim_id = c.id), '[]'::jsonb)
    ) order by c.incident_at desc), '[]'::jsonb) into v_claims
    from public.claims c
   where c.tenant_id = p.tenant_id and c.data_category = p.data_category
     and exists (select 1 from public.claim_affected_items a where a.claim_id = c.id and a.insured_item_id = p.insured_item_id);

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id, 'reference', q.reference, 'status', q.status, 'cover_requested', q.cover_requested,
      'created_at', q.created_at, 'notes', q.notes, 'comparison', q.comparison_json
    ) order by q.created_at desc), '[]'::jsonb) into v_quotes
    from public.customer_quote_requests q
   where q.customer_id = p.customer_id and q.data_category = p.data_category and p.insured_item_id = any (q.item_ids);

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
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'category', d.category,
        'mime_type', d.mime_type, 'file_size', d.file_size, 'bucket', d.bucket, 'storage_path', d.storage_path,
        'created_at', d.created_at) order by d.created_at desc)
      from public.customer_documents d where d.pet_id = p.id and d.customer_visible), '[]'::jsonb),
    'activity', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'body', a.body, 'at', a.occurred_at) order by a.occurred_at desc)
      from (select * from public.client_interactions ci
             where ci.tenant_id = p.tenant_id and ci.data_category = p.data_category
               and ci.subject_table = 'pets' and ci.subject_id = p.id and ci.direction <> 'internal'
             order by ci.occurred_at desc limit 30) a), '[]'::jsonb),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'reference', s.reference, 'kind', s.request_kind,
        'title', s.title, 'status', s.status, 'next_action', s.next_action, 'details', s.details, 'created_at', s.created_at) order by s.created_at desc)
      from public.concierge_requests s
      where s.customer_id = p.customer_id and s.data_category = p.data_category and s.insured_item_id = p.insured_item_id), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'detail', t.detail, 'audience', t.audience, 'due_date', t.due_date) order by t.created_at desc)
      from public.tasks t
      where t.customer_id = p.customer_id and t.data_category = p.data_category and t.status = 'open'
        and t.subject_table = 'pets' and t.subject_id = p.id), '[]'::jsonb)
  );
end;
$$;

create or replace function app.pet_household(p_category text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ctx record;
begin
  select * into ctx from app.pet_ctx(p_category);
  return jsonb_build_object(
    'data_category', ctx.data_category,
    'tenant_id', ctx.tenant_id,
    'customer', (select jsonb_build_object('id', c.id, 'full_name', c.full_name, 'email', c.email, 'phone', c.phone, 'region', c.region)
                   from public.customers c where c.id = ctx.customer_id),
    'broker', (select jsonb_build_object('name', m.full_name, 'phone', m.phone, 'email', m.email)
                 from public.sales_team_members m where m.id = ctx.member_id),
    'pets', coalesce((select jsonb_agg(app.pet_json(p) order by p.created_at, p.name)
      from public.pets p
      where p.customer_id = ctx.customer_id and p.data_category = ctx.data_category and p.archived_at is null), '[]'::jsonb)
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
    activity_level = nullif(p_pet ->> 'activity_level', ''),
    demo_photo_key = coalesce(x.demo_photo_key, nullif(p_pet ->> 'demo_photo_key', ''))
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
  end if;

  perform app.pet_log(p, case when v_new then p.name || ' was added to My Pets.' else p.name || '''s profile was updated.' end);
  return app.pet_json(p);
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
  v_title text := left(trim(coalesce(p_record ->> 'title', '')), 200);
  v_date date := nullif(p_record ->> 'date', '')::date;
  v_due date := nullif(p_record ->> 'due_on', '')::date;
begin
  if p_kind = 'reminder_done' then
    update public.pet_reminders set status = 'done' where id = (p_record ->> 'id')::uuid and pet_id = p.id;
    return app.pet_json(p);
  end if;
  if v_title = '' then
    raise exception using message = 'validation', detail = 'Add a short description.', errcode = '22023';
  end if;
  if p_kind = 'medical' then
    insert into public.pet_medical_history (tenant_id, data_category, pet_id, kind, title, details, occurred_on, ongoing)
    values (p.tenant_id, p.data_category, p.id, coalesce(nullif(p_record ->> 'kind', ''), 'condition'), v_title,
      nullif(trim(p_record ->> 'details'), ''), v_date, coalesce((p_record ->> 'ongoing')::boolean, false));
    perform app.pet_log(p, 'Medical record added: ' || v_title);
  elsif p_kind = 'vaccination' then
    insert into public.pet_vaccinations (tenant_id, data_category, pet_id, vaccine, administered_on, next_due_on, notes)
    values (p.tenant_id, p.data_category, p.id, v_title, v_date, v_due, nullif(trim(p_record ->> 'details'), ''));
    if v_due is not null then
      insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on)
      values (p.tenant_id, p.data_category, p.id, 'vaccination', v_title || ' vaccination', v_due);
    end if;
    perform app.pet_log(p, 'Vaccination recorded: ' || v_title);
  elsif p_kind = 'reminder' then
    if v_due is null then
      raise exception using message = 'validation', detail = 'Choose a reminder date.', errcode = '22023';
    end if;
    insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on)
    values (p.tenant_id, p.data_category, p.id, coalesce(nullif(p_record ->> 'kind', ''), 'other'), v_title, v_due);
    perform app.pet_log(p, 'Reminder set: ' || v_title);
  else
    raise exception using message = 'validation', detail = 'Unknown record type.', errcode = '22023';
  end if;
  return app.pet_json(p);
end;
$$;

create or replace function app.pet_register_file(p_category text, p_pet_id uuid, p_file jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.pets := app.pet_owned(p_category, p_pet_id);
  v_path text := p_file ->> 'storage_path';
  v_purpose text := coalesce(p_file ->> 'purpose', 'document');
  v_name text := left(coalesce(nullif(p_file ->> 'file_name', ''), 'file'), 200);
  v_mime text;
  v_size bigint;
  v_asset uuid;
  v_cat text := coalesce(nullif(p_file ->> 'category', ''), 'supporting');
begin
  if v_path is null or v_path not like p.tenant_id::text || '/pets/' || p.id::text || '/%' then
    raise exception using message = 'forbidden', detail = 'That file does not belong to this pet.', errcode = '42501';
  end if;
  select o.metadata ->> 'mimetype', (o.metadata ->> 'size')::bigint into v_mime, v_size
    from storage.objects o where o.bucket_id = 'media-docs' and o.name = v_path;
  if not found then
    raise exception using message = 'not_found', detail = 'The upload did not finish. Please try again.', errcode = 'P0002';
  end if;
  if v_purpose = 'photo' and v_mime not in ('image/png', 'image/jpeg') then
    raise exception using message = 'validation', detail = 'Use a JPG or PNG photo.', errcode = '22023';
  end if;
  if v_cat not in ('policy_wording', 'policy_schedule', 'claim_report', 'evidence', 'supporting', 'other') then
    v_cat := 'supporting';
  end if;
  insert into public.media_assets (tenant_id, bucket, kind, purpose, file_name, mime_type, file_size, storage_path, owner_table, owner_id, uploaded_by)
  values (p.tenant_id, 'media-docs', case when v_mime like 'image/%' then 'image' else 'document' end,
    'pet_' || v_purpose, v_name, v_mime, v_size, v_path, 'insured_items', p.insured_item_id, auth.uid())
  returning id into v_asset;

  if v_purpose = 'photo' then
    update public.pets set photo_media_asset_id = v_asset, photo_storage_path = v_path where id = p.id returning * into p;
    perform app.pet_log(p, p.name || '''s photo was updated.');
  else
    insert into public.customer_documents (tenant_id, data_category, person_id, pet_id, media_asset_id, bucket, storage_path,
      title, original_filename, extension, mime_type, file_size, category, source, status, customer_visible, created_by, document_date)
    values (p.tenant_id, p.data_category, p.person_id, p.id, v_asset, 'media-docs', v_path,
      left(coalesce(nullif(trim(p_file ->> 'title'), ''), v_name), 200), v_name,
      lower(coalesce(substring(v_name from '\.([A-Za-z0-9]+)$'), 'bin')), coalesce(v_mime, 'application/octet-stream'),
      v_size, v_cat, 'uploaded', 'issued', true, auth.uid(), current_date);
    perform app.pet_log(p, 'Document uploaded: ' || v_name);
  end if;
  return app.pet_json(p);
end;
$$;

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
  v_quote uuid;
  v_lead uuid;
  v_req public.customer_quote_requests;
  v_count integer;
  v_name text;
  v_ins uuid;
  v_ins_name text;
begin
  select * into ctx from app.pet_ctx(p_category);
  if ctx.data_category <> 'sample' then
    raise exception using message = 'forbidden', detail = 'Pet quotes are only available in the demo for now.', errcode = '42501';
  end if;
  select * into existing from public.customer_quote_requests q
   where q.tenant_id = ctx.tenant_id and q.data_category = ctx.data_category and q.idempotency_key = p_key;
  if existing.id is not null then
    if existing.customer_id <> ctx.customer_id then raise exception 'forbidden' using errcode = '42501'; end if;
    return jsonb_build_object('id', existing.id, 'reference', existing.reference, 'comparison', existing.comparison_json);
  end if;

  select array_agg(x.insured_item_id), count(*) into v_items, v_count from public.pets x
   where x.id = any (p_pet_ids) and x.customer_id = ctx.customer_id and x.data_category = ctx.data_category and x.archived_at is null;
  if coalesce(v_count, 0) = 0 or v_count <> cardinality(p_pet_ids) then
    raise exception using message = 'validation', detail = 'Choose pets from your own household.', errcode = '22023';
  end if;

  insert into public.leads (tenant_id, data_category, customer_id, line, product_category, status, urgency, qualification, source, created_by, next_action, last_activity_at)
  values (ctx.tenant_id, ctx.data_category, ctx.customer_id, 'personal', 'pet', 'quoting', 'medium',
    jsonb_build_object('pet_ids', to_jsonb(p_pet_ids), 'tier', p_tier, 'addons', to_jsonb(coalesce(p_addons, '{}'))),
    'website', auth.uid(), 'Follow up on pet quotes', now())
  returning id into v_lead;

  insert into public.quotes (tenant_id, data_category, lead_id, customer_id, product_category, risk_summary, status, is_simulated, created_by, released_at)
  values (ctx.tenant_id, ctx.data_category, v_lead, ctx.customer_id, 'pet',
    jsonb_build_object('pet_ids', to_jsonb(p_pet_ids), 'tier', p_tier), 'released', true, auth.uid(), now())
  returning id into v_quote;

  for r in select * from public.pet_product_rules x
            where x.tenant_id = ctx.tenant_id and x.data_category = ctx.data_category and x.published
              and (p_tier is null or p_tier = '' or x.tier = p_tier) loop
    v_lines := '[]'::jsonb; v_total := 0; v_ok := 0;
    for p in select * from public.pets x where x.id = any (p_pet_ids) order by x.created_at loop
      v_rate := app.pet_rate(r, p, v_count, p_addons);
      v_lines := v_lines || jsonb_build_array(v_rate || jsonb_build_object('pet_id', p.id, 'pet_name', p.name));
      if (v_rate ->> 'eligible')::boolean then
        v_ok := v_ok + 1; v_total := v_total + (v_rate ->> 'monthly')::numeric;
      end if;
    end loop;
    if v_ok = 0 then continue; end if;
    select pr.name, i.id, i.name into v_name, v_ins, v_ins_name
      from public.product_versions pv join public.products pr on pr.id = pv.product_id join public.insurers i on i.id = pr.provider_id
     where pv.id = r.product_version_id;
    insert into public.quote_options (tenant_id, quote_id, insurer_id, option_label, monthly_premium, annual_premium, sum_insured, excess,
      inclusions, conditions, assumptions, expires_at, source, is_simulated)
    values (ctx.tenant_id, v_quote, v_ins, v_ins_name || ' · ' || v_name, v_total, v_total * 12, coalesce(r.annual_limit, 0),
      coalesce((r.excess_rule ->> 'amount')::numeric, (r.excess_rule ->> 'minimum')::numeric, 0),
      coalesce((select jsonb_agg(b.label) from public.pet_benefits b where b.product_rule_id = r.id and b.availability in ('included', 'limited')), '[]'::jsonb),
      jsonb_build_array(jsonb_build_object('product_rule_id', r.id, 'pets', v_lines)),
      jsonb_build_array('Demo quote. Simulated premium.'), now() + interval '30 days', 'pets_demo_adapter', true);
    v_offers := v_offers || jsonb_build_array(jsonb_build_object(
      'product_rule_id', r.id, 'insurer_name', v_ins_name, 'product_name', v_name, 'tier', r.tier,
      'monthly', v_total, 'annual', v_total * 12, 'pets', v_lines, 'eligible_count', v_ok));
  end loop;

  insert into public.customer_quote_requests (tenant_id, data_category, person_id, customer_id, reference, status, cover_requested,
    item_ids, notes, released_quote_id, idempotency_key, comparison_json, comparison_source, comparison_at)
  values (ctx.tenant_id, ctx.data_category, ctx.person_id, ctx.customer_id,
    app.next_number(ctx.tenant_id, 'quote_request', ctx.data_category),
    case when jsonb_array_length(v_offers) > 0 then 'offers_ready' else 'with_broker' end,
    'Pet insurance · ' || coalesce(nullif(p_tier, ''), 'all'), v_items, 'Demo pet quote request', v_quote, p_key,
    jsonb_build_object('simulated', true, 'tier', p_tier, 'addons', to_jsonb(coalesce(p_addons, '{}')), 'offers', v_offers),
    'pets_demo_adapter', now())
  returning * into v_req;

  for p in select * from public.pets x where x.id = any (p_pet_ids) loop
    perform app.pet_log(p, 'Demo quotes requested (' || v_req.reference || ').');
  end loop;
  return jsonb_build_object('id', v_req.id, 'reference', v_req.reference, 'comparison', v_req.comparison_json);
end;
$$;

create or replace function app.pet_broker_assist(p_category text, p_pet_id uuid, p_topic text, p_message text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ctx record;
  p public.pets := app.pet_owned(p_category, p_pet_id);
  v_ref text;
  v_id uuid;
  v_title text := left(coalesce(nullif(trim(p_topic), ''), 'Pet insurance assistance'), 120) || ' · ' || p.name;
begin
  select * into ctx from app.pet_ctx(p_category);
  select t.reference into v_ref from public.tasks t
   where t.tenant_id = p.tenant_id and t.status = 'open' and t.dedupe_key = 'pet:' || p.id || ':' || v_title;
  if v_ref is not null then
    return jsonb_build_object('reference', v_ref, 'replayed', true);
  end if;
  insert into public.tasks (tenant_id, data_category, customer_id, person_id, subject_table, subject_id, kind, audience, title, detail, due_date, dedupe_key)
  values (p.tenant_id, p.data_category, p.customer_id, p.person_id, 'pets', p.id, 'broker_review', 'broker', v_title,
    left(coalesce(p_message, ''), 1000), now() + interval '1 day', 'pet:' || p.id || ':' || v_title)
  returning id, reference into v_id, v_ref;
  insert into public.concierge_requests (tenant_id, data_category, reference, person_id, customer_id, insured_item_id, request_kind,
    title, status, next_action, responsible_party, owner_member_id, details, created_by)
  values (p.tenant_id, p.data_category, app.next_number(p.tenant_id, 'concierge_request', p.data_category), p.person_id, p.customer_id,
    p.insured_item_id, 'assist', v_title, 'received', 'Broker to contact customer', 'concierge', ctx.member_id,
    jsonb_build_object('pet_id', p.id, 'task_id', v_id, 'message', left(coalesce(p_message, ''), 1000)), auth.uid());
  perform app.pet_log(p, 'Broker assistance requested: ' || v_title, 'callback_request');
  return jsonb_build_object('reference', v_ref, 'replayed', false);
end;
$$;

create or replace function app.pet_apply(p_category text, p_request_id uuid, p_rule_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ctx record;
  q public.customer_quote_requests;
  r public.pet_product_rules;
  v_offer jsonb;
  v_line jsonb;
  p public.pets;
  v_ins uuid;
  v_pol public.policies;
  v_ver uuid;
begin
  select * into ctx from app.pet_ctx(p_category);
  if ctx.data_category <> 'sample' then
    raise exception using message = 'forbidden', detail = 'Pet applications are only available in the demo for now.', errcode = '42501';
  end if;
  select * into q from public.customer_quote_requests x
   where x.id = p_request_id and x.customer_id = ctx.customer_id and x.data_category = ctx.data_category for update;
  if q.id is null then raise exception using message = 'not_found', detail = 'Quote request not found.', errcode = 'P0002'; end if;
  if q.status = 'accepted' then
    return jsonb_build_object('policy_id', q.comparison_json ->> 'policy_id', 'replayed', true);
  end if;
  select o into v_offer from jsonb_array_elements(q.comparison_json -> 'offers') o where o ->> 'product_rule_id' = p_rule_id::text;
  if v_offer is null then raise exception using message = 'validation', detail = 'That offer is not part of this quote.', errcode = '22023'; end if;
  select * into r from public.pet_product_rules x where x.id = p_rule_id;
  select pr.provider_id into v_ins from public.product_versions pv join public.products pr on pr.id = pv.product_id where pv.id = r.product_version_id;

  insert into public.policies (tenant_id, data_category, data_origin, customer_id, line, cover_type, provider_id, product_version_id,
    origin, status, underwriting_status, premium_amount, premium_frequency, source, source_ref)
  values (ctx.tenant_id, ctx.data_category, 'demo', ctx.customer_id, 'short_term_personal', 'pet', v_ins, r.product_version_id,
    'placed', 'application_submitted', 'not_started', (v_offer ->> 'monthly')::numeric, 'monthly', 'declared', 'pet-quote:' || q.id)
  returning * into v_pol;
  insert into public.policy_cover (tenant_id, data_category, policy_id, person_id, customer_id)
  values (ctx.tenant_id, ctx.data_category, v_pol.id, ctx.person_id, ctx.customer_id);
  insert into public.policy_versions (tenant_id, data_category, policy_id, version_no, effective_at, terms, created_by)
  values (ctx.tenant_id, ctx.data_category, v_pol.id, 1, now(),
    jsonb_build_object('simulated', true, 'premium', v_offer -> 'monthly', 'insurer_name', v_offer -> 'insurer_name',
      'excess', coalesce((r.excess_rule ->> 'amount')::numeric, (r.excess_rule ->> 'minimum')::numeric, 0),
      'addons', q.comparison_json -> 'addons'), auth.uid())
  returning id into v_ver;
  for v_line in select * from jsonb_array_elements(v_offer -> 'pets') loop
    continue when not (v_line ->> 'eligible')::boolean;
    p := app.pet_owned(p_category, (v_line ->> 'pet_id')::uuid);
    insert into public.policy_version_items (tenant_id, data_category, policy_version_id, insured_item_id, item_terms)
    values (ctx.tenant_id, ctx.data_category, v_ver, p.insured_item_id, jsonb_build_object(
      'role', 'pet', 'monthly_premium', v_line -> 'monthly', 'annual_limit', r.annual_limit,
      'per_incident_limit', r.per_incident_limit, 'excess_rule', r.excess_rule, 'reimbursement_pct', r.reimbursement_pct));
    insert into public.policy_premium_rates (tenant_id, data_category, policy_id, section_code, insured_item_id, amount, frequency,
      effective_from, source, status, included_in_policy, created_by)
    values (ctx.tenant_id, ctx.data_category, v_pol.id, 'pet', p.insured_item_id, (v_line ->> 'monthly')::numeric, 'monthly',
      current_date, 'broker', 'pending', true, auth.uid());
    perform app.pet_log(p, 'Demo application submitted (' || v_pol.reference || ').');
  end loop;
  update public.customer_quote_requests set status = 'accepted', updated_at = now(),
    comparison_json = comparison_json || jsonb_build_object('policy_id', v_pol.id, 'selected_rule_id', r.id)
   where id = q.id;
  update public.leads l set status = 'accepted', policy_id = v_pol.id, next_action = 'Await insurer confirmation', updated_at = now()
    from public.quotes qq where qq.id = q.released_quote_id and l.id = qq.lead_id;
  return jsonb_build_object('policy_id', v_pol.id, 'reference', v_pol.reference, 'replayed', false);
end;
$$;

create or replace function app.pet_demo_confirm(p_category text, p_policy_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ctx record;
  v_pol public.policies;
  p public.pets;
begin
  select * into ctx from app.pet_ctx(p_category);
  if ctx.data_category <> 'sample' then
    raise exception using message = 'forbidden', detail = 'Simulated confirmation is only available in the demo.', errcode = '42501';
  end if;
  select * into v_pol from public.policies x
   where x.id = p_policy_id and x.customer_id = ctx.customer_id and x.data_category = 'sample' and x.cover_type = 'pet' for update;
  if v_pol.id is null then raise exception using message = 'not_found', detail = 'Application not found.', errcode = 'P0002'; end if;
  if v_pol.status <> 'application_submitted' then
    return jsonb_build_object('policy_id', v_pol.id, 'status', v_pol.status);
  end if;
  update public.policies set status = 'in_force', underwriting_status = 'decided', source = 'verified',
    policy_number = 'DEMO-' || upper(substr(v_pol.id::text, 1, 8)), inception_date = current_date,
    renewal_date = (current_date + interval '1 year')::date, updated_at = now()
   where id = v_pol.id returning * into v_pol;
  update public.policy_premium_rates set status = 'confirmed', source = 'insurer' where policy_id = v_pol.id;
  update public.policy_versions set terms = terms || jsonb_build_object('confirmation_source', 'simulated_insurer') where policy_id = v_pol.id;
  for p in select x.* from public.pets x
             join public.policy_version_items vi on vi.insured_item_id = x.insured_item_id
             join public.policy_versions v on v.id = vi.policy_version_id
            where v.policy_id = v_pol.id loop
    update public.insured_items set status = 'covered', updated_at = now() where id = p.insured_item_id;
    insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on)
    values (p.tenant_id, p.data_category, p.id, 'renewal', 'Policy renewal', v_pol.renewal_date);
    perform app.pet_log(p, 'Simulated insurer confirmation received (' || v_pol.policy_number || ').');
  end loop;
  update public.leads set status = 'live', next_action = null, updated_at = now() where policy_id = v_pol.id;
  return jsonb_build_object('policy_id', v_pol.id, 'status', v_pol.status, 'policy_number', v_pol.policy_number);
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
  v_pol uuid;
  v_ver uuid;
  v_at timestamptz := coalesce(nullif(p_claim ->> 'incident_on', '')::date::timestamptz, now());
  v_desc text := left(trim(coalesce(p_claim ->> 'description', '')), 2000);
begin
  select * into ctx from app.pet_ctx(p_category);
  select cl.* into c from public.claim_events e join public.claims cl on cl.id = e.claim_id
   where e.idempotency_key = 'pet:' || p_key and cl.person_id = p.person_id limit 1;
  if c.id is not null then return jsonb_build_object('id', c.id, 'reference', c.reference); end if;
  if v_desc = '' then raise exception using message = 'validation', detail = 'Tell us what happened.', errcode = '22023'; end if;
  if v_at > now() + interval '1 day' then raise exception using message = 'validation', detail = 'The incident date cannot be in the future.', errcode = '22023'; end if;
  select po.id, v.id into v_pol, v_ver
    from public.policy_version_items vi join public.policy_versions v on v.id = vi.policy_version_id and v.superseded_at is null
    join public.policies po on po.id = v.policy_id
   where vi.insured_item_id = p.insured_item_id and po.status in ('in_force', 'reinstated')
   order by po.created_at desc limit 1;
  if v_pol is null then
    raise exception using message = 'validation', detail = p.name || ' needs an active policy before a claim can be reported.', errcode = '22023';
  end if;
  insert into public.claims (tenant_id, data_category, person_id, policy_id, policy_version_id, original_policy_version_id,
    incident_at, incident_time_unknown, incident_type, description, status, owner_member_id, next_action, due_at, created_by,
    intake_source, amount_claimed)
  values (p.tenant_id, p.data_category, p.person_id, v_pol, v_ver, v_ver, v_at, true,
    case when p_claim ->> 'incident_type' in ('accident', 'illness', 'routine') then p_claim ->> 'incident_type' else 'accident' end,
    v_desc, 'awaiting_evidence', ctx.member_id, 'Upload the vet invoice and treatment notes', now() + interval '3 days', auth.uid(),
    'customer', nullif(p_claim ->> 'amount', '')::numeric)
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
  ctx record;
begin
  select * into ctx from app.pet_ctx(p_category);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.trading_name, 'phone', s.phone, 'suburb', s.suburb, 'city', s.city,
      'address', s.address_formatted, 'after_hours', s.after_hours_available, 'hours', s.operating_hours,
      'trades', (select jsonb_agg(t.code) from public.service_provider_trades st join public.service_trade_types t on t.id = st.trade_type_id where st.provider_id = s.id)
    ) order by s.after_hours_available desc, s.trading_name)
    from public.service_providers s
    where s.tenant_id = ctx.tenant_id and s.data_category = ctx.data_category and s.active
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
  v_msg text := left(trim(coalesce(p_service ->> 'message', '')), 1000);
  v_addr text := left(coalesce(nullif(trim(p_service ->> 'address'), ''), 'To be confirmed'), 300);
begin
  select * into ctx from app.pet_ctx(p_category);
  select * into v_trade from public.service_trade_types t
   where t.tenant_id = p.tenant_id and t.data_category = p.data_category and t.code = p_service ->> 'trade' and t.code like 'pet\_%' and t.active;
  if v_trade.id is null then raise exception using message = 'validation', detail = 'Choose a service.', errcode = '22023'; end if;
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

-- Public wrappers -----------------------------------------------------------------
create or replace function public.pet_household(p_category text default 'sample')
returns jsonb language sql stable security invoker set search_path = '' as $$ select app.pet_household(p_category) $$;

create or replace function public.pet_save(p_pet jsonb, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_save(p_category, p_pet) $$;

create or replace function public.pet_add_record(p_pet_id uuid, p_kind text, p_record jsonb, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_add_record(p_category, p_pet_id, p_kind, p_record) $$;

create or replace function public.pet_register_file(p_pet_id uuid, p_file jsonb, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_register_file(p_category, p_pet_id, p_file) $$;

create or replace function public.pet_request_quotes(p_pet_ids uuid[], p_key text, p_tier text default null, p_addons text[] default '{}', p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_request_quotes(p_category, p_pet_ids, p_tier, p_addons, p_key) $$;

create or replace function public.pet_broker_assist(p_pet_id uuid, p_topic text, p_message text default null, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_broker_assist(p_category, p_pet_id, p_topic, p_message) $$;

create or replace function public.pet_apply(p_request_id uuid, p_rule_id uuid, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_apply(p_category, p_request_id, p_rule_id) $$;

create or replace function public.pet_demo_confirm(p_policy_id uuid, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_demo_confirm(p_category, p_policy_id) $$;

create or replace function public.pet_report_claim(p_pet_id uuid, p_claim jsonb, p_key text, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_report_claim(p_category, p_pet_id, p_claim, p_key) $$;

create or replace function public.pet_service_providers(p_trade text default null, p_area text default null, p_category text default 'sample')
returns jsonb language sql stable security invoker set search_path = '' as $$ select app.pet_service_providers(p_category, p_trade, p_area) $$;

create or replace function public.pet_request_service(p_pet_id uuid, p_service jsonb, p_category text default 'sample')
returns jsonb language sql security invoker set search_path = '' as $$ select app.pet_request_service(p_category, p_pet_id, p_service) $$;

do $$
declare
  f record;
begin
  for f in
    select n.nspname, p.oid::regprocedure as sig, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('app', 'public') and p.proname in (
       'pet_ctx', 'pet_owned', 'pet_log', 'pet_rate', 'pet_json', 'pet_household', 'pet_save', 'pet_add_record',
       'pet_register_file', 'pet_request_quotes', 'pet_broker_assist', 'pet_apply', 'pet_demo_confirm',
       'pet_report_claim', 'pet_service_providers', 'pet_request_service')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname not in ('pet_ctx', 'pet_owned', 'pet_log', 'pet_rate', 'pet_json') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

commit;
