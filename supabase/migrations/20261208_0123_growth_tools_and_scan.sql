-- Seed remaining Growth tools, second broker microsite, opportunity scan helper.

begin;

insert into public.growth_tools (
  tenant_id, data_category, slug, title, description, calculator_config, disclaimer,
  status, published_at, canonical_path, meta_title, meta_description, default_broker_member_id
)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  v.slug,
  v.title,
  v.description,
  '{}'::jsonb,
  v.disclaimer,
  'published',
  now(),
  '/growth/tools/' || v.slug,
  v.title || ' | B-Covered',
  v.description,
  m.id
from public.sales_team_members m
cross join (values
  ('vehicle-value', 'Vehicle insurance value review', 'Illustrative sum-insured band from purchase price and year.', 'Not a quotation or valuation certificate.'),
  ('health-check', 'Insurance health check', 'Quick completeness score for personal covers.', 'Not financial advice.'),
  ('home-contents', 'Home contents assessment', 'Room-based contents illustration.', 'Itemise high-value items with your broker.'),
  ('commercial-risk', 'Commercial risk assessment', 'Theme checklist for business exposures.', 'Not a Risk Twin or advice.'),
  ('policy-schedule', 'Policy schedule review', 'Structural checklist against pasted schedule text.', 'Does not interpret cover.'),
  ('quote-request', 'Quotation request', 'Send a structured quotation request to a B-Covered broker.', 'Starts an enquiry only.')
) as v(slug, title, description, disclaimer)
where m.referral_code = 'NALEDI-MZRL'
on conflict (tenant_id, data_category, slug) do update set
  status = 'published',
  title = excluded.title,
  description = excluded.description,
  updated_at = now();

insert into public.growth_broker_microsites (
  tenant_id, data_category, broker_member_id, slug, display_name,
  specialisations, service_areas, contact, regulatory_disclosure, content,
  status, published_at, approved_at, canonical_path, meta_title, meta_description
)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  m.id,
  'lerato',
  m.full_name,
  array['Motor', 'Personal lines'],
  array['Pretoria', 'Centurion'],
  jsonb_build_object(
    'email', coalesce(m.email, 'lerato@bcovered.co.za'),
    'phone', coalesce(m.phone, '012 555 0200'),
    'referral_code', m.referral_code
  ),
  m.full_name || ' is a representative of B-Covered, an authorised financial services provider. This page does not constitute financial advice.',
  jsonb_build_object(
    'headline', 'Clear motor and personal cover',
    'intro', 'I help clients around Pretoria compare short-term options and prepare for renewals.',
    'ava_prompt', 'Ask Ava to prepare your quotation questions, then send them to me.'
  ),
  'published',
  now(),
  now(),
  '/growth/b/lerato',
  m.full_name || ' · Insurance broker | B-Covered',
  'Speak to ' || m.full_name || ' at B-Covered about motor and personal insurance.'
from public.sales_team_members m
where m.referral_code = 'LERATO-QSA4'
on conflict (tenant_id, data_category, slug) do update set
  status = 'published',
  updated_at = now();

create or replace function public.growth_run_opportunity_scan(p_category text default 'sample')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid;
  inserted int := 0;
  prev_clicks bigint;
  curr_clicks bigint;
begin
  tid := (select app.tenant_id());
  if tid is null or not (select app.is_staff()) then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;

  select coalesce(sum(clicks), 0) into curr_clicks
  from growth_metric_snapshots
  where tenant_id = tid and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
    and period_end >= current_date - 14;

  select coalesce(sum(clicks), 0) into prev_clicks
  from growth_metric_snapshots
  where tenant_id = tid and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
    and period_end < current_date - 14
    and period_end >= current_date - 28;

  if curr_clicks < prev_clicks and prev_clicks > 0 then
    insert into growth_recommendations (tenant_id, data_category, rec_type, title, summary, proposed_content, status, priority, dims)
    values (
      tid,
      coalesce(nullif(trim(p_category), ''), 'sample'),
      'declining_search',
      'Clicks declined vs prior fortnight',
      format('Clicks moved from %s to %s. Review landing pages and Search Console queries.', prev_clicks, curr_clicks),
      jsonb_build_object('action', 'review_gsc', 'prev_clicks', prev_clicks, 'curr_clicks', curr_clicks),
      'proposed',
      70,
      jsonb_build_object('window', '14d')
    );
    inserted := inserted + 1;
  end if;

  -- Content gap: if no buildings landing published, propose one.
  if not exists (
    select 1 from growth_landing_pages
    where tenant_id = tid and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
      and product_key = 'building-insurance' and status = 'published'
  ) and not exists (
    select 1 from growth_recommendations
    where tenant_id = tid and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
      and rec_type = 'content_gap' and title ilike '%buildings%' and status in ('proposed', 'approved')
  ) then
    insert into growth_recommendations (tenant_id, data_category, rec_type, title, summary, proposed_content, status, priority, dims)
    values (
      tid,
      coalesce(nullif(trim(p_category), ''), 'sample'),
      'content_gap',
      'Publish buildings insurance landing',
      'No published buildings landing page detected for this brokerage.',
      jsonb_build_object('slug', 'building-insurance', 'product_key', 'building-insurance'),
      'proposed',
      75,
      jsonb_build_object('product', 'building-insurance')
    );
    inserted := inserted + 1;
  end if;

  return jsonb_build_object('ok', true, 'inserted', inserted, 'curr_clicks', curr_clicks, 'prev_clicks', prev_clicks);
end $$;

revoke all on function public.growth_run_opportunity_scan(text) from public;
grant execute on function public.growth_run_opportunity_scan(text) to authenticated;

commit;
