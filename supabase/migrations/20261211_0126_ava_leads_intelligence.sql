-- Ava Lead Intelligence (/ava-leads): automation, research registry, signals,
-- progressive profiles, scoring, propositions, contact gates, MCP capabilities.
-- Apply after 20261210_0125_business_fleet_resume_mileage.sql.

begin;

-- ------------------------------------------------------------------ 0. Prospect identity: allow pre-contact profiles
alter table public.lead_prospects drop constraint if exists lead_prospects_email_check;
alter table public.lead_prospects alter column email drop not null;
alter table public.lead_prospects
  add constraint lead_prospects_email_check
  check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

alter table public.lead_prospects
  add column if not exists trading_name text,
  add column if not exists profile_completeness numeric not null default 0
    check (profile_completeness >= 0 and profile_completeness <= 100),
  add column if not exists opportunity_score numeric,
  add column if not exists verification_summary jsonb not null default '{}'::jsonb,
  add column if not exists profile jsonb not null default '{}'::jsonb,
  add column if not exists source_signal_id uuid,
  add column if not exists source_strategy_key text,
  add column if not exists next_review_at timestamptz,
  add column if not exists assigned_broker_id uuid,
  add column if not exists contact_eligible boolean not null default false,
  add column if not exists intelligence_stage text not null default 'discovered'
    check (intelligence_stage in (
      'signal','opportunity','discovered','profile','enrich','score','proposition','broker_review','convert','monitor'
    ));

-- Non-unique: sample data may share hosts; ava_leads_upsert_prospect still prefers host match.
create index if not exists lead_prospects_host_lookup_idx
  on public.lead_prospects (tenant_id, data_category, website_host)
  where website_host is not null and length(trim(website_host)) > 0;

-- ------------------------------------------------------------------ 1. Research source registry
create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.organisations(id),
  source_key text not null,
  display_name text not null,
  category text not null
    check (category in (
      'economic','fleet','business','insurance','seasonal','geographical','partnership','company','internal'
    )),
  base_url text,
  access_method text not null default 'public_web'
    check (access_method in ('api','feed','public_web','internal','manual')),
  frequency_cron text not null default '0 3 * * *',
  reliability_rating numeric not null default 0.7
    check (reliability_rating >= 0 and reliability_rating <= 1),
  cost_per_call_zar numeric not null default 0,
  permissions jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  last_success_at timestamptz,
  last_error text,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_key)
);

-- ------------------------------------------------------------------ 2. Strategies (Fleet Hunter etc.)
create table if not exists public.research_strategies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  strategy_key text not null,
  display_name text not null,
  description text not null default '',
  target_industries text[] not null default '{}',
  target_regions text[] not null default '{}',
  proposition_products text[] not null default '{}',
  operating_mode text not null default 'research_profile'
    check (operating_mode in (
      'research_only','research_profile','research_profile_qualify','full_allocate','contact_eligible'
    )),
  enabled boolean not null default false,
  status text not null default 'stopped'
    check (status in ('stopped','running','paused')),
  daily_prospect_limit int not null default 25,
  schedule_cron text not null default '0 5 * * *',
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, strategy_key)
);

-- ------------------------------------------------------------------ 3. Automation engine
create table if not exists public.ava_leads_engine (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  master_enabled boolean not null default false,
  operating_mode text not null default 'research_profile'
    check (operating_mode in (
      'research_only','research_profile','research_profile_qualify','full_allocate','contact_eligible'
    )),
  target_industries text[] not null default array['logistics','transport','construction','retail','manufacturing'],
  target_regions text[] not null default array['Gauteng','Western Cape','KwaZulu-Natal'],
  daily_prospect_limit int not null default 25,
  daily_budget_zar numeric not null default 100,
  monthly_budget_zar numeric not null default 2000,
  morning_briefing_time text not null default '07:30',
  contact_compliance_required boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category)
);

create table if not exists public.automation_budgets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  period_type text not null check (period_type in ('daily','monthly')),
  period_key text not null,
  spent_zar numeric not null default 0,
  spent_usd numeric not null default 0,
  operations_count int not null default 0,
  ceiling_zar numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, period_type, period_key)
);

create table if not exists public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  rule_key text not null,
  display_name text not null,
  trigger_type text not null check (trigger_type in ('cron','event','on_demand')),
  cron_expr text,
  event_key text,
  strategy_key text,
  enabled boolean not null default true,
  depends_on text[] not null default '{}',
  config jsonb not null default '{}'::jsonb,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, data_category, rule_key)
);

