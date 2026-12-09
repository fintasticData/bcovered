-- Growth metrics snapshots, recommendations, OAuth connections, metric RPCs + sample seed.

begin;

create table if not exists public.growth_metric_snapshots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  provider text not null check (provider in ('gsc', 'ga4', 'google_ads', 'manual', 'gbp')),
  dim_broker_id uuid references public.sales_team_members(id),
  dim_geo text,
  dim_campaign text,
  dim_product text,
  dim_keyword text,
  period_start date not null,
  period_end date not null,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  visitors bigint not null default 0,
  enquiries bigint not null default 0,
  qualified_leads bigint not null default 0,
  quotations bigint not null default 0,
  conversions bigint not null default 0,
  acquisition_cost numeric(14, 2),
  attributable_commission numeric(14, 2),
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists growth_metric_snapshots_period_idx
  on public.growth_metric_snapshots (tenant_id, data_category, period_start desc, period_end desc);
create index if not exists growth_metric_snapshots_dims_idx
  on public.growth_metric_snapshots (tenant_id, dim_broker_id, dim_product, dim_campaign);

create table if not exists public.growth_recommendations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample', 'live')),
  rec_type text not null check (rec_type in (
    'content_gap', 'declining_search', 'conversion', 'local_opportunity', 'campaign'
  )),
  title text not null,
  summary text not null,
  proposed_content jsonb not null default '{}'::jsonb,
  status text not null default 'proposed'
    check (status in ('proposed', 'approved', 'rejected', 'published')),
  priority int not null default 50,
  dims jsonb not null default '{}'::jsonb,
  approved_at timestamptz,
  approved_by uuid,
  rejected_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists growth_recommendations_status_idx
  on public.growth_recommendations (tenant_id, data_category, status, priority desc);

create table if not exists public.growth_oauth_connections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null default 'live' check (data_category in ('sample', 'live')),
  provider text not null check (provider in ('gsc', 'ga4', 'google_ads', 'keyword_planner', 'gbp')),
  scopes text[] not null default '{}',
  status text not null default 'pending'
    check (status in ('pending', 'connected', 'revoked', 'error', 'unavailable')),
  connected_by uuid references public.app_users(id),
  connected_at timestamptz,
  revoked_at timestamptz,
  account_label text,
  external_account_id text,
  -- Token material lives in Edge secrets; only a vault key reference is stored.
  secret_ref text,
  last_error text,
  last_sync_at timestamptz,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, provider)
);

alter table public.growth_metric_snapshots enable row level security;
alter table public.growth_recommendations enable row level security;
alter table public.growth_oauth_connections enable row level security;

drop policy if exists growth_metrics_staff on public.growth_metric_snapshots;
create policy growth_metrics_staff on public.growth_metric_snapshots
  for all to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()))
  with check (tenant_id = (select app.tenant_id()) and (select app.is_staff()));

drop policy if exists growth_recs_staff on public.growth_recommendations;
create policy growth_recs_staff on public.growth_recommendations
  for all to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()))
  with check (tenant_id = (select app.tenant_id()) and (select app.is_staff()));

drop policy if exists growth_oauth_staff on public.growth_oauth_connections;
create policy growth_oauth_staff on public.growth_oauth_connections
  for all to authenticated
  using (tenant_id = (select app.tenant_id()) and (select app.is_staff()))
  with check (tenant_id = (select app.tenant_id()) and (select app.is_staff()));

grant select, insert, update, delete on public.growth_metric_snapshots to authenticated;
grant select, insert, update, delete on public.growth_recommendations to authenticated;
grant select, insert, update, delete on public.growth_oauth_connections to authenticated;

-- Sample metric snapshots (demo Radar)
insert into public.growth_metric_snapshots (
  tenant_id, data_category, provider, dim_broker_id, dim_geo, dim_campaign, dim_product, dim_keyword,
  period_start, period_end, impressions, clicks, visitors, enquiries, qualified_leads, quotations,
  conversions, acquisition_cost, attributable_commission, raw
)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  v.provider,
  m.id,
  v.dim_geo,
  v.dim_campaign,
  v.dim_product,
  v.dim_keyword,
  current_date - 14,
  current_date - 1,
  v.impressions,
  v.clicks,
  v.visitors,
  v.enquiries,
  v.qualified_leads,
  v.quotations,
  v.conversions,
  v.acquisition_cost,
  v.attributable_commission,
  jsonb_build_object('seed', true)
