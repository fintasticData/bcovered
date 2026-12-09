-- Ava Growth Radar foundation: public microsites, landing pages, tools, tool runs.
-- Sample seed: Naledi microsite, car-insurance landing, excess-compare tool.

begin;

create table if not exists public.growth_broker_microsites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  broker_member_id uuid not null references public.sales_team_members(id),
  slug text not null,
  display_name text not null,
  specialisations text[] not null default '{}',
  service_areas text[] not null default '{}',
  contact jsonb not null default '{}'::jsonb,
  regulatory_disclosure text not null,
  content jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'published', 'archived')),
  approved_at timestamptz,
  approved_by uuid,
  published_at timestamptz,
  canonical_path text not null,
  meta_title text,
  meta_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, slug)
);

create index if not exists growth_broker_microsites_status_idx
  on public.growth_broker_microsites (tenant_id, data_category, status);
create index if not exists growth_broker_microsites_member_idx
  on public.growth_broker_microsites (broker_member_id);

create table if not exists public.growth_landing_pages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  slug text not null,
  product_key text not null,
  industry_key text,
  area_key text,
  title text not null,
  body jsonb not null default '{}'::jsonb,
  meta_title text not null,
  meta_description text not null,
  content_hash text not null,
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'published', 'archived')),
  approved_at timestamptz,
  approved_by uuid,
  published_at timestamptz,
  canonical_path text not null,
  default_broker_member_id uuid references public.sales_team_members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, slug)
);

create unique index if not exists growth_landing_pages_curated_key
  on public.growth_landing_pages (
    tenant_id,
    data_category,
    product_key,
    coalesce(industry_key, ''),
    coalesce(area_key, '')
  );

create index if not exists growth_landing_pages_status_idx
  on public.growth_landing_pages (tenant_id, data_category, status);

create table if not exists public.growth_tools (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  slug text not null,
  title text not null,
  description text not null,
  calculator_config jsonb not null default '{}'::jsonb,
  disclaimer text not null,
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'published', 'archived')),
  published_at timestamptz,
  canonical_path text not null,
  meta_title text,
  meta_description text,
  default_broker_member_id uuid references public.sales_team_members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, slug)
);

create index if not exists growth_tools_status_idx
  on public.growth_tools (tenant_id, data_category, status);

create table if not exists public.growth_tool_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  tool_id uuid not null references public.growth_tools(id) on delete cascade,
  session_key text not null,
  inputs jsonb not null default '{}'::jsonb,
  outputs jsonb not null default '{}'::jsonb,
  enquiry_id uuid references public.sales_enquiries(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists growth_tool_runs_tool_idx
  on public.growth_tool_runs (tool_id, created_at desc);
create index if not exists growth_tool_runs_session_idx
  on public.growth_tool_runs (tenant_id, session_key);

-- Public read of published Growth content (anon + authenticated)
alter table public.growth_broker_microsites enable row level security;
alter table public.growth_landing_pages enable row level security;
alter table public.growth_tools enable row level security;
alter table public.growth_tool_runs enable row level security;

drop policy if exists growth_microsites_public_read on public.growth_broker_microsites;
create policy growth_microsites_public_read on public.growth_broker_microsites
  for select to anon, authenticated
  using (status = 'published');

drop policy if exists growth_microsites_staff_all on public.growth_broker_microsites;
create policy growth_microsites_staff_all on public.growth_broker_microsites
  for all to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()))
  with check (tenant_id = (select app.tenant_id()) and (select app.is_staff()));

drop policy if exists growth_landings_public_read on public.growth_landing_pages;
create policy growth_landings_public_read on public.growth_landing_pages
  for select to anon, authenticated
  using (status = 'published');

drop policy if exists growth_landings_staff_all on public.growth_landing_pages;
create policy growth_landings_staff_all on public.growth_landing_pages
  for all to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()))
  with check (tenant_id = (select app.tenant_id()) and (select app.is_staff()));

drop policy if exists growth_tools_public_read on public.growth_tools;
create policy growth_tools_public_read on public.growth_tools
  for select to anon, authenticated
  using (status = 'published');

drop policy if exists growth_tools_staff_all on public.growth_tools;
create policy growth_tools_staff_all on public.growth_tools
  for all to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()))
  with check (tenant_id = (select app.tenant_id()) and (select app.is_staff()));

drop policy if exists growth_tool_runs_insert_anon on public.growth_tool_runs;
create policy growth_tool_runs_insert_anon on public.growth_tool_runs
  for insert to anon, authenticated
  with check (true);

drop policy if exists growth_tool_runs_staff_read on public.growth_tool_runs;
create policy growth_tool_runs_staff_read on public.growth_tool_runs
  for select to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()));

