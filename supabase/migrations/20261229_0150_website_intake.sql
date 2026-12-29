-- Public BCovered website: live form intake, consent capture, privacy requests and car form catalogues.

begin;

-- ------------------------------------------------------------------ access
create or replace function app.website_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(app.site_access_role() in ('system_owner', 'developer'), false);
$$;
revoke all on function app.website_admin() from public, anon;
grant execute on function app.website_admin() to authenticated;

-- ------------------------------------------------------------------ settings
create table if not exists public.website_settings (
  tenant_id uuid primary key references public.organisations(id),
  assignee_member_id uuid references public.sales_team_members(id) on delete set null,
  privacy_email text check (privacy_email is null or privacy_email ~ '^\S+@\S+\.\S{2,}$'),
  consent_version text not null default 'website-2026-12',
  news_enabled boolean not null default true,
  news_topics text[] not null default array[
    'car insurance in South Africa',
    'home contents insurance in South Africa',
    'building and home insurance in South Africa',
    'short-term insurance premiums in South Africa',
    'insurance claims and consumer rights in South Africa',
    'weather, crime and road risks for South African households'
  ],
  news_daily_budget_usd numeric(8, 2) not null default 0.50 check (news_daily_budget_usd between 0 and 10),
  updated_at timestamptz not null default now()
);
create index if not exists website_settings_assignee_idx on public.website_settings (assignee_member_id);

insert into public.website_settings (tenant_id, assignee_member_id)
select o.id, (select m.id from public.sales_team_members m where m.tenant_id = o.id and m.referral_code = 'CLINTON-CR01' limit 1)
from public.organisations o
where o.id = 'a0000000-0000-4000-8000-000000000001'
on conflict (tenant_id) do nothing;

alter table public.website_settings enable row level security;
revoke all on public.website_settings from anon, authenticated;
grant select, update on public.website_settings to authenticated;
drop policy if exists website_settings_admin_select on public.website_settings;
create policy website_settings_admin_select on public.website_settings for select to authenticated
  using ((select app.website_admin()));
drop policy if exists website_settings_admin_update on public.website_settings;
create policy website_settings_admin_update on public.website_settings for update to authenticated
  using ((select app.website_admin())) with check ((select app.website_admin()));

-- ------------------------------------------------------------------ submissions
create table if not exists public.website_submissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null default 'live' check (data_category in ('sample', 'live')),
  enquiry_id uuid references public.sales_enquiries(id) on delete set null,
  reference text not null,
  form_type text not null check (form_type in ('car', 'home_contents', 'building', 'contact')),
  first_name text not null,
  surname text not null,
  email text not null,
  phone text not null,
  answers jsonb not null default '{}'::jsonb,
  id_number_encrypted bytea,
  id_number_last4 text,
  processing_consent_at timestamptz not null,
  marketing_consent boolean not null default false,
  marketing_consent_at timestamptz,
  consent_version text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'closed')),
  notes text,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, idempotency_key)
);
create index if not exists website_submissions_created_idx on public.website_submissions (tenant_id, created_at desc);
create index if not exists website_submissions_enquiry_idx on public.website_submissions (enquiry_id);
create index if not exists website_submissions_email_idx on public.website_submissions (email, created_at desc);

alter table public.website_submissions enable row level security;
revoke all on public.website_submissions from anon, authenticated;
grant select (id, tenant_id, data_category, enquiry_id, reference, form_type, first_name, surname, email, phone, answers,
  id_number_last4, processing_consent_at, marketing_consent, marketing_consent_at, consent_version, status, notes,
  created_at, updated_at) on public.website_submissions to authenticated;
grant update (status, notes, updated_at) on public.website_submissions to authenticated;
drop policy if exists website_submissions_admin_select on public.website_submissions;
create policy website_submissions_admin_select on public.website_submissions for select to authenticated
  using ((select app.website_admin()));
drop policy if exists website_submissions_admin_update on public.website_submissions;
create policy website_submissions_admin_update on public.website_submissions for update to authenticated
  using ((select app.website_admin())) with check ((select app.website_admin()));