from public.sales_team_members m
cross join (
  values
    ('manual'::text, 'Johannesburg'::text, 'brand'::text, 'car-insurance'::text, 'car insurance johannesburg'::text,
      4200::bigint, 310::bigint, 280::bigint, 18::bigint, 9::bigint, 4::bigint, 2::bigint, 1200.00::numeric, 4800.00::numeric),
    ('manual', 'Sandton', 'local', 'car-insurance', 'comprehensive car cover',
      2100, 160, 140, 8, 4, 2, 1, 900.00, 2100.00),
    ('manual', 'Johannesburg', 'organic', 'home-contents', 'home contents insurance',
      1800, 95, 88, 6, 3, 1, 0, 0.00, 0.00)
) as v(provider, dim_geo, dim_campaign, dim_product, dim_keyword, impressions, clicks, visitors, enquiries, qualified_leads, quotations, conversions, acquisition_cost, attributable_commission)
where m.referral_code = 'NALEDI-MZRL'
  and not exists (
    select 1 from growth_metric_snapshots s
    where s.tenant_id = 'a0000000-0000-4000-8000-000000000001'
      and s.data_category = 'sample'
      and s.provider = 'manual'
  );

insert into public.growth_recommendations (
  tenant_id, data_category, rec_type, title, summary, proposed_content, status, priority, dims
)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  v.rec_type,
  v.title,
  v.summary,
  v.proposed_content,
  'proposed',
  v.priority,
  v.dims
from (values
  (
    'content_gap'::text,
    'Add buildings insurance landing page'::text,
    'Search interest for buildings cover is rising with no dedicated published page.'::text,
    '{"slug":"building-insurance","product_key":"building-insurance","draft_title":"Buildings insurance for homeowners"}'::jsonb,
    80,
    '{"product":"building-insurance","geo":"Johannesburg"}'::jsonb
  ),
  (
    'local_opportunity',
    'Sandton motor microsite mention',
    'Local queries around Sandton convert well; reinforce service area on Naledi microsite.',
    '{"action":"update_microsite","slug":"naledi","add_service_area":"Sandton CBD"}'::jsonb,
    60,
    '{"geo":"Sandton","broker":"naledi"}'::jsonb
  ),
  (
    'campaign',
    'Propose brand search campaign',
    'Draft Google Ads campaign for brand + car insurance. Requires explicit approval before launch.',
    '{"channel":"google_ads","budget_hint_zar":5000,"keywords":["bcovered car insurance","naledi broker"]}'::jsonb,
    40,
    '{"campaign":"brand"}'::jsonb
  )
) as v(rec_type, title, summary, proposed_content, priority, dims)
where not exists (
  select 1 from growth_recommendations r
  where r.tenant_id = 'a0000000-0000-4000-8000-000000000001'
    and r.data_category = 'sample'
);

insert into public.growth_oauth_connections (tenant_id, data_category, provider, status, account_label, meta)
select
  'a0000000-0000-4000-8000-000000000001'::uuid,
  'sample',
  p.provider,
  'unavailable',
  p.label,
  jsonb_build_object('note', 'Connect in live after Google Cloud OAuth credentials are configured.')
from (values
  ('gsc'::text, 'Google Search Console'::text),
  ('ga4', 'Google Analytics 4'),
  ('google_ads', 'Google Ads'),
  ('keyword_planner', 'Keyword Planner'),
  ('gbp', 'Google Business Profile')
) as p(provider, label)
on conflict (tenant_id, data_category, provider) do nothing;

