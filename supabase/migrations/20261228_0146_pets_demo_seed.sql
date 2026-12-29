-- B-Covered Pets demo data. Everything here is sample data with fictional insurers.
-- Re-running is a no-op once the seed exists.

begin;

create or replace function pg_temp.pid(k text) returns uuid language sql immutable as $$ select md5('bcovered-pets-demo:' || k)::uuid $$;

do $$
declare
  t constant uuid := 'a0000000-0000-4000-8000-000000000001';
  cat constant text := 'sample';
  actor uuid;
  demo_cust uuid;
  demo_person uuid;
  members uuid[];
  insurers_n text[] := array['Pawprint Mutual (Demo)', 'Sunbird Pet Cover (Demo)', 'Kudu & Co Pet (Demo)', 'Aloe Tail Insurance (Demo)', 'Fynbos Friends (Demo)'];
  firsts text[] := array['Lindiwe','Pieter','Ayesha','Sipho','Megan','Kagiso','Fatima','Johan','Nomsa','Ravi','Chloe','Bongani','Zanele','Daniel','Priya','Themba','Anika','Lwazi','Sarah','Yusuf','Nandi','Gareth','Refilwe','Imran','Elmarie','Kabelo','Tanya','Musa','Leila'];
  lasts text[] := array['Dlamini','van Wyk','Patel','Nkosi','Smith','Mokoena','Moosa','Botha','Zulu','Naidoo','Jacobs','Mthembu','Khumalo','Pillay','Govender','Sithole','Pretorius','Ndlovu','Adams','Khan','Mahlangu','Fourie','Molefe','Ismail','du Plessis','Tau','Coetzee','Cele','Hendricks'];
  cities text[] := array['Pretoria','Johannesburg','Cape Town','Durban','Gqeberha','Bloemfontein'];
  dog_names text[] := array['Bella','Max','Luna','Charlie','Nala','Rocky','Daisy','Simba','Milo','Ruby','Bruno','Coco','Zeus','Lola','Buddy','Mila','Oscar','Kiki','Toby','Zara','Rex','Pepper','Jax','Honey','Bailey','Sasha','Duke','Willow','Biscuit','Nova','Oreo','Maple'];
  cat_names text[] := array['Whiskers','Shadow','Ginger','Misty','Oliver','Cleo','Felix','Poppy','Smokey','Tigger','Mochi','Socks','Leo','Pumpkin','Salem','Mimi'];
  i int; j int; n int := 0; cnt int;
  c_id uuid; pe_id uuid; m_id uuid;
  sp text; br public.pet_breeds; pet public.pets;
  r public.pet_product_rules;
  rate jsonb;
  pol uuid; ver uuid; ins uuid; clm uuid; ld uuid; qt uuid; rq uuid;
  st text; inc date; prem numeric;
  vets uuid[] := '{}';
  offers jsonb;
  prov uuid;
  photo text;