-- ------------------------------------------------------------------ privacy requests
create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  reference text not null,
  contact text not null,
  contact_kind text not null check (contact_kind in ('email', 'phone')),
  status text not null default 'new' check (status in ('new', 'verifying', 'completed', 'rejected')),
  notes text,
  task_id uuid references public.tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists privacy_requests_created_idx on public.privacy_requests (tenant_id, created_at desc);
create index if not exists privacy_requests_contact_idx on public.privacy_requests (contact, created_at desc);
create index if not exists privacy_requests_task_idx on public.privacy_requests (task_id);

alter table public.privacy_requests enable row level security;
revoke all on public.privacy_requests from anon, authenticated;
grant select on public.privacy_requests to authenticated;
grant update (status, notes, updated_at) on public.privacy_requests to authenticated;
drop policy if exists privacy_requests_admin_select on public.privacy_requests;
create policy privacy_requests_admin_select on public.privacy_requests for select to authenticated
  using ((select app.website_admin()));
drop policy if exists privacy_requests_admin_update on public.privacy_requests;
create policy privacy_requests_admin_update on public.privacy_requests for update to authenticated
  using ((select app.website_admin())) with check ((select app.website_admin()));

-- ------------------------------------------------------------------ catalogues
create table if not exists public.vehicle_catalogue (
  id bigint generated always as identity primary key,
  make text not null,
  model text not null,
  variant text not null,
  year_from int not null default 1957,
  year_to int,
  mm_code text check (mm_code is null or mm_code ~ '^\d{8}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (make, model, variant, year_from)
);
create index if not exists vehicle_catalogue_lookup_idx on public.vehicle_catalogue (make, model) where active;

create table if not exists public.suburb_catalogue (
  id bigint generated always as identity primary key,
  postal_code text not null check (postal_code ~ '^\d{4}$'),
  suburb text not null,
  city text,
  province text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (postal_code, suburb)
);

alter table public.vehicle_catalogue enable row level security;
alter table public.suburb_catalogue enable row level security;
revoke all on public.vehicle_catalogue, public.suburb_catalogue from anon, authenticated;
grant select on public.vehicle_catalogue, public.suburb_catalogue to anon, authenticated;
grant insert, update, delete on public.vehicle_catalogue, public.suburb_catalogue to authenticated;
drop policy if exists vehicle_catalogue_read on public.vehicle_catalogue;
create policy vehicle_catalogue_read on public.vehicle_catalogue for select to anon, authenticated using (active);
drop policy if exists vehicle_catalogue_admin on public.vehicle_catalogue;
create policy vehicle_catalogue_admin on public.vehicle_catalogue for all to authenticated
  using ((select app.website_admin())) with check ((select app.website_admin()));
drop policy if exists suburb_catalogue_read on public.suburb_catalogue;
create policy suburb_catalogue_read on public.suburb_catalogue for select to anon, authenticated using (active);
drop policy if exists suburb_catalogue_admin on public.suburb_catalogue;
create policy suburb_catalogue_admin on public.suburb_catalogue for all to authenticated
  using ((select app.website_admin())) with check ((select app.website_admin()));

-- ------------------------------------------------------------------ encryption key
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'website_id_number_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'website_id_number_key',
      'Encrypts ID numbers captured by website forms');
  end if;
end $$;

create or replace function app.website_id_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'website_id_number_key' limit 1;
$$;
revoke all on function app.website_id_key() from public, anon, authenticated;

