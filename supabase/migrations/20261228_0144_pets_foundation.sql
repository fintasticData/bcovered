-- B-Covered Pets foundation.
-- Each pet is linked to an insured_items row (item_type 'pet'), so policies, quotes,
-- claims and concierge requests keep using the existing insurance tables.

begin;

-- 1. Extend existing vocabularies -------------------------------------------------
alter table public.insured_items drop constraint if exists insured_items_item_type_check;
alter table public.insured_items add constraint insured_items_item_type_check
  check (item_type in ('vehicle', 'building', 'contents', 'equipment', 'pet'));

alter table public.policies drop constraint if exists policies_cover_type_check;
alter table public.policies add constraint policies_cover_type_check
  check (cover_type in ('motor', 'home', 'contents', 'motorbike', 'valuables', 'commercial_package',
    'commercial_property', 'liability', 'fleet', 'life', 'disability', 'funeral', 'group_life',
    'group_disability', 'other', 'pet'));

alter table public.products drop constraint if exists products_line_check;
alter table public.products add constraint products_line_check
  check (line in ('individual_life', 'group_risk', 'retirement', 'short_term_personal'));

alter table public.concierge_requests drop constraint if exists concierge_requests_request_kind_check;
alter table public.concierge_requests add constraint concierge_requests_request_kind_check
  check (request_kind in ('add_item', 'assist', 'callback', 'document', 'other', 'pet_service'));

alter table public.customer_consents drop constraint if exists customer_consents_purpose_check;
alter table public.customer_consents add constraint customer_consents_purpose_check
  check (purpose in ('processing', 'marketing', 'email', 'whatsapp', 'pet_health_sharing'));

-- 2. Reference data ---------------------------------------------------------------
create table if not exists public.pet_breeds (
  id uuid primary key default gen_random_uuid(),
  species text not null check (species in ('dog', 'cat', 'bird', 'rabbit', 'reptile', 'other')),
  name text not null,
  size_class text check (size_class in ('small', 'medium', 'large', 'giant')),
  attributes jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (species, name)
);

-- 3. Pet master -------------------------------------------------------------------
create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  customer_id uuid not null,
  person_id uuid not null,
  business_profile_id uuid references public.business_profiles(id) on delete set null,
  insured_item_id uuid not null unique references public.insured_items(id),
  name text not null check (length(trim(name)) between 1 and 80),
  species text not null check (species in ('dog', 'cat', 'bird', 'rabbit', 'reptile', 'other')),
  species_detail text,
  breed_id uuid references public.pet_breeds(id),
  breed text,
  gender text not null default 'unknown' check (gender in ('female', 'male', 'unknown')),
  sterilised boolean,
  date_of_birth date,
  colour text,
  weight_kg numeric(7, 2) check (weight_kg is null or weight_kg > 0),
  acquisition_date date,
  household text,
  microchip_number text,
  registration_number text,
  lifestyle text check (lifestyle in ('indoor', 'outdoor', 'indoor_outdoor')),
  working_animal boolean not null default false,
  activity_level text check (activity_level in ('low', 'moderate', 'high')),
  photo_media_asset_id uuid references public.media_assets(id) on delete set null,
  photo_storage_path text,
  demo_photo_key text,
  status text not null default 'active' check (status in ('active', 'rehomed', 'deceased', 'archived')),
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  archived_at timestamptz,
  retention_until date,
  created_by uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, data_category),
  foreign key (customer_id, data_category) references public.customers(id, data_category),
  foreign key (person_id, data_category) references public.persons(id, data_category)
);
create index if not exists pets_customer_idx on public.pets (customer_id, data_category);
create index if not exists pets_person_idx on public.pets (person_id, data_category);
create index if not exists pets_tenant_idx on public.pets (tenant_id, data_category);
create index if not exists pets_business_idx on public.pets (business_profile_id);
create index if not exists pets_breed_idx on public.pets (breed_id);
create index if not exists pets_photo_idx on public.pets (photo_media_asset_id);
create index if not exists pets_created_by_idx on public.pets (created_by);