grant select on public.growth_broker_microsites to anon, authenticated;
grant select on public.growth_landing_pages to anon, authenticated;
grant select on public.growth_tools to anon, authenticated;
grant select, insert on public.growth_tool_runs to anon, authenticated;
grant select, insert, update, delete on public.growth_broker_microsites to authenticated;
grant select, insert, update, delete on public.growth_landing_pages to authenticated;
grant select, insert, update, delete on public.growth_tools to authenticated;

-- Seed PoC (Naledi)
insert into public.growth_broker_microsites (
  tenant_id, data_category, broker_member_id, slug, display_name,
  specialisations, service_areas, contact, regulatory_disclosure, content,
  status, published_at, approved_at, canonical_path, meta_title, meta_description
)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  m.id,
  'naledi',
  'Naledi Mokoena',
  array['Motor', 'Home contents', 'Buildings', 'Personal lines'],
  array['Johannesburg', 'Sandton', 'Midrand'],
  jsonb_build_object(
    'email', coalesce(m.email, 'naledi@bcovered.co.za'),
    'phone', coalesce(m.phone, '011 555 0100'),
    'referral_code', m.referral_code
  ),
  'Naledi Mokoena is a representative of B-Covered, an authorised financial services provider. This page is for information only and does not constitute financial advice. A needs analysis is required before any recommendation.',
  jsonb_build_object(
    'headline', 'Personal insurance, explained clearly',
    'intro', 'I help families and professionals in Johannesburg get the right short-term cover — motor, home and contents — without the jargon.',
    'ava_prompt', 'Ask Ava what cover you might need, then request a quotation from me.'
  ),
  'published',
  now(),
  now(),
  '/growth/b/naledi',
  'Naledi Mokoena · Personal insurance broker | B-Covered',
  'Speak to Naledi Mokoena at B-Covered about motor, home and contents insurance in Johannesburg. Request a quotation online.'
from public.sales_team_members m
where m.referral_code = 'NALEDI-MZRL'
on conflict (tenant_id, data_category, slug) do update set
  status = excluded.status,
  published_at = coalesce(growth_broker_microsites.published_at, excluded.published_at),
  content = excluded.content,
  meta_title = excluded.meta_title,
  meta_description = excluded.meta_description,
  updated_at = now();

insert into public.growth_landing_pages (
  tenant_id, data_category, slug, product_key, industry_key, area_key,
  title, body, meta_title, meta_description, content_hash,
  status, published_at, approved_at, canonical_path, default_broker_member_id
)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  'car-insurance',
  'car-insurance',
  null,
  null,
  'Car insurance that fits how you drive',
  jsonb_build_object(
    'sections', jsonb_build_array(
      jsonb_build_object('heading', 'Comprehensive cover, compared properly', 'body', 'We compare excesses, exclusions and claim support — not just the monthly premium.'),
      jsonb_build_object('heading', 'What you will need', 'body', 'Vehicle details, driver history, and how you use the car. We keep the conversation short.')
    ),
    'faqs', jsonb_build_array(
      jsonb_build_object('q', 'Is this a quote?', 'a', 'Requesting cover starts a conversation with your broker. Formal quotes follow after a needs analysis.'),
      jsonb_build_object('q', 'Who will contact me?', 'a', 'An authorised B-Covered broker in your area, typically within one business day.')
    )
  ),
  'Car insurance quotations | B-Covered',
  'Compare car insurance options with B-Covered. Request a broker-led quotation with clear excesses and exclusions.',
  md5('car-insurance|sample|v1'),
  'published',
  now(),
  now(),
  '/growth/cover/car-insurance',
  m.id
from public.sales_team_members m
where m.referral_code = 'NALEDI-MZRL'
on conflict (tenant_id, data_category, slug) do update set
  status = excluded.status,
  body = excluded.body,
  meta_title = excluded.meta_title,
  meta_description = excluded.meta_description,
  updated_at = now();

insert into public.growth_tools (
  tenant_id, data_category, slug, title, description, calculator_config, disclaimer,
  status, published_at, canonical_path, meta_title, meta_description, default_broker_member_id
)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  'excess-compare',
  'Excess comparison',
  'See how a higher or lower excess can change an indicative monthly premium band. Not a quotation.',
  jsonb_build_object(
    'base_premium', 950,
    'excess_options', jsonb_build_array(2500, 5000, 7500, 10000),
    'premium_delta_per_1000_excess', -18,
    'min_premium', 620,
    'max_premium', 1400
  ),
  'This tool provides an illustrative premium band only. It is not a quotation, recommendation or financial advice. Actual premiums depend on underwriting, vehicle, driver profile and insurer rules. A licensed broker must complete a needs analysis before any advice.',
  'published',
  now(),
  '/growth/tools/excess-compare',
  'Car insurance excess comparison tool | B-Covered',
  'Illustrative excess vs premium comparison for car insurance. Request a broker quotation for accurate options.',
  m.id
