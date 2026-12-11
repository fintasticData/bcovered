-- Register /ava-leads MCP capabilities (owned by Ava).
-- Apply after 20261211_0127_ava_leads_rpcs.sql.

begin;

insert into public.business_capabilities (
  capability_key, business_name, description, family, entity_types,
  io_class, approval_level, handler_kind, handler_name, environments,
  implementation_status, testing_status, enabled, owned_by_copilot, version
) values
  ('ava.leads.research_market_trends', 'Research market trends', 'Research SA market developments from configured sources.', 'leads', array['market_signal'],
   'write', 2, 'mcp_job', 'ava.leads.research_market_trends', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.identify_opportunities', 'Identify market opportunities', 'Translate market signals into B-Covered opportunities.', 'leads', array['market_opportunity'],
   'write', 2, 'mcp_job', 'ava.leads.identify_opportunities', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.discover_businesses', 'Discover businesses', 'Find businesses matching an opportunity or strategy.', 'leads', array['lead_prospect'],
   'write', 2, 'mcp_job', 'ava.leads.discover_businesses', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.research_business', 'Research a business', 'Investigate a specific prospective business.', 'leads', array['lead_prospect'],
   'write', 2, 'mcp_job', 'ava.leads.research_business', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.enrich_profile', 'Enrich prospect profile', 'Update structured prospect profile with evidence.', 'leads', array['lead_prospect'],
   'write', 2, 'mcp_job', 'ava.leads.enrich_profile', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.score_prospect', 'Score prospect', 'Score opportunity attractiveness with transparent weights.', 'leads', array['lead_prospect'],
   'write', 1, 'mcp_job', 'ava.leads.score_prospect', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.prepare_proposition', 'Prepare proposition', 'Draft an internal engagement proposition for a prospect.', 'leads', array['lead_prospect'],
   'write', 2, 'mcp_job', 'ava.leads.prepare_proposition', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.assign_prospect', 'Assign prospect', 'Allocate a researched prospect to a broker.', 'leads', array['lead_prospect'],
   'write', 3, 'mcp_job', 'ava.leads.assign_prospect', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.convert_to_lead', 'Convert prospect to lead', 'Promote a qualified prospect into the CRM lead pipeline.', 'leads', array['lead','lead_prospect'],
   'write', 3, 'mcp_job', 'ava.leads.convert_to_lead', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.get_morning_briefing', 'Morning briefing', 'Retrieve Ava Leads morning intelligence briefing.', 'leads', array['briefing'],
   'read', 1, 'mcp_job', 'ava.leads.get_morning_briefing', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.configure_automation', 'Configure Ava Leads automation', 'Update Ava Leads engine settings.', 'leads', array['automation'],
   'write', 3, 'mcp_job', 'ava.leads.configure_automation', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.pause_automation', 'Pause Ava Leads automation', 'Pause the engine or a strategy.', 'leads', array['automation'],
   'write', 3, 'mcp_job', 'ava.leads.pause_automation', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.run_now', 'Run Ava Leads job now', 'On-demand start of a research or enrichment job.', 'leads', array['automation'],
   'write', 3, 'mcp_job', 'ava.leads.run_now', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.get_status', 'Ava Leads status', 'Retrieve automation engine and job status.', 'leads', array['automation'],
   'read', 1, 'mcp_job', 'ava.leads.get_status', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.get_costs', 'Ava Leads costs', 'Review research consumption and costs.', 'leads', array['automation'],
   'read', 1, 'mcp_job', 'ava.leads.get_costs', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.contact_eligible', 'Contact eligibility check', 'Mandatory compliance gate before outreach.', 'leads', array['lead_prospect'],
   'read', 1, 'mcp_job', 'ava.leads.contact_eligible', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.get_analytics', 'Ava Leads analytics', 'Conversion and cost analytics by strategy.', 'leads', array['analytics'],
   'read', 1, 'mcp_job', 'ava.leads.get_analytics', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1'),
  ('ava.leads.list_prospects', 'List Ava Leads prospects', 'List researched prospects in the Prospect Pool.', 'leads', array['lead_prospect'],
   'read', 1, 'mcp_job', 'ava.leads.list_prospects', array['sample','live'],
   'implemented', 'untested', true, 'ava', '1')
on conflict (capability_key, version) do update set
  business_name = excluded.business_name,
  description = excluded.description,
  enabled = excluded.enabled,
  implementation_status = excluded.implementation_status,
  owned_by_copilot = excluded.owned_by_copilot,
  approval_level = excluded.approval_level,
  updated_at = now();

insert into public.business_intentions (
  intention_key, title, description, supported_roles, capability_keys,
  nl_phrases, owned_by_copilot, implementation_status, enabled
) values (
  'ava_leads_morning_briefing',
  'Ava Leads morning briefing',
  'Present daily market and prospect intelligence for the brokerage.',
  array['broker','manager','admin'],
  array['ava.leads.get_morning_briefing','ava.leads.get_status','ava.leads.list_prospects'],
  array[
    'morning briefing',
    'ava leads briefing',
    'what opportunities today',
    'show lead intelligence',
    'fleet hunter status'
  ],
  'ava',
  'implemented',
  true
)
on conflict (intention_key) do update set
  capability_keys = excluded.capability_keys,
  nl_phrases = excluded.nl_phrases,
  enabled = true,
  updated_at = now();

commit;