create table if not exists public.pet_owners (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  pet_id uuid not null,
  customer_id uuid not null,
  person_id uuid,
  business_profile_id uuid references public.business_profiles(id) on delete set null,
  relationship text not null default 'owner' check (relationship in ('owner', 'co_owner', 'carer', 'household_member')),
  is_primary boolean not null default false,
  effective_from date not null default current_date,
  effective_to date,
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (pet_id, data_category) references public.pets(id, data_category) on delete cascade,
  foreign key (customer_id, data_category) references public.customers(id, data_category),
  foreign key (person_id, data_category) references public.persons(id, data_category)
);
create index if not exists pet_owners_pet_idx on public.pet_owners (pet_id, data_category);
create index if not exists pet_owners_customer_idx on public.pet_owners (customer_id, data_category);
create index if not exists pet_owners_person_idx on public.pet_owners (person_id, data_category);
create index if not exists pet_owners_business_idx on public.pet_owners (business_profile_id);
create index if not exists pet_owners_tenant_idx on public.pet_owners (tenant_id);

create table if not exists public.pet_vets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  pet_id uuid not null,
  service_provider_id uuid references public.service_providers(id) on delete set null,
  practice_name text not null,
  vet_name text,
  phone text,
  email text,
  address text,
  is_preferred boolean not null default true,
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (pet_id, data_category) references public.pets(id, data_category) on delete cascade
);
create index if not exists pet_vets_pet_idx on public.pet_vets (pet_id, data_category);
create index if not exists pet_vets_provider_idx on public.pet_vets (service_provider_id);
create index if not exists pet_vets_tenant_idx on public.pet_vets (tenant_id);

create table if not exists public.pet_medical_history (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  pet_id uuid not null,
  kind text not null default 'condition' check (kind in ('condition', 'allergy', 'surgery', 'medication', 'visit', 'other')),
  title text not null,
  details text,
  occurred_on date,
  ongoing boolean not null default false,
  pet_vet_id uuid references public.pet_vets(id) on delete set null,
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (pet_id, data_category) references public.pets(id, data_category) on delete cascade
);
create index if not exists pet_medical_pet_idx on public.pet_medical_history (pet_id, data_category);
create index if not exists pet_medical_vet_idx on public.pet_medical_history (pet_vet_id);
create index if not exists pet_medical_tenant_idx on public.pet_medical_history (tenant_id);

create table if not exists public.pet_vaccinations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  pet_id uuid not null,
  vaccine text not null,
  administered_on date,
  next_due_on date,
  pet_vet_id uuid references public.pet_vets(id) on delete set null,
  notes text,
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (pet_id, data_category) references public.pets(id, data_category) on delete cascade
);
create index if not exists pet_vaccinations_pet_idx on public.pet_vaccinations (pet_id, data_category);
create index if not exists pet_vaccinations_due_idx on public.pet_vaccinations (tenant_id, data_category, next_due_on);
create index if not exists pet_vaccinations_vet_idx on public.pet_vaccinations (pet_vet_id);

create table if not exists public.pet_reminders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  pet_id uuid not null,
  kind text not null default 'other' check (kind in ('vaccination', 'checkup', 'renewal', 'medication', 'other')),
  title text not null,
  due_on date not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'cancelled')),
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (pet_id, data_category) references public.pets(id, data_category) on delete cascade
);
create index if not exists pet_reminders_pet_idx on public.pet_reminders (pet_id, data_category);
create index if not exists pet_reminders_due_idx on public.pet_reminders (tenant_id, data_category, due_on);

-- 4. Product configuration --------------------------------------------------------
create table if not exists public.pet_product_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  product_version_id uuid not null references public.product_versions(id),
  tier text not null check (tier in ('accident', 'standard', 'comprehensive', 'premium')),
  summary text,
  underwriter_name text,
  species text[] not null default array['dog', 'cat'],
  min_age_weeks integer not null default 8,
  max_entry_age_years jsonb not null default '{}'::jsonb,
  excluded_breeds text[] not null default '{}',
  base_monthly_premium jsonb not null default '{}'::jsonb,
  rating_factors jsonb not null default '{}'::jsonb,
  annual_limit numeric(12, 2),
  per_incident_limit numeric(12, 2),
  excess_rule jsonb not null default '{"kind":"fixed","amount":0}'::jsonb,
  reimbursement_pct numeric(5, 2) not null default 100 check (reimbursement_pct between 0 and 100),
  waiting_periods jsonb not null default '{}'::jsonb,
  pre_existing_terms text,
  multi_pet_discount_pct numeric(5, 2) not null default 0,
  max_pets_per_policy integer,
  claims_payment_methods text[] not null default '{}',
  wording_url text,
  wording_summary text,
  partnership_status text not null default 'research' check (partnership_status in ('demo', 'research', 'in_discussion', 'confirmed', 'ended')),
  verification_status text not null default 'unverified' check (verification_status in ('demo', 'unverified', 'verified')),
  verified_at timestamptz,
  verified_by uuid references public.app_users(id) on delete set null,
  published boolean not null default false,
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, data_category),
  unique (tenant_id, data_category, product_version_id),
  -- Live products may only be published once verified and commercially confirmed.
  check (not published or data_category = 'sample'
    or (verification_status = 'verified' and partnership_status = 'confirmed'))
);
create index if not exists pet_product_rules_version_idx on public.pet_product_rules (product_version_id);
create index if not exists pet_product_rules_verified_by_idx on public.pet_product_rules (verified_by);