from public.sales_team_members m
where m.referral_code = 'NALEDI-MZRL'
on conflict (tenant_id, data_category, slug) do update set
  status = excluded.status,
  calculator_config = excluded.calculator_config,
  disclaimer = excluded.disclaimer,
  updated_at = now();

-- Published content reader RPCs (stable for prerender + SPA)
create or replace function public.growth_get_published_microsite(p_slug text, p_category text default 'sample')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare r jsonb;
begin
  select jsonb_build_object(
    'id', g.id, 'slug', g.slug, 'display_name', g.display_name,
    'specialisations', g.specialisations, 'service_areas', g.service_areas,
    'contact', g.contact, 'regulatory_disclosure', g.regulatory_disclosure,
    'content', g.content, 'canonical_path', g.canonical_path,
    'meta_title', g.meta_title, 'meta_description', g.meta_description,
    'broker_member_id', g.broker_member_id, 'referral_code', m.referral_code,
    'brokerage', coalesce(o.trading_name, o.name)
  ) into r
  from growth_broker_microsites g
  join sales_team_members m on m.id = g.broker_member_id
  join organisations o on o.id = g.tenant_id
  where g.slug = lower(trim(p_slug))
    and g.data_category = coalesce(nullif(trim(p_category), ''), 'sample')
    and g.status = 'published'
  limit 1;
  return r;
end $$;

create or replace function public.growth_get_published_landing(p_slug text, p_category text default 'sample')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare r jsonb;
begin
  select jsonb_build_object(
    'id', g.id, 'slug', g.slug, 'product_key', g.product_key,
    'title', g.title, 'body', g.body,
    'meta_title', g.meta_title, 'meta_description', g.meta_description,
    'canonical_path', g.canonical_path,
    'default_broker_member_id', g.default_broker_member_id,
    'referral_code', m.referral_code
  ) into r
  from growth_landing_pages g
  left join sales_team_members m on m.id = g.default_broker_member_id
  where g.slug = lower(trim(p_slug))
    and g.data_category = coalesce(nullif(trim(p_category), ''), 'sample')
    and g.status = 'published'
  limit 1;
  return r;
end $$;

create or replace function public.growth_get_published_tool(p_slug text, p_category text default 'sample')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare r jsonb;
begin
  select jsonb_build_object(
    'id', g.id, 'slug', g.slug, 'title', g.title, 'description', g.description,
    'calculator_config', g.calculator_config, 'disclaimer', g.disclaimer,
    'canonical_path', g.canonical_path,
    'meta_title', g.meta_title, 'meta_description', g.meta_description,
    'default_broker_member_id', g.default_broker_member_id,
    'referral_code', m.referral_code
  ) into r
  from growth_tools g
  left join sales_team_members m on m.id = g.default_broker_member_id
  where g.slug = lower(trim(p_slug))
    and g.data_category = coalesce(nullif(trim(p_category), ''), 'sample')
    and g.status = 'published'
  limit 1;
  return r;
end $$;

create or replace function public.growth_list_published_paths(p_category text default 'sample')
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(x.obj order by x.path), '[]'::jsonb)
  from (
    select canonical_path as path,
      jsonb_build_object(
        'path', canonical_path,
        'type', 'microsite',
        'meta_title', meta_title,
        'meta_description', meta_description
      ) as obj
    from growth_broker_microsites
    where status = 'published' and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
    union all
    select canonical_path,
      jsonb_build_object(
        'path', canonical_path,
        'type', 'landing',
        'meta_title', meta_title,
        'meta_description', meta_description
      )
    from growth_landing_pages
    where status = 'published' and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
    union all
    select canonical_path,
      jsonb_build_object(
        'path', canonical_path,
        'type', 'tool',
        'meta_title', meta_title,
        'meta_description', meta_description
      )
    from growth_tools
    where status = 'published' and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
  ) x;
$$;

revoke all on function public.growth_get_published_microsite(text, text) from public;
revoke all on function public.growth_get_published_landing(text, text) from public;
revoke all on function public.growth_get_published_tool(text, text) from public;
revoke all on function public.growth_list_published_paths(text) from public;
grant execute on function public.growth_get_published_microsite(text, text) to anon, authenticated;
grant execute on function public.growth_get_published_landing(text, text) to anon, authenticated;
grant execute on function public.growth_get_published_tool(text, text) to anon, authenticated;
grant execute on function public.growth_list_published_paths(text) to anon, authenticated;

commit;