begin
  if exists (select 1 from public.insurers where id = pg_temp.pid('insurer1')) then
    raise notice 'Pets demo seed already present';
    return;
  end if;

  select u.id, u.customer_id into actor, demo_cust from public.app_users u where u.email = 'thandi.walkthrough@example.demo';
  if demo_cust is null then raise exception 'Demo customer thandi.walkthrough@example.demo is missing'; end if;
  select cp.person_id into demo_person from public.customer_persons cp where cp.customer_id = demo_cust and cp.data_category = cat limit 1;
  select array_agg(s.id order by s.full_name) into members from public.sales_team_members s
   where s.tenant_id = t and coalesce(s.status, 'active') = 'active' and s.email like '%.demo';
  if members is null then
    select array_agg(s.id) into members from public.sales_team_members s where s.tenant_id = t;
  end if;

  -- Insurers and products
  for i in 1..5 loop
    insert into public.insurers (id, name, is_fictional, provider_type) values (pg_temp.pid('insurer' || i), insurers_n[i], true, 'insurer');
  end loop;

  create temp table seed_products (k int, ins int, name text, tier text, summary text, species text[], dog numeric, catp numeric, other numeric,
    annual numeric, incident numeric, excess jsonb, reimb numeric, illness_wait int, disc numeric, pay text[], maxdog int, maxcat int, excluded text[]) on commit drop;
  insert into seed_products values
    (1, 1, 'Safe Paws Accident', 'accident', 'Help with accidental injuries for dogs and cats.', '{dog,cat}', 95, 75, null, 18000, 9000, '{"kind":"percent","pct":10,"minimum":200}', 100, null, 5, '{reimbursement}', 12, 12, '{}'),
    (2, 1, 'Safe Paws Plus', 'standard', 'Accident cover with limited illness benefits.', '{dog,cat}', 210, 165, null, 35000, 15000, '{"kind":"fixed","amount":500}', 80, 30, 5, '{reimbursement}', 10, 11, '{French Bulldog,Pug}'),
    (3, 2, 'Sunbird Everyday', 'standard', 'Everyday accident and illness support with a claim card.', '{dog,cat}', 235, 185, null, 40000, 12000, '{"kind":"percent","pct":15,"minimum":300}', 100, 60, 10, '{claim_card,reimbursement}', 9, 11, '{}'),
    (4, 2, 'Sunbird Complete', 'comprehensive', 'Broad accident and illness cover with optional extras.', '{dog,cat}', 360, 290, null, 65000, 25000, '{"kind":"percent","pct":10,"minimum":250}', 100, 30, 10, '{claim_card,direct_to_vet}', 9, 10, '{Boerboel}'),
    (5, 3, 'Kudu Care', 'comprehensive', 'Comprehensive cover that also accepts rabbits and birds.', '{dog,cat,rabbit,bird}', 390, 310, 140, 75000, 30000, '{"kind":"fixed","amount":500}', 80, 30, 7.5, '{reimbursement,direct_to_vet}', 9, 10, '{}'),
    (6, 4, 'Aloe Tail Premier', 'premium', 'Premium cover with routine care included.', '{dog,cat}', 520, 420, null, 100000, 40000, '{"kind":"fixed","amount":350}', 90, 30, 10, '{direct_to_vet,reimbursement}', 8, 10, '{Great Dane}'),
    (7, 5, 'Fynbos Accident', 'accident', 'Simple accident-only protection.', '{dog,cat}', 85, 70, null, 15000, 7500, '{"kind":"percent","pct":15,"minimum":150}', 100, null, 0, '{reimbursement}', 12, 14, '{}'),
    (8, 5, 'Fynbos Family', 'premium', 'Premium family cover with a generous multi-pet discount.', '{dog,cat}', 560, 450, null, 120000, 50000, '{"kind":"percent","pct":10,"minimum":300}', 100, 30, 15, '{claim_card,direct_to_vet,reimbursement}', 9, 11, '{}');

  for i in 1..8 loop
    declare s record; b record; av text; begin
      select * into s from seed_products where k = i;
      insert into public.products (id, provider_id, line, name, product_code, fais_category, is_active)
      values (pg_temp.pid('product' || i), pg_temp.pid('insurer' || s.ins), 'short_term_personal', s.name, 'PET-DEMO-' || i, 'st_personal', true);
      insert into public.product_versions (id, product_id, version, effective_from, rules, source, source_reference)
      values (pg_temp.pid('pv' || i), pg_temp.pid('product' || i), 1, '2026-01-01', '{"demo":true,"vertical":"pet"}', 'manual', 'pets-demo');
      insert into public.pet_product_rules (id, tenant_id, data_category, product_version_id, tier, summary, underwriter_name, species,
        min_age_weeks, max_entry_age_years, excluded_breeds, base_monthly_premium, rating_factors, annual_limit, per_incident_limit,
        excess_rule, reimbursement_pct, waiting_periods, pre_existing_terms, multi_pet_discount_pct, max_pets_per_policy,
        claims_payment_methods, wording_summary, partnership_status, verification_status, published)
      values (pg_temp.pid('rule' || i), t, cat, pg_temp.pid('pv' || i), s.tier, s.summary, insurers_n[s.ins], s.species, 8,
        jsonb_build_object('dog', s.maxdog, 'dog_giant', s.maxdog - 2, 'cat', s.maxcat, 'rabbit', 6, 'bird', 15),
        s.excluded,
        jsonb_strip_nulls(jsonb_build_object('dog', s.dog, 'cat', s.catp, 'rabbit', s.other, 'bird', s.other)),
        '{"age_bands":[{"under_years":1,"factor":0.95},{"under_years":5,"factor":1},{"under_years":8,"factor":1.2},{"under_years":99,"factor":1.45}],"size":{"small":0.95,"medium":1,"large":1.1,"giant":1.25}}',
        s.annual, s.incident, s.excess, s.reimb,
        jsonb_strip_nulls(jsonb_build_object('accident', case when i % 2 = 0 then 2 else 0 end, 'illness', s.illness_wait,
          'routine', case when s.tier in ('comprehensive', 'premium') then 30 end,
          'hereditary', case when s.tier in ('comprehensive', 'premium') then 365 end)),
        case when s.tier = 'premium' then 'Pre-existing conditions are excluded for the first 12 months, then reviewed.'
             else 'Conditions present before cover starts are excluded.' end,
        s.disc, 8, s.pay,
        'Illustrative demo wording for ' || s.name || '. This is a fictional product used for demonstration only.',
        'demo', 'demo', true);

      for b in select * from (values
        ('accident', 'Accidental injury', array['included','included','included','included']),
        ('illness', 'Illness', array['excluded','limited','included','included']),
        ('hospitalisation', 'Hospitalisation', array['limited','included','included','included']),
        ('surgery', 'Surgery', array['limited','included','included','included']),
        ('routine', 'Routine care', array['excluded','excluded','optional','included']),
        ('dental', 'Dental care', array['excluded','excluded','optional','optional']),
        ('hereditary', 'Hereditary conditions', array['excluded','excluded','optional','optional']),
        ('liability', 'Third-party liability', array['optional','optional','optional','optional'])
      ) v(key, label, avs) loop
        av := b.avs[array_position(array['accident','standard','comprehensive','premium'], s.tier)];
        insert into public.pet_benefits (tenant_id, data_category, product_rule_id, benefit_key, label, availability, annual_limit, waiting_days, addon_monthly_premium, notes)
        values (t, cat, pg_temp.pid('rule' || i), b.key, b.label, av,
          case when av = 'excluded' then null
               when b.key = 'routine' then case when s.tier = 'premium' then 3000 else 2000 end
               when b.key = 'dental' then 4000
               when b.key = 'liability' then 100000
               when b.key = 'hereditary' then 15000
               when av = 'limited' then round(s.annual * 0.4)
               else s.annual end,
          case when av = 'excluded' then null when b.key = 'accident' then 0 when b.key = 'hereditary' then 365
               when b.key in ('routine', 'dental') then 30 else coalesce(s.illness_wait, 0) end,
          case when av = 'optional' then case b.key when 'routine' then 60 when 'dental' then 35 when 'hereditary' then 55 else 25 end end,
          case when av = 'limited' then 'Capped at a lower sub-limit' end);
      end loop;
    end;
  end loop;

  -- Service trades and providers
  insert into public.service_trade_types (id, tenant_id, data_category, code, label)
  select pg_temp.pid('trade:' || code), t, cat, code, label from (values
    ('pet_vet', 'Veterinary appointment'), ('pet_emergency_vet', 'Emergency vet'), ('pet_grooming', 'Grooming'),
    ('pet_boarding', 'Boarding'), ('pet_sitting', 'Pet sitting'), ('pet_walking', 'Dog walking'),
    ('pet_transport', 'Pet transport'), ('pet_training', 'Training'), ('pet_supplies', 'Pet supplies'), ('pet_lost', 'Lost pet notice')
  ) v(code, label)
  on conflict (tenant_id, data_category, code) do nothing;

  for i in 1..12 loop
    declare names text[] := array['Jacaranda Vet Clinic (Demo)','Menlyn Animal Hospital (Demo)','Rosebank Pet Clinic (Demo)','Sandton 24h Vet (Demo)','Sea Point Vets (Demo)','Umhlanga Animal Care (Demo)','Fluffy Tails Grooming (Demo)','Happy Kennels Boarding (Demo)','Paw Patrol Sitters (Demo)','Wag & Walk (Demo)','PetRide Transport (Demo)','Good Dog Academy (Demo)'];
      subs text[] := array['Hatfield','Menlyn','Rosebank','Sandton','Sea Point','Umhlanga','Brooklyn','Centurion','Parkhurst','Waterkloof','Midrand','Faerie Glen'];
      cty text[] := array['Pretoria','Pretoria','Johannesburg','Johannesburg','Cape Town','Durban','Pretoria','Pretoria','Johannesburg','Pretoria','Johannesburg','Pretoria'];
      tr text[] := array['pet_vet','pet_vet','pet_vet','pet_vet','pet_vet','pet_vet','pet_grooming','pet_boarding','pet_sitting','pet_walking','pet_transport','pet_training'];
    begin
      prov := pg_temp.pid('prov' || i);
      insert into public.service_providers (id, tenant_id, data_category, trading_name, contact_person, phone, email, operating_hours,
        after_hours_available, preferred, active, suburb, city, address_formatted, internal_notes)
      values (prov, t, cat, names[i], 'Demo contact', '012 555 ' || lpad((1000 + i)::text, 4, '0'), 'pets' || i || '@example.demo',
        case when i in (2, 4, 6) then '{"summary":"Open 24 hours"}'::jsonb else '{"summary":"Mon to Sat, 08:00 to 17:00"}'::jsonb end,
        i in (2, 4, 6), i <= 4, true, subs[i], cty[i], subs[i] || ', ' || cty[i], 'Fictional pets demo provider');
      insert into public.service_provider_trades (provider_id, data_category, trade_type_id) values (prov, cat, pg_temp.pid('trade:' || tr[i]));
      if i in (2, 4, 6) then
        insert into public.service_provider_trades (provider_id, data_category, trade_type_id) values (prov, cat, pg_temp.pid('trade:pet_emergency_vet'));
      end if;
      insert into public.service_provider_areas (provider_id, data_category, area_label, area_kind) values
        (prov, cat, subs[i], 'suburb'), (prov, cat, cty[i], 'town');
      if i <= 6 then vets := vets || prov; end if;
    end;
  end loop;

  -- Commission scale
  insert into public.commission_scales (id, tenant_id, data_category, name, product_line, cover_section, is_active, scenario_id)
  values (pg_temp.pid('scale'), t, cat, 'Pet insurance ongoing 12.5% (Demo)', 'short_term_personal', 'pet', true, 'pets-demo');
  insert into public.commission_scale_versions (id, tenant_id, data_category, scale_id, version_no, earning_type, calc_method, basis, rate, effective_from, match_specificity, scenario_id)
  values (pg_temp.pid('scalev'), t, cat, pg_temp.pid('scale'), 1, 'ongoing', 'percent', 'eligible_monthly_premium', 0.125, '2026-01-01', 30, 'pets-demo');

  -- Customers and pets
  for i in 0..29 loop
    if i = 0 then
      c_id := demo_cust; pe_id := demo_person; cnt := 3;
      select assigned_member_id into m_id from public.customers where id = c_id;
      m_id := coalesce(m_id, members[1]);
    else
      c_id := pg_temp.pid('cust' || i); pe_id := pg_temp.pid('person' || i);
      m_id := members[1 + (i % cardinality(members))];
      cnt := case when i <= 18 then 2 else 1 end;
      insert into public.customers (id, tenant_id, data_category, customer_type, full_name, email, phone, region, status, is_synthetic,
        data_origin, source_system, source_ref, assigned_member_id)
      values (c_id, t, cat, 'personal', firsts[i] || ' ' || lasts[i], lower(firsts[i]) || '.pets@example.demo',
        '082 555 ' || lpad((2000 + i)::text, 4, '0'), cities[1 + i % 6], 'active', true, 'demo', 'pets_demo', 'pets-demo-' || i, m_id);
      insert into public.persons (id, tenant_id, data_category, first_names, surname, is_synthetic, assigned_member_id, contact_stage)
      values (pe_id, t, cat, firsts[i], lasts[i], true, m_id, 'client');
      insert into public.customer_persons (tenant_id, data_category, customer_id, person_id, role, is_primary)
      values (t, cat, c_id, pe_id, 'self', true);
    end if;
    insert into public.customer_consents (tenant_id, customer_id, purpose, granted, source, notice_version)
    values (t, c_id, 'pet_health_sharing', true, 'pets_demo', 'privacy-2026-01');

    for j in 1..cnt loop
      n := n + 1;
      if n = 1 then sp := 'dog'; select * into br from public.pet_breeds where species = 'dog' and name = 'Beagle';
      elsif n = 2 then sp := 'cat'; select * into br from public.pet_breeds where species = 'cat' and name = 'Domestic Shorthair';
      elsif n = 3 then sp := 'dog'; select * into br from public.pet_breeds where species = 'dog' and name = 'Jack Russell Terrier';
      else
        sp := case when n in (17, 38) then 'rabbit' when n = 26 then 'bird' when n = 44 then 'reptile' when n = 49 then 'other'
                   when n % 3 = 0 then 'cat' else 'dog' end;
        select * into br from public.pet_breeds b where b.species = sp order by md5(b.name || n) limit 1;
      end if;
      photo := case sp when 'dog' then (array['dog','dog2','dog3'])[1 + n % 3] when 'cat' then (array['cat','cat2','cat3'])[1 + n % 3] else sp end;
      if n = 1 then photo := 'dog'; elsif n = 2 then photo := 'cat'; elsif n = 3 then photo := 'dog3'; end if;

      declare pname text := case when n = 1 then 'Bella' when n = 2 then 'Ginger' when n = 3 then 'Milo'
        when sp = 'dog' then dog_names[1 + n % 32] when sp = 'cat' then cat_names[1 + n % 16]
        when sp = 'rabbit' then (array['Clover','Thumper'])[1 + n % 2] when sp = 'bird' then 'Sunny'
        when sp = 'reptile' then 'Spike' else 'Peanut' end;
        dob date := case when n = 1 then current_date - 1300 when n = 2 then current_date - 900 when n = 3 then current_date - 200
                         else current_date - (180 + (n * 137) % 2600) end;
      begin
        insert into public.insured_items (id, tenant_id, data_category, person_id, item_type, status, display_label, details)
        values (pg_temp.pid('item' || n), t, cat, pe_id, 'pet', 'awaiting_cover', pname,
          jsonb_build_object('species', sp, 'breed', br.name, 'pet_id', pg_temp.pid('pet' || n), 'source', 'pets_demo'));
        insert into public.pets (id, tenant_id, data_category, customer_id, person_id, insured_item_id, name, species, breed_id, breed, gender,
          sterilised, date_of_birth, colour, weight_kg, acquisition_date, household, microchip_number, lifestyle, activity_level,
          demo_photo_key, retention_until, attributes, created_at)
        values (pg_temp.pid('pet' || n), t, cat, c_id, pe_id, pg_temp.pid('item' || n), pname, sp, br.id, br.name,
          case when n % 2 = 1 then 'female' else 'male' end, sp in ('dog', 'cat') and n % 4 <> 3, dob,
          (array['Tricolour','Ginger','White and tan','Black','Grey','Cream','Brown'])[1 + (n - 1) % 7],
          case sp when 'dog' then case br.size_class when 'small' then 7 when 'medium' then 14 when 'large' then 30 else 50 end
                  when 'cat' then 4.5 when 'rabbit' then 2 else 0.5 end,
          dob + 70, (select full_name from public.customers where id = c_id) || ' household',
          case when sp in ('dog', 'cat') then '9000000' || lpad(n::text, 8, '0') end,
          case when sp = 'dog' then 'indoor_outdoor' else 'indoor' end,
          (array['moderate','high','low'])[1 + n % 3], photo, (current_date + interval '5 years')::date,
          '{"demo":true}', now() - interval '200 days' + (n || ' minutes')::interval)
        returning * into pet;
      end;

      insert into public.pet_owners (tenant_id, data_category, pet_id, customer_id, person_id, relationship, is_primary)
      values (t, cat, pet.id, c_id, pe_id, 'owner', true);

      prov := vets[1 + i % 6];
      insert into public.pet_vets (id, tenant_id, data_category, pet_id, service_provider_id, practice_name, vet_name, phone, email, address)
      select pg_temp.pid('pvet' || n), t, cat, pet.id, s.id, s.trading_name, 'Dr Demo', s.phone, s.email, s.address_formatted
        from public.service_providers s where s.id = prov;

      if sp in ('dog', 'cat', 'rabbit') then
        insert into public.pet_vaccinations (tenant_id, data_category, pet_id, vaccine, administered_on, next_due_on, pet_vet_id)
        values (t, cat, pet.id, case sp when 'dog' then '5-in-1' when 'cat' then '3-in-1' else 'Myxomatosis' end,
          current_date - (300 + n % 60), current_date + (case when n = 1 then 12 else 10 + (n * 23) % 300 end), pg_temp.pid('pvet' || n));
        insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on)
        select t, cat, pet.id, 'vaccination', v.vaccine || ' vaccination', v.next_due_on from public.pet_vaccinations v where v.pet_id = pet.id;
      end if;
      if n % 4 = 1 then
        insert into public.pet_medical_history (tenant_id, data_category, pet_id, kind, title, details, occurred_on, ongoing, pet_vet_id)
        values (t, cat, pet.id, case when n % 8 = 1 then 'allergy' else 'condition' end,
          case when n % 8 = 1 then 'Chicken sensitivity' else 'Ear infection' end,
          'Demo medical record.', current_date - 150, n % 8 = 1, pg_temp.pid('pvet' || n));
      end if;
      insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on)
      values (t, cat, pet.id, 'checkup', 'Annual check-up', current_date + 30 + (n * 11) % 200);

      -- Cover state: 0-5 in force, 6 pending, 7 quoting, 8-9 uninsured
      declare mode int := case when n = 1 then 0 when n = 2 then 6 when n = 3 then 7 else n % 10 end;
        rk int := 1 + (n * 3) % 8;
      begin
        if n = 1 then rk := 5; end if;
        if sp in ('rabbit', 'bird') then rk := 5; end if;
        if sp in ('reptile', 'other') then mode := 9; end if;
        select * into r from public.pet_product_rules where id = pg_temp.pid('rule' || rk);
        rate := app.pet_rate(r, pet, cnt, '{}');
        if not (rate ->> 'eligible')::boolean then
          select * into r from public.pet_product_rules where id = pg_temp.pid('rule1');
          rate := app.pet_rate(r, pet, cnt, '{}');
          if not (rate ->> 'eligible')::boolean then mode := 9; end if;
        end if;
        select pr.provider_id into ins from public.product_versions pv join public.products pr on pr.id = pv.product_id where pv.id = r.product_version_id;
        prem := (rate ->> 'monthly')::numeric;

        if mode <= 6 then
          st := case when mode = 6 then 'application_submitted' else 'in_force' end;
          inc := current_date - (60 + (n * 17) % 280);
          pol := pg_temp.pid('pol' || n); ver := pg_temp.pid('polv' || n);
          insert into public.policies (id, tenant_id, data_category, data_origin, customer_id, line, cover_type, provider_id, product_version_id,
            policy_number, origin, status, underwriting_status, premium_amount, premium_frequency, inception_date, renewal_date, source, source_ref)
          values (pol, t, cat, 'demo', c_id, 'short_term_personal', 'pet', ins, r.product_version_id,
            case when mode < 6 then 'DEMO-PET-' || lpad(n::text, 4, '0') end, 'placed', st,
            case when mode < 6 then 'decided' else 'not_started' end, prem, 'monthly',
            case when mode < 6 then inc end, case when mode < 6 then (inc + interval '1 year')::date end,
            case when mode < 6 then 'verified' else 'declared' end, 'pets-demo-' || n);
          insert into public.policy_cover (tenant_id, data_category, policy_id, person_id, customer_id) values (t, cat, pol, pe_id, c_id);
          insert into public.policy_versions (id, tenant_id, data_category, policy_id, version_no, effective_at, terms)
          values (ver, t, cat, pol, 1, inc, jsonb_build_object('simulated', true, 'premium', prem,
            'excess', coalesce((r.excess_rule ->> 'amount')::numeric, (r.excess_rule ->> 'minimum')::numeric),
            'confirmation_source', case when mode < 6 then 'simulated_insurer' end));
          insert into public.policy_version_items (tenant_id, data_category, policy_version_id, insured_item_id, item_terms)
          values (t, cat, ver, pet.insured_item_id, jsonb_build_object('role', 'pet', 'monthly_premium', prem, 'annual_limit', r.annual_limit,
            'per_incident_limit', r.per_incident_limit, 'excess_rule', r.excess_rule, 'reimbursement_pct', r.reimbursement_pct));
          insert into public.policy_premium_rates (tenant_id, data_category, policy_id, section_code, insured_item_id, amount, frequency, effective_from, source, status, included_in_policy)
          values (t, cat, pol, 'pet', pet.insured_item_id, prem, 'monthly', inc, 'insurer', case when mode < 6 then 'confirmed' else 'pending' end, true);
          insert into public.leads (tenant_id, data_category, customer_id, line, product_category, status, urgency, source, policy_id, qualification, last_activity_at)
          values (t, cat, c_id, 'personal', 'pet', case when mode < 6 then 'live' else 'accepted' end, 'low', 'website', pol,
            jsonb_build_object('pet_ids', jsonb_build_array(pet.id)), now() - interval '5 days');
          if mode < 6 then
            update public.insured_items set status = 'covered' where id = pet.insured_item_id;
            insert into public.pet_reminders (tenant_id, data_category, pet_id, kind, title, due_on)
            values (t, cat, pet.id, 'renewal', 'Policy renewal', (inc + interval '1 year')::date);
            insert into public.commission_earnings (tenant_id, data_category, customer_id, person_id, policy_id, insurer_id, scale_version_id,
              earning_type, calc_method, basis, period, section_code, eligible_amount, rate, gross_amount, event_ref, scenario_id, source_ref)
            values (t, cat, c_id, pe_id, pol, ins, pg_temp.pid('scalev'), 'ongoing', 'percent', 'eligible_monthly_premium',
              date_trunc('month', current_date)::date, 'pet', prem, 0.125, round(prem * 0.125, 2), 'pets-demo:' || n, 'pets-demo', 'pets-demo:' || n);
          end if;

          if mode < 6 and (n = 1 or n % 5 = 0) then
            clm := pg_temp.pid('claim' || n);
            st := case when n = 1 then 'closed' else (array['reported','awaiting_evidence','submitted_to_insurer','under_assessment','decision_received','closed'])[1 + (n / 5) % 6] end;
            insert into public.claims (id, tenant_id, data_category, person_id, policy_id, policy_version_id, original_policy_version_id,
              incident_at, incident_time_unknown, incident_type, description, status, owner_member_id, next_action, due_at, intake_source,
              amount_claimed, settlement_amount, decision, decision_source, submitted_at)
            values (clm, t, cat, pe_id, pol, ver, ver, (current_date - (10 + n % 30))::timestamptz, true,
              case when n % 2 = 1 then 'accident' else 'illness' end,
              case when n % 2 = 1 then 'Cut paw treated at the vet (demo claim).' else 'Stomach upset and overnight observation (demo claim).' end,
              st, m_id,
              case st when 'closed' then null when 'awaiting_evidence' then 'Upload the vet invoice and treatment notes' else 'Follow up with insurer' end,
              now() + interval '2 days', 'customer', 2400 + n * 90,
              case when st in ('closed', 'decision_received') then round((2400 + n * 90) * 0.75) end,
              case when st in ('closed', 'decision_received') then 'approved' end,
              case when st in ('closed', 'decision_received') then 'simulated_insurer' end,
              case when st not in ('reported', 'awaiting_evidence') then now() - interval '5 days' end);
            insert into public.claim_affected_items (tenant_id, data_category, claim_id, insured_item_id, display_label, item_type, snapshot, section_code, policy_version_id)
            values (t, cat, clm, pet.insured_item_id, pet.name, 'pet', jsonb_build_object('pet_id', pet.id), 'pet', ver);
            insert into public.claim_evidence_requirements (tenant_id, data_category, claim_id, label, status) values
              (t, cat, clm, 'Veterinary invoice', case when st in ('reported', 'awaiting_evidence') then 'outstanding' else 'received' end),
              (t, cat, clm, 'Treatment notes', case when st in ('reported', 'awaiting_evidence') then 'outstanding' else 'received' end);
            insert into public.claim_events (tenant_id, data_category, claim_id, event_type, to_status, note, visibility)
            values (t, cat, clm, 'created', st, 'Demo pet claim', 'shared');
            if st = 'closed' then
              insert into public.claim_transactions (tenant_id, data_category, claim_id, txn_type, payee, amount, status, txn_date, reference, source_ref)
              values (t, cat, clm, 'payment', 'Customer', round((2400 + n * 90) * 0.75), 'confirmed', current_date - 3, 'DEMO-PAY-' || n, 'pets-demo');
            end if;
          end if;
        elsif mode = 7 then
          ld := pg_temp.pid('lead' || n); qt := pg_temp.pid('quote' || n); rq := pg_temp.pid('rq' || n);
          insert into public.leads (id, tenant_id, data_category, customer_id, line, product_category, status, urgency, source, qualification, next_action, next_action_due_at, last_activity_at)
          values (ld, t, cat, c_id, 'personal', 'pet', 'quoting', 'medium', 'website', jsonb_build_object('pet_ids', jsonb_build_array(pet.id)),
            'Follow up on pet quotes', now() + interval '1 day', now() - interval '1 day');
          insert into public.quotes (id, tenant_id, data_category, lead_id, customer_id, product_category, risk_summary, status, is_simulated, released_at)
          values (qt, t, cat, ld, c_id, 'pet', jsonb_build_object('pet_ids', jsonb_build_array(pet.id)), 'released', true, now());
          select coalesce(jsonb_agg(jsonb_build_object('product_rule_id', x.id, 'insurer_name', x.iname, 'product_name', x.pname, 'tier', x.tier,
              'monthly', (x.rt ->> 'monthly')::numeric, 'annual', (x.rt ->> 'monthly')::numeric * 12, 'eligible_count', 1,
              'pets', jsonb_build_array(x.rt || jsonb_build_object('pet_id', pet.id, 'pet_name', pet.name)))), '[]'::jsonb) into offers
            from (select rr.id, rr.tier, ii.name iname, pr.name pname, app.pet_rate(rr, pet, 1, '{}') rt
                    from public.pet_product_rules rr join public.product_versions pv on pv.id = rr.product_version_id
                    join public.products pr on pr.id = pv.product_id join public.insurers ii on ii.id = pr.provider_id
                   where rr.tenant_id = t and rr.data_category = cat and rr.tier = 'comprehensive') x
           where (x.rt ->> 'eligible')::boolean;
          insert into public.quote_options (tenant_id, quote_id, insurer_id, option_label, monthly_premium, annual_premium, sum_insured, excess, conditions, assumptions, expires_at, source, is_simulated)
          select t, qt, pr.provider_id, (o ->> 'insurer_name') || ' · ' || (o ->> 'product_name'), (o ->> 'monthly')::numeric, (o ->> 'annual')::numeric,
            rr.annual_limit, coalesce((rr.excess_rule ->> 'amount')::numeric, (rr.excess_rule ->> 'minimum')::numeric),
            jsonb_build_array(jsonb_build_object('product_rule_id', rr.id, 'pets', o -> 'pets')), '["Demo quote. Simulated premium."]',
            now() + interval '30 days', 'pets_demo_adapter', true
            from jsonb_array_elements(offers) o join public.pet_product_rules rr on rr.id = (o ->> 'product_rule_id')::uuid
            join public.product_versions pv on pv.id = rr.product_version_id join public.products pr on pr.id = pv.product_id;
          insert into public.customer_quote_requests (id, tenant_id, data_category, person_id, customer_id, reference, status, cover_requested, item_ids,
            notes, released_quote_id, idempotency_key, comparison_json, comparison_source, comparison_at)
          values (rq, t, cat, pe_id, c_id, app.next_number(t, 'quote_request', cat), 'offers_ready', 'Pet insurance · comprehensive',
            array[pet.insured_item_id], 'Demo pet quote request', qt, 'pets-demo-' || n,
            jsonb_build_object('simulated', true, 'tier', 'comprehensive', 'addons', '[]'::jsonb, 'offers', offers), 'pets_demo_adapter', now());
        elsif mode = 8 then
          insert into public.leads (tenant_id, data_category, customer_id, line, product_category, status, urgency, source, qualification, next_action, next_action_due_at, last_activity_at)
          values (t, cat, c_id, 'personal', 'pet', 'qualified', 'medium', 'website', jsonb_build_object('pet_ids', jsonb_build_array(pet.id)),
            'Prepare pet quotes', now() + interval '2 days', now() - interval '2 days');
        end if;
      end;

      insert into public.client_interactions (tenant_id, data_category, kind, body, person_id, customer_id, subject_table, subject_id,
        business_line, created_by, idempotency_key, direction, event, occurred_at)
      values (t, cat, 'note', pet.name || ' was added to My Pets.', pe_id, c_id, 'pets', pet.id, 'short_term_personal', actor,
        'pets-demo:' || n, 'inbound', 'logged', now() - interval '40 days');

      if n = 1 or n % 9 = 0 then
        insert into public.concierge_requests (tenant_id, data_category, reference, person_id, customer_id, insured_item_id, request_kind, title,
          status, next_action, responsible_party, owner_member_id, details)
        values (t, cat, app.next_number(t, 'concierge_request', cat), pe_id, c_id, pet.insured_item_id, 'pet_service', 'Grooming · ' || pet.name,
          'with_concierge', 'Confirm booking time', 'concierge', m_id,
          jsonb_build_object('pet_id', pet.id, 'trade', 'pet_grooming', 'provider_name', 'Fluffy Tails Grooming (Demo)'));
      end if;
      if n = 2 or n % 11 = 0 then
        insert into public.tasks (tenant_id, data_category, customer_id, person_id, subject_table, subject_id, kind, audience, title, detail, due_date, dedupe_key)
        values (t, cat, c_id, pe_id, 'pets', pet.id, 'document_request', 'customer', 'Upload vaccination card',
          'Add ' || pet.name || '''s vaccination card to Documents.', now() + interval '7 days', 'pets-demo-task:' || n);
      end if;
    end loop;
  end loop;
end $$;

commit;