create table if not exists public.pet_benefits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  product_rule_id uuid not null,
  benefit_key text not null,
  label text not null,
  availability text not null check (availability in ('included', 'limited', 'optional', 'excluded')),
  annual_limit numeric(12, 2),
  per_incident_limit numeric(12, 2),
  waiting_days integer,
  addon_monthly_premium numeric(10, 2),
  notes text,
  attributes jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_rule_id, benefit_key),
  foreign key (product_rule_id, data_category) references public.pet_product_rules(id, data_category) on delete cascade
);
create index if not exists pet_benefits_rule_idx on public.pet_benefits (product_rule_id, data_category);
create index if not exists pet_benefits_tenant_idx on public.pet_benefits (tenant_id);

-- 5. Documents --------------------------------------------------------------------
alter table public.customer_documents add column if not exists pet_id uuid references public.pets(id) on delete set null;
create index if not exists customer_documents_pet_idx on public.customer_documents (pet_id);

-- 6. Versioning and audit ---------------------------------------------------------
create or replace function app.pet_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function app.pet_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  if tg_op = 'DELETE' then r := to_jsonb(old); else r := to_jsonb(new); end if;
  insert into public.audit_events (tenant_id, data_category, actor_type, actor_id, action, entity_table, entity_id, before, after)
  values (
    (r ->> 'tenant_id')::uuid,
    r ->> 'data_category',
    case when auth.uid() is null then 'system' else 'user' end,
    coalesce(auth.uid()::text, 'system'),
    'pet.' || lower(tg_op),
    tg_table_name,
    (r ->> 'id')::uuid,
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return null;
end;
$$;

-- 7. Access helpers ---------------------------------------------------------------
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
      and p.tenant_id = app.tenant_id()
      and (
        (p.customer_id = app.my_customer_id())
        or exists (
          select 1 from public.pet_owners o
          where o.pet_id = p.id and o.customer_id = app.my_customer_id() and o.effective_to is null
        )
        or (app.is_staff() and (not app.book_restricted() or app.can_see_customer(p.customer_id)))
      )
  );
$$;