create table if not exists public.automation_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  job_type text not null,
  strategy_key text,
  rule_key text,
  status text not null default 'queued'
    check (status in ('queued','running','paused','completed','failed','cancelled')),
  trigger_source text not null default 'schedule'
    check (trigger_source in ('schedule','on_demand','event','retry')),
  idempotency_key text not null,
  inputs jsonb not null default '{}'::jsonb,
  outputs jsonb not null default '{}'::jsonb,
  progress jsonb not null default '{}'::jsonb,
  error jsonb,
  cost_zar numeric not null default 0,
  cost_usd numeric not null default 0,
  cancel_requested boolean not null default false,
  locked_by text,
  locked_at timestamptz,
  attempt int not null default 0,
  initiated_by uuid,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, idempotency_key)
);

create index if not exists automation_jobs_status_idx
  on public.automation_jobs (tenant_id, data_category, status, created_at desc);

create table if not exists public.automation_job_steps (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  job_id uuid not null references public.automation_jobs(id) on delete cascade,
  seq int not null,
  step_key text not null,
  name text not null,
  status text not null default 'pending'
    check (status in ('pending','running','completed','failed','skipped','cancelled')),
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  error jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  unique (job_id, seq)
);

create table if not exists public.automation_audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  action text not null,
  entity_table text,
  entity_id uuid,
  actor_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ 4. Market intelligence