-- ------------------------------------------------------------------ validation
create or replace function app.website_form_spec(p_form text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select $spec${"car":[{"n":"VehicleYear","l":"Vehicle year","k":"select","r":true,"c":"year"},{"n":"Make","l":"Vehicle make","k":"catalogue","r":true,"m":80},{"n":"Model","l":"Vehicle model","k":"catalogue","r":true,"m":80},{"n":"Variant","l":"Vehicle variant","k":"catalogue","r":true,"m":120},{"n":"ClaimHistory","l":"How many years have you had insurance?","k":"select","r":true,"o":["No history","Less than 1 year","1 year","2 years","3 years","4 years","5 years","6 years","7 years","8 years","9 years","10 years","11 years","12 years","13 years","14 years","15 years","16 years","17 years","18 years","19 years","20+ years"]},{"n":"NCBHistory","l":"How long have you been claim free?","k":"select","r":true,"o":["Never claimed","Less than 1 year","1 year no claim","2 years no claim","3 years no claim","4 years no claim","5 years no claim","6 years no claim","7 years no claim","8 years no claim","9+ years no claim"]},{"n":"Address","l":"Street address","k":"text","r":true,"m":200},{"n":"PostalCode","l":"Postal code","k":"text","r":true,"c":"post","m":4},{"n":"Suburb","l":"Suburb","k":"catalogue","r":true,"m":80},{"n":"LicenseDate","l":"Licence date of first issue","k":"date","r":true,"m":10},{"n":"LicenseExpiry","l":"Licence expiry","k":"date","r":true,"m":10},{"n":"LicenseCode","l":"Licence code","k":"select","r":true,"o":["Code A","Code A1","Code B","Code EB","Code C1","Code C","Code EC1","Code EC"]},{"n":"Name","l":"Name","k":"text","r":true,"m":80},{"n":"Surname","l":"Surname","k":"text","r":true,"m":80},{"n":"Email","l":"Email","k":"email","r":true,"m":160},{"n":"Phone","l":"Phone","k":"tel","r":true,"m":20},{"n":"SAID","l":"ID number","k":"text","r":true,"c":"said","m":13},{"n":"Gender","l":"Gender","k":"select","r":true,"o":["Male","Female"]}],"home_contents":[{"n":"hc-address","l":"Building address","k":"text","r":true,"m":200},{"n":"hc-use","l":"Use","k":"radio","r":true,"o":["Business","Private"]},{"n":"hc-own","l":"Ownership","k":"radio","r":true,"o":["Owner","Rent"]},{"n":"hc-occ","l":"Occupancy","k":"select","r":true,"o":["Always Occupied","Occupied During Day","Occupied During Night","Not Occupied"]},{"n":"hc-by","l":"Occupied by","k":"select","r":true,"o":["Domestic Worker","Insured","Member Of Household","Tenant","Not Occupied","Staff member/s"]},{"n":"hc-area","l":"Area type","k":"select","r":true,"o":["CBD","Office Park","Commercial/Business Park","Farm","Plot","Residential Suburb","Security Village - Full Title","Security Village - Sectional Title","Closed Suburb"]},{"n":"hc-near","l":"Neighbours","k":"select","r":true,"o":["All Round","Vacant Stand","Golf Course","Park","Open Field","River","Informal Settlement"]},{"n":"hc-type","l":"Building type","k":"radio","r":false,"o":["House","Town House(s)","Flat(s)","Garden Cottage","Wendy House","Outbuilding(s)"]},{"n":"hc-beds","l":"Number of bedrooms","k":"radio","r":true,"o":["1","2","3","4","5","6"]},{"n":"hc-wall","l":"Building construction","k":"checks","r":false,"o":["Asbestos","Brick And Plaster","Canvas","Clay","Concrete","Corrugated Iron","Metal","Steel","Timber"]},{"n":"hc-roof","l":"Roof construction","k":"checks","r":false,"o":["Asbestos","Canvas","Concrete","Glass","Harvey Tiles","IBR","Iron/Aluminium","Malthoid","No Roof","Plastic","Rubberoid","Slate","Thatch","Tiles","Timber","Treated Thatch"]},{"n":"hc-pitch","l":"Roof pitch","k":"radio","r":false,"o":["Flat","Pitched And Flat","Rubberoid","Saw Tooth"]},{"n":"hc-lapa","l":"Lapa/Thatch","k":"radio","r":true,"o":["No","Yes"]},{"n":"hc-security","l":"Security","k":"checks","r":false,"o":["Alarm only","Alarm with armed response (dual link)","Alarm with armed response (radio link)","Alarm with armed response (telephone)","Infrared beams all round (alarm only)","Infrared beams all round (linked)","Burglar bars (all non opening windows)","Burglar bars (all opening windows)","Intruder proof glass (all non opening windows)","Intruder proof glass (all opening windows)","Security gates on all external and sliding","Electrically operated gate","Electric fencing all round","Electric fencing all round (linked)","CCTV cameras (indoors)","CCTV cameras (outdoors)","External lighting (all round)","Access control (24 hours)","Access control (day time only)","Access control (night time only)","Patrols (24 hours)","Patrols (day time only)","Patrols (night time only)","Neighbourhood watch","Dogs (above 10kgs)","Dogs (below 10kgs)"]},{"n":"hc-Name","l":"Name","k":"text","r":true,"m":80},{"n":"hc-Surname","l":"Surname","k":"text","r":true,"m":80},{"n":"hc-Email","l":"Email","k":"email","r":true,"m":160},{"n":"hc-Phone","l":"Phone","k":"tel","r":true,"m":20},{"n":"hc-id","l":"ID number","k":"text","r":true,"c":"said","m":13}],"building":[{"n":"bi-address","l":"Building address","k":"text","r":true,"m":200},{"n":"bi-value","l":"Building value","k":"text","r":true,"c":"money","m":20},{"n":"bi-sum","l":"Sum insured","k":"text","r":false,"c":"money","m":20},{"n":"bi-use","l":"Use","k":"radio","r":true,"o":["Business","Private"]},{"n":"bi-own","l":"Ownership","k":"radio","r":true,"o":["Owner","Rent"]},{"n":"bi-occ","l":"Occupancy","k":"select","r":true,"o":["Always Occupied","Occupied During Day","Occupied During Night","Not Occupied"]},{"n":"bi-by","l":"Occupied by","k":"select","r":true,"o":["Domestic Worker","Insured","Member Of Household","Tenant","Not Occupied","Staff member/s"]},{"n":"bi-wall","l":"Building construction","k":"checks","r":false,"o":["Asbestos","Brick And Plaster","Canvas","Clay","Concrete","Corrugated Iron","Metal","Steel","Timber"]},{"n":"bi-roof","l":"Roof construction","k":"checks","r":false,"o":["Asbestos","Canvas","Concrete","Glass","Harvey Tiles","IBR","Iron/Aluminium","Malthoid","No Roof","Plastic","Rubberoid","Slate","Thatch","Tiles","Timber","Treated Thatch"]},{"n":"bi-pitch","l":"Roof pitch","k":"radio","r":false,"o":["Flat","Pitched And Flat","Rubberoid","Saw Tooth"]},{"n":"bi-pool","l":"Swimming pool","k":"radio","r":false,"o":["No","Yes"]},{"n":"bi-lapa","l":"Lapa/Thatch","k":"radio","r":false,"o":["No","Yes"]},{"n":"bi-security","l":"Security","k":"checks","r":false,"o":["Alarm only","Alarm with armed response (dual link)","Alarm with armed response (radio link)","Alarm with armed response (telephone)","Infrared beams all round (alarm only)","Infrared beams all round (linked)","Burglar bars (all non opening windows)","Intruder proof glass (all non opening windows)","Intruder proof glass (all opening windows)","Electrically operated gate","Electric fencing all round","Electric fencing all round (linked)","CCTV cameras (indoors)","CCTV cameras (outdoors)","External lighting (all round)","Access control (24 hours)","Access control (day time only)","Access control (night time only)","Dogs (above 10kgs)","Dogs (below 10kgs)"]},{"n":"bi-Name","l":"Name","k":"text","r":true,"m":80},{"n":"bi-Surname","l":"Surname","k":"text","r":true,"m":80},{"n":"bi-Email","l":"Email","k":"email","r":true,"m":160},{"n":"bi-Phone","l":"Phone","k":"tel","r":true,"m":20},{"n":"bi-id","l":"ID number","k":"text","r":true,"c":"said","m":13}],"contact":[{"n":"cu-Name","l":"Name","k":"text","r":true,"m":80},{"n":"cu-Surname","l":"Surname","k":"text","r":true,"m":80},{"n":"cu-Email","l":"Email","k":"email","r":true,"m":160},{"n":"cu-Phone","l":"Phone number","k":"tel","r":true,"m":20},{"n":"cu-cover","l":"Cover","k":"select","r":true,"o":["Car Insurance","Home Contents Insurance","Building Insurance"]},{"n":"cu-comments","l":"Comments","k":"textarea","r":false,"m":2000}]}$spec$::jsonb -> p_form;
$$;
revoke all on function app.website_form_spec(text) from public, anon, authenticated;

create or replace function app.website_valid_said(p text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare total int := 0; n int; i int;
begin
  if p is null or p !~ '^\d{13}$' then return false; end if;
  for i in 0..12 loop
    n := substr(p, 13 - i, 1)::int;
    if i % 2 = 1 then
      n := n * 2;
      if n > 9 then n := n - 9; end if;
    end if;
    total := total + n;
  end loop;
  return total % 10 = 0;
end $$;
revoke all on function app.website_valid_said(text) from public, anon, authenticated;

create or replace function app.website_fail(p_detail text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception using message = 'validation', detail = p_detail;
end $$;
revoke all on function app.website_fail(text) from public, anon, authenticated;

-- ------------------------------------------------------------------ public intake
create or replace function public.website_submit_form(
  p_form text,
  p_answers jsonb,
  p_consent boolean,
  p_marketing boolean,
  p_client_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant constant uuid := 'a0000000-0000-4000-8000-000000000001';
  v_spec jsonb := app.website_form_spec(p_form);
  f jsonb;
  v_name text;
  v_label text;
  v_kind text;
  v_check text;
  v_raw jsonb;
  v_val text;
  v_clean jsonb := '{}'::jsonb;
  v_id text;
  v_prefix text;
  v_first text;
  v_surname text;
  v_email text;
  v_phone text;
  v_interest text;
  v_settings public.website_settings;
  v_member public.sales_team_members;
  v_existing public.website_submissions;
  v_res jsonb;
  v_customer uuid;
  v_date date;
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_insured int;
  v_claim int;
  v_item text;
  v_now timestamptz := now();
begin
  if v_spec is null then perform app.website_fail('Unknown form.'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 20000 then
    perform app.website_fail('Please check the form and try again.');
  end if;
  if coalesce(length(p_client_key), 0) not between 16 and 100 then perform app.website_fail('Missing submission key.'); end if;
  if not coalesce(p_consent, false) then perform app.website_fail('Tick the consent box so we can process your request.'); end if;

  perform pg_advisory_xact_lock(hashtext('website:' || p_client_key));
  select * into v_existing from public.website_submissions where tenant_id = v_tenant and idempotency_key = p_client_key;
  if v_existing.id is not null then
    return jsonb_build_object('ok', true, 'reference', v_existing.reference);
  end if;

  for f in select * from jsonb_array_elements(v_spec) loop
    v_name := f ->> 'n';
    v_label := f ->> 'l';
    v_kind := f ->> 'k';
    v_check := f ->> 'c';
    v_raw := p_answers -> v_name;

    if v_kind = 'checks' then
      if v_raw is null or jsonb_typeof(v_raw) = 'null' then continue; end if;
      if jsonb_typeof(v_raw) <> 'array' then perform app.website_fail(format('Check “%s”.', v_label)); end if;
      for v_item in select jsonb_array_elements_text(v_raw) loop
        if not (f -> 'o') ? v_item then perform app.website_fail(format('Check “%s”.', v_label)); end if;
      end loop;
      if jsonb_array_length(v_raw) > 0 then
        v_clean := v_clean || jsonb_build_object(v_name, (select jsonb_agg(distinct x) from jsonb_array_elements_text(v_raw) x));
      end if;
      continue;
    end if;

    if v_raw is not null and jsonb_typeof(v_raw) not in ('string', 'number', 'null') then
      perform app.website_fail(format('Check “%s”.', v_label));
    end if;
    v_val := trim(coalesce(p_answers ->> v_name, ''));
    if v_val = '' then
      if (f ->> 'r')::boolean then perform app.website_fail(format('Please complete “%s”.', v_label)); end if;
      continue;
    end if;
    if length(v_val) > coalesce((f ->> 'm')::int, 200) then perform app.website_fail(format('“%s” is too long.', v_label)); end if;
    if f ? 'o' and not (f -> 'o') ? v_val then perform app.website_fail(format('Choose an option for “%s”.', v_label)); end if;
    if v_kind = 'email' and v_val !~ '^\S+@\S+\.\S{2,}$' then perform app.website_fail('Enter an email address like name@example.co.za.'); end if;
    if v_kind = 'tel' and regexp_replace(v_val, '[\s()-]', '', 'g') !~ '^(\+27|0)\d{9}$' then
      perform app.website_fail('Enter a South African number, such as 082 555 0123.');
    end if;
    if v_check = 'post' and v_val !~ '^\d{4}$' then perform app.website_fail('Enter a 4-digit postal code.'); end if;
    if v_check = 'money' and v_val !~ '^R?\s?\d[\d ,]*(\.\d{1,2})?$' then perform app.website_fail(format('Enter an amount in rand for “%s”.', v_label)); end if;
    if v_check = 'year' then
      if v_val !~ '^\d{4}$' or v_val::int < 1957 or v_val::int > extract(year from v_today)::int + 1 then
        perform app.website_fail('Choose a valid vehicle year.');
      end if;
    end if;
    if v_kind = 'date' then
      begin
        if v_val !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'bad'; end if;
        v_date := v_val::date;
      exception when others then
        perform app.website_fail(format('Check “%s”.', v_label));
      end;
      if v_name = 'LicenseDate' and (v_date > v_today + 1 or v_date < v_today - interval '100 years 1 day') then
        perform app.website_fail('Check the licence issue date.');
      end if;
      if v_name = 'LicenseExpiry' and (v_date < v_today - 1 or v_date > v_today + interval '5 years 1 day') then
        perform app.website_fail('Your licence must still be valid. Check the expiry date.');
      end if;
    end if;
    if v_check = 'said' then
      if not app.website_valid_said(v_val) then perform app.website_fail('Check the ID number. It should be the 13 digits on your ID.'); end if;
      v_id := v_val;
      continue;
    end if;
    v_clean := v_clean || jsonb_build_object(v_name, v_val);
  end loop;

  if p_form = 'car' then
    v_insured := coalesce(substring(v_clean ->> 'ClaimHistory' from '^\d+')::int, 0);
    v_claim := coalesce(substring(v_clean ->> 'NCBHistory' from '^\d+')::int, 0);
    if v_claim > v_insured then perform app.website_fail('Your claim-free years cannot be more than the years you have had insurance.'); end if;
    if v_insured > extract(year from v_today)::int - extract(year from (v_clean ->> 'LicenseDate')::date)::int then
      perform app.website_fail('The years you have had insurance cannot be more than the age of your licence.');
    end if;
  end if;

  v_prefix := case p_form when 'car' then '' when 'home_contents' then 'hc-' when 'building' then 'bi-' else 'cu-' end;
  v_first := v_clean ->> (v_prefix || 'Name');
  v_surname := v_clean ->> (v_prefix || 'Surname');
  v_email := lower(v_clean ->> (v_prefix || 'Email'));
  v_phone := regexp_replace(v_clean ->> (v_prefix || 'Phone'), '[\s()-]', '', 'g');
  v_interest := case p_form
    when 'car' then 'Car Insurance'
    when 'home_contents' then 'Home Contents Insurance'
    when 'building' then 'Building Insurance'
    else v_clean ->> 'cu-cover' end;

  if (select count(*) from public.website_submissions where tenant_id = v_tenant and created_at > v_now - interval '1 hour') >= 60
     or (select count(*) from public.website_submissions where email = v_email and created_at > v_now - interval '1 hour') >= 5 then
    perform app.website_fail('We are receiving a lot of requests. Please try again later or email support@bcovered.co.za.');
  end if;

  select * into v_settings from public.website_settings where tenant_id = v_tenant;
  select * into v_member from public.sales_team_members
   where id = v_settings.assignee_member_id and tenant_id = v_tenant and coalesce(status, 'active') <> 'suspended';
  if v_member.id is null then
    perform app.website_fail('We could not take your request right now. Please email support@bcovered.co.za.');
  end if;
  if not exists (select 1 from public.organisations where id = v_tenant and lifecycle_status = 'active') then
    perform app.website_fail('We could not take your request right now. Please email support@bcovered.co.za.');
  end if;

  v_res := app.create_enquiry(
    v_tenant, 'live', 'website', 'WEB-' || upper(p_form), v_member.id, v_member.id,
    v_first, v_surname, v_phone, v_email,
    v_interest || ' · ' || case when p_form = 'contact' then 'contact' else 'quote request' end,
    coalesce(v_clean ->> 'cu-comments', 'Website ' || replace(p_form, '_', ' ') || ' quote request. Full answers are in Website admin.'),
    v_now, null, false, false, true, null, 'website-form:' || p_client_key
  );

  insert into public.website_submissions (
    tenant_id, data_category, enquiry_id, reference, form_type, first_name, surname, email, phone, answers,
    id_number_encrypted, id_number_last4, processing_consent_at, marketing_consent, marketing_consent_at,
    consent_version, idempotency_key
  ) values (
    v_tenant, 'live', (v_res ->> 'enquiry_id')::uuid, v_res ->> 'reference', p_form, v_first, v_surname, v_email, v_phone, v_clean,
    case when v_id is not null then extensions.pgp_sym_encrypt(v_id, app.website_id_key()) end,
    right(v_id, 4), v_now, coalesce(p_marketing, false), case when p_marketing then v_now end,
    v_settings.consent_version, p_client_key
  );

  v_customer := nullif(v_res ->> 'customer_id', '')::uuid;
  if v_customer is not null then
    insert into public.customer_consents (tenant_id, customer_id, purpose, granted, source, notice_version, captured_at) values
      (v_tenant, v_customer, 'processing', true, 'website:' || p_form, v_settings.consent_version, v_now),
      (v_tenant, v_customer, 'marketing', coalesce(p_marketing, false), 'website:' || p_form, v_settings.consent_version, v_now);
  end if;

  return jsonb_build_object('ok', true, 'reference', v_res ->> 'reference');
end $$;
revoke all on function public.website_submit_form(text, jsonb, boolean, boolean, text) from public;
grant execute on function public.website_submit_form(text, jsonb, boolean, boolean, text) to anon, authenticated;

create or replace function public.website_privacy_request(p_contact text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant constant uuid := 'a0000000-0000-4000-8000-000000000001';
  v_in text := trim(coalesce(p_contact, ''));
  v_kind text;
  v_contact text;
  v_ref text;
  v_id uuid;
  v_user uuid;
  v_task uuid;
begin
  if length(v_in) <= 160 and v_in ~ '^\S+@\S+\.\S{2,}$' then
    v_kind := 'email'; v_contact := lower(v_in);
  elsif regexp_replace(v_in, '[\s()-]', '', 'g') ~ '^(\+27|0)\d{9}$' then
    v_kind := 'phone'; v_contact := regexp_replace(v_in, '[\s()-]', '', 'g');
  else
    perform app.website_fail('Enter an email address or a South African cell number.');
  end if;

  select reference into v_ref from public.privacy_requests
   where tenant_id = v_tenant and contact = v_contact and status in ('new', 'verifying')
     and created_at > now() - interval '1 day'
   order by created_at desc limit 1;
  if v_ref is not null then return jsonb_build_object('ok', true, 'reference', v_ref); end if;

  if (select count(*) from public.privacy_requests where tenant_id = v_tenant and created_at > now() - interval '1 hour') >= 30 then
    perform app.website_fail('We are receiving a lot of requests. Please try again later.');
  end if;

  v_ref := 'PI-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.privacy_requests (tenant_id, reference, contact, contact_kind)
  values (v_tenant, v_ref, v_contact, v_kind) returning id into v_id;

  select m.user_id into v_user from public.website_settings s
    join public.sales_team_members m on m.id = s.assignee_member_id where s.tenant_id = v_tenant;
  insert into public.tasks (tenant_id, subject_table, subject_id, kind, audience, title, detail, status, assigned_to, due_date, dedupe_key, data_category)
  values (v_tenant, 'privacy_requests', v_id, 'follow_up', 'broker', 'Personal information request ' || v_ref,
    'Verify identity before sharing or changing any details. Contact: ' || v_contact, 'open', v_user,
    now() + interval '2 days', 'privacy:' || v_id, 'live')
  returning id into v_task;
  update public.privacy_requests set task_id = v_task where id = v_id;

  return jsonb_build_object('ok', true, 'reference', v_ref);
end $$;
revoke all on function public.website_privacy_request(text) from public;
grant execute on function public.website_privacy_request(text) to anon, authenticated;

create or replace function public.website_public_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('privacy_email', s.privacy_email)
  from public.website_settings s where s.tenant_id = 'a0000000-0000-4000-8000-000000000001';
$$;
revoke all on function public.website_public_settings() from public;
grant execute on function public.website_public_settings() to anon, authenticated;

-- ------------------------------------------------------------------ admin
create or replace function public.website_reveal_id_number(p_submission uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v public.website_submissions;
begin
  if app.site_access_role() is distinct from 'system_owner' then
    raise exception 'Only the system owner can view ID numbers' using errcode = '42501';
  end if;
  select * into v from public.website_submissions where id = p_submission;
  if v.id_number_encrypted is null then return null; end if;
  insert into public.audit_events (tenant_id, actor_type, actor_id, action, entity_table, entity_id, after, data_category)
  values (v.tenant_id, 'user', auth.uid()::text, 'website.id_number.revealed', 'website_submissions', v.id,
    jsonb_build_object('reference', v.reference), v.data_category);
  return extensions.pgp_sym_decrypt(v.id_number_encrypted, app.website_id_key());
end $$;
revoke all on function public.website_reveal_id_number(uuid) from public, anon;
grant execute on function public.website_reveal_id_number(uuid) to authenticated;

create or replace function public.website_assignees()
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.website_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select m.id, m.full_name::text from public.sales_team_members m
    join auth.users u on u.id = m.user_id
    where m.tenant_id = 'a0000000-0000-4000-8000-000000000001'
      and coalesce(m.status, 'active') <> 'suspended'
      and u.email not like '%.demo'
    order by m.full_name;
end $$;
revoke all on function public.website_assignees() from public, anon;
grant execute on function public.website_assignees() to authenticated;

-- ------------------------------------------------------------------ public documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('website-docs', 'website-docs', true, 26214400, array['application/pdf'])
on conflict (id) do update set public = true, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists website_docs_admin_select on storage.objects;
create policy website_docs_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'website-docs' and (select app.website_admin()));
drop policy if exists website_docs_admin_insert on storage.objects;
create policy website_docs_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'website-docs' and (select app.website_admin()));
drop policy if exists website_docs_admin_update on storage.objects;
create policy website_docs_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'website-docs' and (select app.website_admin()))
  with check (bucket_id = 'website-docs' and (select app.website_admin()));
drop policy if exists website_docs_admin_delete on storage.objects;
create policy website_docs_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'website-docs' and (select app.website_admin()));

alter table public.media_assets drop constraint if exists media_assets_bucket_check;
alter table public.media_assets add constraint media_assets_bucket_check
  check (bucket in ('media-images', 'media-videos', 'media-docs', 'tenant-documents', 'website-docs'));

commit;
