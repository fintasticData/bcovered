-- Universal Operations: process metadata on business_capabilities.
-- Extends Fintastic Connections so Ava and UI share bulk / processing semantics.

begin;

alter table public.business_capabilities
  add column if not exists bulk_support boolean not null default false,
  add column if not exists processing_mode text not null default 'individual',
  add column if not exists initiation_channels text[] not null default array['item','selection','ava','automation'],
  add column if not exists side_effects jsonb not null default '[]'::jsonb,
  add column if not exists reversibility text not null default 'none',
  add column if not exists execution_limits jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'business_capabilities_processing_mode_check'
      and conrelid = 'public.business_capabilities'::regclass
  ) then
    alter table public.business_capabilities
      add constraint business_capabilities_processing_mode_check
      check (processing_mode in (
        'same_action','individual','grouped','parallel','sequential',
        'conditional','recurring','comparative'
      ));
  end if;
end $$;

-- Seed Ava Leads process metadata (first E2E bulk journey).
update public.business_capabilities set
  bulk_support = true,
  processing_mode = 'parallel',
  initiation_channels = array['item','selection','ava','automation'],
  side_effects = '["creates_or_updates_lead_prospects"]'::jsonb,
  reversibility = 'none',
  updated_at = now()
where capability_key = 'ava.leads.discover_businesses';

update public.business_capabilities set
  bulk_support = true,
  processing_mode = 'individual',
  initiation_channels = array['item','selection','ava','automation'],
  side_effects = '["updates_lead_prospect_profile"]'::jsonb,
  reversibility = 'none',
  updated_at = now()
where capability_key in ('ava.leads.enrich_profile', 'ava.leads.research_business', 'ava.leads.score_prospect', 'ava.leads.prepare_proposition');

update public.business_capabilities set
  bulk_support = true,
  processing_mode = 'same_action',
  initiation_channels = array['item','selection','ava'],
  side_effects = '["assigns_broker"]'::jsonb,
  reversibility = 'reassign',
  updated_at = now()
where capability_key = 'ava.leads.assign_prospect';

update public.business_capabilities set
  bulk_support = true,
  processing_mode = 'individual',
  initiation_channels = array['item','selection','ava'],
  side_effects = '["creates_crm_lead"]'::jsonb,
  reversibility = 'none',
  updated_at = now()
where capability_key = 'ava.leads.convert_to_lead';

update public.business_capabilities set
  bulk_support = true,
  processing_mode = 'sequential',
  initiation_channels = array['ava','automation'],
  side_effects = '["creates_automation_job"]'::jsonb,
  reversibility = 'cancel_job',
  updated_at = now()
where capability_key in ('ava.leads.run_now', 'ava.leads.research_market_trends', 'ava.leads.identify_opportunities');

update public.business_capabilities set
  bulk_support = true,
  processing_mode = 'same_action',
  initiation_channels = array['ava','selection'],
  side_effects = '[]'::jsonb,
  reversibility = 'none',
  updated_at = now()
where capability_key = 'ava.leads.list_prospects';

update public.business_capabilities set
  bulk_support = false,
  processing_mode = 'individual',
  initiation_channels = array['item','ava'],
  updated_at = now()
where capability_key in (
  'ava.leads.get_status', 'ava.leads.get_costs', 'ava.leads.get_analytics',
  'ava.leads.get_morning_briefing', 'ava.leads.contact_eligible',
  'ava.leads.configure_automation', 'ava.leads.pause_automation'
);

-- Expose new fields on list RPC.
create or replace function public.fc_list_capabilities(p_category text default null)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid;
begin
  t := public.copilot_guard(coalesce(nullif(p_category, ''), app.active_category()));
  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'capability_key', c.capability_key,
          'business_name', c.business_name,
          'description', c.description,
          'family', c.family,
          'io_class', c.io_class,
          'approval_level', c.approval_level,
          'handler_kind', c.handler_kind,
          'handler_name', c.handler_name,
          'environments', c.environments,
          'implementation_status', c.implementation_status,
          'testing_status', c.testing_status,
          'enabled', c.enabled,
          'owned_by_copilot', c.owned_by_copilot,
          'version', c.version,
          'bulk_support', c.bulk_support,
          'processing_mode', c.processing_mode,
          'initiation_channels', c.initiation_channels,
          'side_effects', c.side_effects,
          'reversibility', c.reversibility,
          'execution_limits', c.execution_limits
        )
        order by c.family, c.capability_key
      )
      from public.business_capabilities c
      where c.tenant_id is null or c.tenant_id = t
    ),
    '[]'::jsonb
  );
end;
$$;

commit;