create table if not exists public.research_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  automation_job_id uuid references public.automation_jobs(id) on delete set null,
  source_id uuid references public.research_sources(id) on delete set null,
  strategy_key text,
  status text not null default 'completed',
  summary text,
  cost_zar numeric not null default 0,
  evidence_count int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.research_evidence (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  research_run_id uuid references public.research_runs(id) on delete set null,
  source_id uuid references public.research_sources(id) on delete set null,
  url text,
  title text,
  excerpt text,
  retrieved_at timestamptz not null default now(),
  reliability numeric,
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.market_signals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  signal_key text,
  title text not null,
  summary text not null default '',
  signal_type text not null default 'industry_trend',
  industry text,
  region text,
  strength numeric not null default 0.5,
  evidence_ids uuid[] not null default '{}',
  research_run_id uuid references public.research_runs(id) on delete set null,
  status text not null default 'active'
    check (status in ('active','archived','consumed')),
  detected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.market_opportunities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  signal_id uuid references public.market_signals(id) on delete set null,
  strategy_key text,
  title text not null,
  summary text not null default '',
  products text[] not null default '{}',
  target_industries text[] not null default '{}',
  target_regions text[] not null default '{}',
  status text not null default 'open'
    check (status in ('open','working','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.lead_prospects
  drop constraint if exists lead_prospects_source_signal_id_fkey;
alter table public.lead_prospects
  add constraint lead_prospects_source_signal_id_fkey
  foreign key (source_signal_id) references public.market_signals(id) on delete set null;

-- ------------------------------------------------------------------ 5. Profile observations, scores, propositions
create table if not exists public.prospect_observations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  prospect_id uuid not null references public.lead_prospects(id) on delete cascade,
  field_key text not null,
  field_area text not null default 'operations',
  value jsonb not null,
  verification_status text not null default 'unknown'
    check (verification_status in ('verified','reported','inferred','estimated','unknown')),
  confidence numeric,
  evidence_id uuid references public.research_evidence(id) on delete set null,
  source_url text,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists prospect_observations_prospect_idx
  on public.prospect_observations (prospect_id, field_key, observed_at desc);

create table if not exists public.prospect_scores (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  prospect_id uuid not null references public.lead_prospects(id) on delete cascade,
  total_score numeric not null,
  components jsonb not null default '{}'::jsonb,
  band text not null check (band in ('queue_review','enrich','monitor','archive')),
  scored_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.prospect_opportunities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  prospect_id uuid not null references public.lead_prospects(id) on delete cascade,
  market_opportunity_id uuid references public.market_opportunities(id) on delete set null,
  product_key text not null,
  fit_score numeric,
  rationale text,
  status text not null default 'identified',
  created_at timestamptz not null default now()
);

create table if not exists public.prospect_propositions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  prospect_id uuid not null references public.lead_prospects(id) on delete cascade,
  title text not null,
  body text not null,
  products text[] not null default '{}',
  status text not null default 'draft'
    check (status in ('draft','ready','approved','rejected','sent')),
  created_by text not null default 'ava',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.prospect_watchlists (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  prospect_id uuid not null references public.lead_prospects(id) on delete cascade,
  reason text,
  next_check_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, data_category, prospect_id)
);

-- ------------------------------------------------------------------ 6. Contact compliance
create table if not exists public.contact_permissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  prospect_id uuid references public.lead_prospects(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,
  channel text not null default 'email',
  lawful_basis text not null default 'none'
    check (lawful_basis in ('none','consent','existing_customer','legitimate_interest_reviewed')),
  consented_at timestamptz,
  source text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_suppressions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  prospect_id uuid references public.lead_prospects(id) on delete cascade,
  email_normalised text,
  phone text,
  reason text not null default 'opt_out',
  created_at timestamptz not null default now()
);

create table if not exists public.ava_leads_analytics_daily (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  day date not null,
  strategy_key text,
  prospects_discovered int not null default 0,
  prospects_qualified int not null default 0,
  propositions_prepared int not null default 0,
  broker_accepted int not null default 0,
  converted int not null default 0,
  cost_zar numeric not null default 0,
  created_at timestamptz not null default now(),
  unique (tenant_id, data_category, day, strategy_key)
);

-- ------------------------------------------------------------------ 7. RLS helper macro
do $$
declare t text;
begin
  foreach t in array array[
    'research_sources','research_strategies','ava_leads_engine','automation_budgets','automation_rules',
    'automation_jobs','automation_job_steps','automation_audit_log','research_runs','research_evidence',
    'market_signals','market_opportunities','prospect_observations','prospect_scores','prospect_opportunities',
    'prospect_propositions','prospect_watchlists','contact_permissions','contact_suppressions','ava_leads_analytics_daily'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$
      drop policy if exists staff_tenant on public.%I;
      create policy staff_tenant on public.%I for all to authenticated
        using (
          (tenant_id is null or tenant_id = (select app.tenant_id()))
          and (select app.is_staff())
        )
        with check (
          (tenant_id is null or tenant_id = (select app.tenant_id()))
          and (select app.is_staff())
        )$p$, t, t);
    if t not in ('research_sources', 'automation_job_steps') then
      execute format($p$
        drop policy if exists category_scope on public.%I;
        create policy category_scope on public.%I as restrictive for all to authenticated
          using (data_category = (select app.active_category()))
          with check (data_category = (select app.active_category()))$p$, t, t);
      execute format($p$
        drop policy if exists operational_tenant on public.%I;
        create policy operational_tenant on public.%I as restrictive for all to authenticated
          using ((select app.tenant_operational()) or (select app.is_platform_staff()) or data_category = 'sample')$p$, t, t);
    end if;
    execute format($p$
      drop policy if exists writer_insert on public.%I;
      create policy writer_insert on public.%I as restrictive for insert to authenticated
        with check ((select app.can_write()))$p$, t, t);
    execute format($p$
      drop policy if exists writer_update on public.%I;
      create policy writer_update on public.%I as restrictive for update to authenticated
        using ((select app.can_write()))$p$, t, t);
    execute format($p$
      drop policy if exists writer_delete on public.%I;
      create policy writer_delete on public.%I as restrictive for delete to authenticated
        using ((select app.can_write()))$p$, t, t);
  end loop;
end $$;

-- Global research_sources readable by staff (tenant_id null = platform catalogue)
drop policy if exists research_sources_read on public.research_sources;
create policy research_sources_read on public.research_sources for select to authenticated
  using ((select app.is_staff()));

-- ------------------------------------------------------------------ 8. Seed research sources (catalogue)
insert into public.research_sources (source_key, display_name, category, base_url, access_method, frequency_cron, reliability_rating, cost_per_call_zar)
values
  ('stats_sa', 'Stats SA', 'economic', 'https://www.statssa.gov.za/', 'public_web', '0 3 * * *', 0.9, 0),
  ('sarb', 'SARB', 'economic', 'https://www.resbank.co.za/', 'public_web', '0 3 * * *', 0.9, 0),
  ('naamsa', 'naamsa', 'fleet', 'https://naamsa.net/', 'public_web', '0 3 * * 1', 0.85, 0),
  ('cipc', 'CIPC', 'company', 'https://www.cipc.co.za/', 'public_web', '0 4 * * *', 0.8, 0),
  ('etender', 'eTender Portal', 'business', 'https://www.etenders.gov.za/', 'public_web', '0 4 * * *', 0.85, 0),
  ('engineering_news', 'Engineering News', 'business', 'https://www.engineeringnews.co.za/', 'public_web', '0 3 * * *', 0.7, 0),
  ('businesstech', 'BusinessTech', 'business', 'https://businesstech.co.za/', 'public_web', '0 3 * * *', 0.7, 0),
  ('saia', 'SAIA', 'insurance', 'https://www.saia.co.za/', 'public_web', '0 3 * * 1', 0.85, 0),
  ('company_websites', 'Company websites', 'company', null, 'public_web', '0 5 * * *', 0.75, 0.5),
  ('industry_associations', 'Industry associations', 'partnership', null, 'public_web', '0 3 * * 1', 0.7, 0),
  ('bcovered_db', 'B-Covered database', 'internal', null, 'internal', '0 6 * * *', 1.0, 0),
  ('cartrack_referrals', 'Cartrack referrals', 'partnership', null, 'manual', '0 6 * * 1', 0.9, 0)
on conflict (source_key) do update set
  display_name = excluded.display_name,
  base_url = excluded.base_url,
  updated_at = now();

commit;