-- Storage layout: {tenant_id}/pets/{pet_id}/{file}
create or replace function app.pet_path_allowed(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_pet uuid;
begin
  if split_part(p_name, '/', 2) <> 'pets' then
    return true;
  end if;
  if app.is_platform_staff() then
    return true;
  end if;
  begin
    v_pet := split_part(p_name, '/', 3)::uuid;
  exception when others then
    return false;
  end;
  return app.pet_can_read(v_pet);
end;
$$;

drop policy if exists media_docs_pets_scope on storage.objects;
create policy media_docs_pets_scope on storage.objects
  as restrictive
  for all
  to authenticated
  using (bucket_id <> 'media-docs' or app.pet_path_allowed(name))
  with check (bucket_id <> 'media-docs' or app.pet_path_allowed(name));

revoke all on function app.pet_touch() from public, anon, authenticated;
revoke all on function app.pet_audit() from public, anon, authenticated;
revoke all on function app.pet_can_read(uuid) from public, anon;
revoke all on function app.pet_path_allowed(text) from public, anon;
grant execute on function app.pet_can_read(uuid) to authenticated;
grant execute on function app.pet_path_allowed(text) to authenticated;

-- 8. RLS --------------------------------------------------------------------------
alter table public.pet_breeds enable row level security;
revoke all on public.pet_breeds from anon, authenticated;
grant select on public.pet_breeds to anon, authenticated;
drop policy if exists pet_breeds_read on public.pet_breeds;
create policy pet_breeds_read on public.pet_breeds for select to anon, authenticated using (active);

do $$
declare
  t text;
begin
  foreach t in array array['pets', 'pet_owners', 'pet_vets', 'pet_medical_history', 'pet_vaccinations',
                           'pet_reminders', 'pet_product_rules', 'pet_benefits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);

    execute format('drop trigger if exists pet_touch on public.%I', t);
    execute format('create trigger pet_touch before update on public.%I for each row execute function app.pet_touch()', t);
    execute format('drop trigger if exists pet_audit on public.%I', t);
    execute format('create trigger pet_audit after insert or update or delete on public.%I for each row execute function app.pet_audit()', t);

    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_staff_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_staff_update', t);

    if t = 'pets' then
      create policy pets_read on public.pets for select to authenticated
        using (
          tenant_id = (select app.tenant_id())
          and data_category = (select app.active_category())
          and (customer_id = (select app.my_customer_id()) or app.pet_can_read(id))
        );
    elsif t in ('pet_product_rules', 'pet_benefits') then
      execute format($f$create policy %I on public.%I for select to authenticated
        using (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
               and (select app.is_staff()))$f$, t || '_read', t);
    else
      execute format($f$create policy %I on public.%I for select to authenticated
        using (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
               and app.pet_can_read(pet_id))$f$, t || '_read', t);
    end if;

    if t in ('pet_product_rules', 'pet_benefits') then
      execute format($f$create policy %I on public.%I for insert to authenticated
        with check (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
          and (select app.role()) in ('manager', 'admin', 'brokerage_owner', 'brokerage_admin'))$f$, t || '_staff_insert', t);
      execute format($f$create policy %I on public.%I for update to authenticated
        using (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
          and (select app.role()) in ('manager', 'admin', 'brokerage_owner', 'brokerage_admin'))
        with check (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
          and (select app.role()) in ('manager', 'admin', 'brokerage_owner', 'brokerage_admin'))$f$, t || '_staff_update', t);
    else
      execute format($f$create policy %I on public.%I for insert to authenticated
        with check (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
          and (select app.is_staff()) and (select app.can_write()))$f$, t || '_staff_insert', t);
      execute format($f$create policy %I on public.%I for update to authenticated
        using (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
          and (select app.is_staff()) and (select app.can_write()))
        with check (tenant_id = (select app.tenant_id()) and data_category = (select app.active_category())
          and (select app.is_staff()) and (select app.can_write()))$f$, t || '_staff_update', t);
    end if;
  end loop;
end $$;

-- 9. Breeds -----------------------------------------------------------------------
insert into public.pet_breeds (species, name, size_class) values
  ('dog', 'Mixed breed', 'medium'), ('dog', 'Africanis', 'medium'), ('dog', 'Beagle', 'medium'),
  ('dog', 'Boerboel', 'giant'), ('dog', 'Border Collie', 'medium'), ('dog', 'Boxer', 'large'),
  ('dog', 'Chihuahua', 'small'), ('dog', 'Cocker Spaniel', 'medium'), ('dog', 'Dachshund', 'small'),
  ('dog', 'French Bulldog', 'small'), ('dog', 'German Shepherd', 'large'), ('dog', 'Golden Retriever', 'large'),
  ('dog', 'Great Dane', 'giant'), ('dog', 'Jack Russell Terrier', 'small'), ('dog', 'Labrador Retriever', 'large'),
  ('dog', 'Maltese', 'small'), ('dog', 'Poodle', 'medium'), ('dog', 'Pug', 'small'),
  ('dog', 'Rottweiler', 'large'), ('dog', 'Staffordshire Bull Terrier', 'medium'), ('dog', 'Yorkshire Terrier', 'small'),
  ('cat', 'Domestic Shorthair', 'small'), ('cat', 'Domestic Longhair', 'small'), ('cat', 'Bengal', 'small'),
  ('cat', 'British Shorthair', 'small'), ('cat', 'Burmese', 'small'), ('cat', 'Maine Coon', 'medium'),
  ('cat', 'Persian', 'small'), ('cat', 'Ragdoll', 'small'), ('cat', 'Siamese', 'small'), ('cat', 'Sphynx', 'small'),
  ('bird', 'Budgerigar', 'small'), ('bird', 'Cockatiel', 'small'), ('bird', 'African Grey Parrot', 'small'),
  ('bird', 'Lovebird', 'small'), ('bird', 'Canary', 'small'),
  ('rabbit', 'Mixed breed', 'small'), ('rabbit', 'Holland Lop', 'small'), ('rabbit', 'Netherland Dwarf', 'small'),
  ('rabbit', 'Lionhead', 'small'), ('rabbit', 'Mini Rex', 'small'),
  ('reptile', 'Leopard Gecko', 'small'), ('reptile', 'Bearded Dragon', 'small'), ('reptile', 'Corn Snake', 'small'),
  ('reptile', 'Tortoise', 'small'),
  ('other', 'Guinea pig', 'small'), ('other', 'Hamster', 'small'), ('other', 'Ferret', 'small'), ('other', 'Other', null)
on conflict (species, name) do nothing;

commit;