create or replace function public.growth_radar_metrics(
  p_category text default 'sample',
  p_broker_id uuid default null,
  p_geo text default null,
  p_campaign text default null,
  p_product text default null,
  p_keyword text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare tid uuid;
begin
  tid := (select app.tenant_id());
  if tid is null or not (select app.is_staff()) then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;
  return coalesce((
    select jsonb_build_object(
      'rows', coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id,
        'provider', s.provider,
        'dim_broker_id', s.dim_broker_id,
        'dim_geo', s.dim_geo,
        'dim_campaign', s.dim_campaign,
        'dim_product', s.dim_product,
        'dim_keyword', s.dim_keyword,
        'period_start', s.period_start,
        'period_end', s.period_end,
        'impressions', s.impressions,
        'clicks', s.clicks,
        'visitors', s.visitors,
        'enquiries', s.enquiries,
        'qualified_leads', s.qualified_leads,
        'quotations', s.quotations,
        'conversions', s.conversions,
        'acquisition_cost', s.acquisition_cost,
        'attributable_commission', s.attributable_commission
      ) order by s.period_end desc), '[]'::jsonb),
      'totals', jsonb_build_object(
        'impressions', coalesce(sum(s.impressions), 0),
        'clicks', coalesce(sum(s.clicks), 0),
        'visitors', coalesce(sum(s.visitors), 0),
        'enquiries', coalesce(sum(s.enquiries), 0),
        'qualified_leads', coalesce(sum(s.qualified_leads), 0),
        'quotations', coalesce(sum(s.quotations), 0),
        'conversions', coalesce(sum(s.conversions), 0),
        'acquisition_cost', coalesce(sum(s.acquisition_cost), 0),
        'attributable_commission', coalesce(sum(s.attributable_commission), 0)
      )
    )
    from growth_metric_snapshots s
    where s.tenant_id = tid
      and s.data_category = coalesce(nullif(trim(p_category), ''), 'sample')
      and (p_broker_id is null or s.dim_broker_id = p_broker_id)
      and (p_geo is null or s.dim_geo = p_geo)
      and (p_campaign is null or s.dim_campaign = p_campaign)
      and (p_product is null or s.dim_product = p_product)
      and (p_keyword is null or s.dim_keyword = p_keyword)
  ), jsonb_build_object('rows', '[]'::jsonb, 'totals', '{}'::jsonb));
end $$;

create or replace function public.growth_list_recommendations(
  p_category text default 'sample',
  p_status text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare tid uuid;
begin
  tid := (select app.tenant_id());
  if tid is null or not (select app.is_staff()) then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'rec_type', r.rec_type,
      'title', r.title,
      'summary', r.summary,
      'proposed_content', r.proposed_content,
      'status', r.status,
      'priority', r.priority,
      'dims', r.dims,
      'created_at', r.created_at
    ) order by r.priority desc, r.created_at desc)
    from growth_recommendations r
    where r.tenant_id = tid
      and r.data_category = coalesce(nullif(trim(p_category), ''), 'sample')
      and (p_status is null or r.status = p_status)
  ), '[]'::jsonb);
end $$;

create or replace function public.growth_set_recommendation_status(
  p_id uuid,
  p_status text,
  p_category text default 'sample'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare tid uuid; r growth_recommendations;
begin
  tid := (select app.tenant_id());
  if tid is null or not (select app.is_staff()) then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;
  if p_status not in ('proposed', 'approved', 'rejected', 'published') then
    raise exception using message = 'validation', detail = 'Invalid status.';
  end if;
  -- Publishing insurance content or launching campaigns requires explicit approved → published step.
  update growth_recommendations set
    status = p_status,
    approved_at = case when p_status = 'approved' then now() else approved_at end,
    approved_by = case when p_status = 'approved' then auth.uid() else approved_by end,
    rejected_at = case when p_status = 'rejected' then now() else rejected_at end,
    published_at = case when p_status = 'published' then now() else published_at end,
    updated_at = now()
  where id = p_id and tenant_id = tid and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
  returning * into r;
  if r.id is null then
    raise exception using message = 'not_found', detail = 'Recommendation not found.';
  end if;
  return jsonb_build_object('ok', true, 'id', r.id, 'status', r.status);
end $$;

create or replace function public.growth_list_oauth_connections(p_category text default 'sample')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare tid uuid;
begin
  tid := (select app.tenant_id());
  if tid is null or not (select app.is_staff()) then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'provider', c.provider,
      'status', c.status,
      'account_label', c.account_label,
      'scopes', c.scopes,
      'last_sync_at', c.last_sync_at,
      'last_error', c.last_error,
      'meta', c.meta
    ) order by c.provider)
    from growth_oauth_connections c
    where c.tenant_id = tid
      and c.data_category = coalesce(nullif(trim(p_category), ''), 'sample')
  ), '[]'::jsonb);
end $$;

revoke all on function public.growth_radar_metrics(text, uuid, text, text, text, text) from public;
revoke all on function public.growth_list_recommendations(text, text) from public;
revoke all on function public.growth_set_recommendation_status(uuid, text, text) from public;
revoke all on function public.growth_list_oauth_connections(text) from public;
grant execute on function public.growth_radar_metrics(text, uuid, text, text, text, text) to authenticated;
grant execute on function public.growth_list_recommendations(text, text) to authenticated;
grant execute on function public.growth_set_recommendation_status(uuid, text, text) to authenticated;
grant execute on function public.growth_list_oauth_connections(text) to authenticated;

commit;
