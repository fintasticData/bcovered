/**
 * Fintastic Connections — bundled capability allowlist for Ava/Russ.
 * Mirrors seeded public.business_capabilities so the Edge planner can refuse
 * unknown or disabled jobs without a round-trip on every call. DB remains source
 * of truth for enable/disable via fc_authorize_capability when available.
 */

export type CopilotOwner = 'ava' | 'russ' | 'shared'
export type IoClass = 'read' | 'write'
export type Category = 'sample' | 'live'
export type ProcessingMode =
  | 'same_action'
  | 'individual'
  | 'grouped'
  | 'parallel'
  | 'sequential'
  | 'conditional'
  | 'recurring'
  | 'comparative'
export type InitiationChannel = 'item' | 'selection' | 'ava' | 'automation'

export interface CapabilityDef {
  capability_key: string
  business_name: string
  family: string
  handler_name: string
  io_class: IoClass
  approval_level: 1 | 2 | 3 | 4 | 5
  owned_by_copilot: CopilotOwner
  environments: Category[]
  enabled: boolean
  implementation_status: string
  /** Universal Operations process metadata (optional on legacy seed rows). */
  bulk_support?: boolean
  processing_mode?: ProcessingMode
  initiation_channels?: InitiationChannel[]
  side_effects?: unknown[]
  reversibility?: string
  execution_limits?: Record<string, unknown>
}

/** Seed mirror — keep in sync with 20261204_0104_fintastic_connections_registry.sql */
export const CAPABILITY_SEED: CapabilityDef[] = [
  { capability_key: 'customers.search', business_name: 'Find customers', family: 'customers', handler_name: 'records.search', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'tested' },
  { capability_key: 'customers.overview', business_name: 'Customer overview', family: 'customers', handler_name: 'records.overview', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'tested' },
  { capability_key: 'customers.history', business_name: 'Customer history', family: 'customers', handler_name: 'history.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'tested' },
  { capability_key: 'policies.list.personal', business_name: 'List personal policies', family: 'policies', handler_name: 'ava.policies.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'policies.get.personal', business_name: 'Get personal policy', family: 'policies', handler_name: 'ava.policy.get', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'policies.list.business', business_name: 'List business policies', family: 'policies', handler_name: 'russ.policies.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'business.overview', business_name: 'Business overview', family: 'businesses', handler_name: 'russ.business.overview', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'renewals.list', business_name: 'List renewals', family: 'renewals', handler_name: 'russ.renewals.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'tasks.create', business_name: 'Create follow-up task', family: 'tasks', handler_name: 'task.create', io_class: 'write', approval_level: 4, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'tasks.sales_followup', business_name: 'Create sales follow-up', family: 'tasks', handler_name: 'sales.followup.create', io_class: 'write', approval_level: 4, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'interactions.record', business_name: 'Record interaction', family: 'communications', handler_name: 'interaction.record', io_class: 'write', approval_level: 4, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'clients.create', business_name: 'Create client', family: 'customers', handler_name: 'client.create', io_class: 'write', approval_level: 4, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'accounts.create', business_name: 'Create account', family: 'customers', handler_name: 'account.create', io_class: 'write', approval_level: 4, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'quotes.request.personal', business_name: 'Create personal quote request', family: 'quotations', handler_name: 'ava.quote_request.create', io_class: 'write', approval_level: 4, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'qe.validate_quote', business_name: 'Validate QE quote request', family: 'quotations', handler_name: 'qe.validate_quote', io_class: 'read', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'qe.generate_quote', business_name: 'Generate QE quote', family: 'quotations', handler_name: 'qe.generate_quote', io_class: 'write', approval_level: 4, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'qe.get_quote_status', business_name: 'Get QE quote status', family: 'quotations', handler_name: 'qe.get_quote_status', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'qe.get_quote_results', business_name: 'Get QE quote results', family: 'quotations', handler_name: 'qe.get_quote_results', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'qe.compare_quotes', business_name: 'Compare QE quotes', family: 'quotations', handler_name: 'qe.compare_quotes', io_class: 'read', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'qe.requote', business_name: 'Requote via QE', family: 'quotations', handler_name: 'qe.requote', io_class: 'write', approval_level: 4, owned_by_copilot: 'ava', environments: ['sample'], enabled: false, implementation_status: 'in_development' },
  { capability_key: 'claims.create', business_name: 'Create claim', family: 'claims', handler_name: 'pc.claim.create', io_class: 'write', approval_level: 4, owned_by_copilot: 'shared', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  // Migration Ava workspace proofs (sample catalogue + Polo journey). Browser services share these keys.
  { capability_key: 'ava.renewals.compare_motor', business_name: 'Compare motor renewal', family: 'renewals', handler_name: 'ava.renewals.compare_motor', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'ava.offers.prepare', business_name: 'Prepare renewal offer', family: 'quotations', handler_name: 'ava.offers.prepare', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'ava.offers.send_for_decision', business_name: 'Send offer for client decision', family: 'quotations', handler_name: 'ava.offers.send_for_decision', io_class: 'write', approval_level: 4, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'ava.tasks.request_broker_option', business_name: 'Request broker renewal option', family: 'tasks', handler_name: 'ava.tasks.request_broker_option', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'ava.renewals.needs_call', business_name: 'Renewals needing a call', family: 'renewals', handler_name: 'ava.renewals.needs_call', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'ava.quotes.alternatives_for_renewal', business_name: 'Quote alternatives for renewal', family: 'quotations', handler_name: 'ava.quotes.alternatives_for_renewal', io_class: 'read', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'themes_list', business_name: 'List appearance themes', family: 'appearance', handler_name: 'themes_list', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'themes_create_batch', business_name: 'Create themes batch', family: 'appearance', handler_name: 'themes_create_batch', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'themes_patch', business_name: 'Patch theme', family: 'appearance', handler_name: 'themes_patch', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'themes_archive', business_name: 'Archive theme', family: 'appearance', handler_name: 'themes_archive', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'appearance.apply_theme', business_name: 'Apply theme to view', family: 'appearance', handler_name: 'appearance.apply_theme', io_class: 'write', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'appearance.preview_view', business_name: 'Prepare renewal call view', family: 'appearance', handler_name: 'appearance.preview_view', io_class: 'write', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'appearance.patch_layout', business_name: 'Patch renewal layout', family: 'appearance', handler_name: 'appearance.patch_layout', io_class: 'write', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'appearance.save_view', business_name: 'Save renewal call view', family: 'appearance', handler_name: 'appearance.save_view', io_class: 'write', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  // Remaining MCP jobs registered so Ava/Russ can keep operating without inventing handlers.
  { capability_key: 'business.create_client', business_name: 'Create business client', family: 'businesses', handler_name: 'business.create_client', io_class: 'write', approval_level: 3, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'ava.life_application.create', business_name: 'Create life application', family: 'policies', handler_name: 'ava.life_application.create', io_class: 'write', approval_level: 3, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'ava.life_application.get', business_name: 'Get life application', family: 'policies', handler_name: 'ava.life_application.get', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'russ.renewals.confirm', business_name: 'Confirm renewal', family: 'renewals', handler_name: 'russ.renewals.confirm', io_class: 'write', approval_level: 4, owned_by_copilot: 'russ', environments: ['sample'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'russ.scheme.overview', business_name: 'Scheme overview', family: 'businesses', handler_name: 'russ.scheme.overview', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'russ.members.list', business_name: 'Scheme members', family: 'businesses', handler_name: 'russ.members.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.workspace.setup', business_name: 'Sales workspace setup', family: 'leads', handler_name: 'sales.workspace.setup', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.profile', business_name: 'Sales profile', family: 'leads', handler_name: 'sales.profile', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.team.invite', business_name: 'Invite sales team', family: 'leads', handler_name: 'sales.team.invite', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.team.list', business_name: 'List sales team', family: 'leads', handler_name: 'sales.team.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.team.invite_link', business_name: 'Sales invite link', family: 'leads', handler_name: 'sales.team.invite_link', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.enquiry.capture', business_name: 'Capture enquiry', family: 'leads', handler_name: 'sales.enquiry.capture', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.book.grid', business_name: 'Sales book grid', family: 'leads', handler_name: 'sales.book.grid', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.client.record', business_name: 'Sales client record', family: 'customers', handler_name: 'sales.client.record', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.client.reassign', business_name: 'Reassign client', family: 'customers', handler_name: 'sales.client.reassign', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.offer.create', business_name: 'Create offer', family: 'quotations', handler_name: 'sales.offer.create', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.offer.message', business_name: 'Offer message', family: 'quotations', handler_name: 'sales.offer.message', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.offer.sent', business_name: 'Mark offer sent', family: 'quotations', handler_name: 'sales.offer.sent', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.offer.accept', business_name: 'Accept offer', family: 'quotations', handler_name: 'sales.offer.accept', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.sale.record', business_name: 'Record sale', family: 'quotations', handler_name: 'sales.sale.record', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.comms.log', business_name: 'Log sales communication', family: 'communications', handler_name: 'sales.comms.log', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.referral.funnel', business_name: 'Referral funnel', family: 'analytics', handler_name: 'sales.referral.funnel', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'sales.team.find', business_name: 'Find sales team', family: 'leads', handler_name: 'sales.team.find', io_class: 'read', approval_level: 1, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.setup', business_name: 'Franchise setup', family: 'governance', handler_name: 'franchise.setup', io_class: 'write', approval_level: 3, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.outlet.update', business_name: 'Update franchise outlet', family: 'governance', handler_name: 'franchise.outlet.update', io_class: 'write', approval_level: 3, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.staff.invite', business_name: 'Invite franchise staff', family: 'governance', handler_name: 'franchise.staff.invite', io_class: 'write', approval_level: 3, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.seller.link', business_name: 'Link franchise seller', family: 'governance', handler_name: 'franchise.seller.link', io_class: 'write', approval_level: 3, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.list', business_name: 'List franchises', family: 'governance', handler_name: 'franchise.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.outlet.get', business_name: 'Get franchise outlet', family: 'governance', handler_name: 'franchise.outlet.get', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.enquiries.grid', business_name: 'Franchise enquiries', family: 'leads', handler_name: 'franchise.enquiries.grid', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.performance', business_name: 'Franchise performance', family: 'analytics', handler_name: 'franchise.performance', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.sales', business_name: 'Franchise sales', family: 'analytics', handler_name: 'franchise.sales', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'franchise.client.attribution', business_name: 'Franchise client attribution', family: 'analytics', handler_name: 'franchise.client.attribution', io_class: 'read', approval_level: 1, owned_by_copilot: 'russ', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.content.get_published', business_name: 'Get published Growth content', family: 'analytics', handler_name: 'growth.content.get_published', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.enquiry.capture', business_name: 'Capture Growth enquiry', family: 'leads', handler_name: 'growth.enquiry.capture', io_class: 'write', approval_level: 3, owned_by_copilot: 'shared', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.radar.metrics', business_name: 'Growth Radar metrics', family: 'analytics', handler_name: 'growth.radar.metrics', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.recommendations.list', business_name: 'List Growth recommendations', family: 'analytics', handler_name: 'growth.recommendations.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.recommendations.propose', business_name: 'Propose Growth recommendation', family: 'analytics', handler_name: 'growth.recommendations.propose', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.content.submit_for_approval', business_name: 'Submit Growth content for approval', family: 'analytics', handler_name: 'growth.content.submit_for_approval', io_class: 'write', approval_level: 3, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.content.publish', business_name: 'Publish Growth content', family: 'analytics', handler_name: 'growth.content.publish', io_class: 'write', approval_level: 4, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'growth.ads.propose_campaign', business_name: 'Propose Google Ads campaign', family: 'analytics', handler_name: 'growth.ads.propose_campaign', io_class: 'write', approval_level: 4, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  // /ava-leads — Ava Lead Intelligence (+ Universal Operations process metadata)
  { capability_key: 'ava.leads.get_status', business_name: 'Ava Leads status', family: 'leads', handler_name: 'ava.leads.get_status', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: false, processing_mode: 'individual', initiation_channels: ['item', 'ava'] },
  { capability_key: 'ava.leads.configure_automation', business_name: 'Configure Ava Leads automation', family: 'leads', handler_name: 'ava.leads.configure_automation', io_class: 'write', approval_level: 3, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: false, processing_mode: 'individual', initiation_channels: ['item', 'ava'] },
  { capability_key: 'ava.leads.pause_automation', business_name: 'Pause Ava Leads automation', family: 'leads', handler_name: 'ava.leads.pause_automation', io_class: 'write', approval_level: 3, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: false, processing_mode: 'individual', initiation_channels: ['item', 'ava'] },
  { capability_key: 'ava.leads.run_now', business_name: 'Run Ava Leads job now', family: 'leads', handler_name: 'ava.leads.run_now', io_class: 'write', approval_level: 3, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'sequential', initiation_channels: ['ava', 'automation'] },
  { capability_key: 'ava.leads.get_morning_briefing', business_name: 'Morning briefing', family: 'leads', handler_name: 'ava.leads.get_morning_briefing', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: false, processing_mode: 'individual', initiation_channels: ['item', 'ava'] },
  { capability_key: 'ava.leads.get_costs', business_name: 'Ava Leads costs', family: 'leads', handler_name: 'ava.leads.get_costs', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: false, processing_mode: 'individual', initiation_channels: ['item', 'ava'] },
  { capability_key: 'ava.leads.list_prospects', business_name: 'List Ava Leads prospects', family: 'leads', handler_name: 'ava.leads.list_prospects', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'same_action', initiation_channels: ['ava', 'selection'] },
  { capability_key: 'ava.leads.score_prospect', business_name: 'Score prospect', family: 'leads', handler_name: 'ava.leads.score_prospect', io_class: 'write', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'individual', initiation_channels: ['item', 'selection', 'ava', 'automation'] },
  { capability_key: 'ava.leads.contact_eligible', business_name: 'Contact eligibility check', family: 'leads', handler_name: 'ava.leads.contact_eligible', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: false, processing_mode: 'individual', initiation_channels: ['item', 'ava'] },
  { capability_key: 'ava.leads.get_analytics', business_name: 'Ava Leads analytics', family: 'leads', handler_name: 'ava.leads.get_analytics', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: false, processing_mode: 'individual', initiation_channels: ['item', 'ava'] },
  { capability_key: 'ava.leads.research_market_trends', business_name: 'Research market trends', family: 'leads', handler_name: 'ava.leads.research_market_trends', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'sequential', initiation_channels: ['ava', 'automation'] },
  { capability_key: 'ava.leads.identify_opportunities', business_name: 'Identify market opportunities', family: 'leads', handler_name: 'ava.leads.identify_opportunities', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'sequential', initiation_channels: ['ava', 'automation'] },
  { capability_key: 'ava.leads.discover_businesses', business_name: 'Discover businesses', family: 'leads', handler_name: 'ava.leads.discover_businesses', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'parallel', initiation_channels: ['item', 'selection', 'ava', 'automation'] },
  { capability_key: 'ava.leads.research_business', business_name: 'Research a business', family: 'leads', handler_name: 'ava.leads.research_business', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'individual', initiation_channels: ['item', 'selection', 'ava', 'automation'] },
  { capability_key: 'ava.leads.enrich_profile', business_name: 'Enrich prospect profile', family: 'leads', handler_name: 'ava.leads.enrich_profile', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'individual', initiation_channels: ['item', 'selection', 'ava', 'automation'] },
  { capability_key: 'ava.leads.prepare_proposition', business_name: 'Prepare proposition', family: 'leads', handler_name: 'ava.leads.prepare_proposition', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'individual', initiation_channels: ['item', 'selection', 'ava', 'automation'] },
  { capability_key: 'ava.leads.assign_prospect', business_name: 'Assign prospect', family: 'leads', handler_name: 'ava.leads.assign_prospect', io_class: 'write', approval_level: 3, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'same_action', initiation_channels: ['item', 'selection', 'ava'] },
  { capability_key: 'ava.leads.convert_to_lead', business_name: 'Convert prospect to lead', family: 'leads', handler_name: 'ava.leads.convert_to_lead', io_class: 'write', approval_level: 3, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented', bulk_support: true, processing_mode: 'individual', initiation_channels: ['item', 'selection', 'ava'] },
  { capability_key: 'calculators.list', business_name: 'List calculators', family: 'calculators', handler_name: 'calculators.list', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'calculators.run', business_name: 'Run calculator', family: 'calculators', handler_name: 'calculators.run', io_class: 'read', approval_level: 1, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'calculators.save', business_name: 'Save calculation', family: 'calculators', handler_name: 'calculators.save', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
  { capability_key: 'calculators.share', business_name: 'Share calculation', family: 'calculators', handler_name: 'calculators.share', io_class: 'write', approval_level: 2, owned_by_copilot: 'ava', environments: ['sample', 'live'], enabled: true, implementation_status: 'implemented' },
]

/** Level-4 writes that must not run until the broker explicitly approves. */
export const STRICT_APPROVAL_HANDLERS = new Set([
  'task.create',
  'sales.followup.create',
  'growth.content.publish',
  'growth.ads.propose_campaign',
])

const byHandler = new Map(CAPABILITY_SEED.map((c) => [c.handler_name, c]))

export function capabilityForHandler(handlerName: string): CapabilityDef | undefined {
  return byHandler.get(handlerName)
}

export interface AuthorizeResult {
  ok: boolean
  code?: string
  message?: string
  capability?: CapabilityDef
  needsApproval?: boolean
}

/**
 * Local gate used by the Edge MCP client. Writes at approval_level >= 4 require
 * approved=true (passed when the broker confirms in Approvals).
 */
export function authorizeCapabilityLocal(
  handlerName: string,
  category: Category,
  copilot: string,
  approved = false,
): AuthorizeResult {
  if (copilot !== 'ava' && copilot !== 'russ' && copilot !== 'ar' && copilot !== 'shared') {
    return { ok: false, code: 'refused', message: 'Only Ava and Russ may invoke business capabilities.' }
  }
  const capability = capabilityForHandler(handlerName)
  if (!capability) {
    return { ok: false, code: 'not_registered', message: `Capability for ${handlerName} is not registered.` }
  }
  if (!capability.enabled || capability.implementation_status === 'disabled') {
    return { ok: false, code: 'disabled', message: `${capability.capability_key} is disabled.` }
  }
  if (!capability.environments.includes(category)) {
    return { ok: false, code: 'environment', message: `${capability.capability_key} is not enabled for ${category}.` }
  }
  if (capability.owned_by_copilot === 'ava' && copilot === 'russ') {
    return { ok: false, code: 'wrong_copilot', message: `${capability.capability_key} is owned by Ava.` }
  }
  if (capability.owned_by_copilot === 'russ' && copilot === 'ava') {
    return { ok: false, code: 'wrong_copilot', message: `${capability.capability_key} is owned by Russ.` }
  }
  if (
    STRICT_APPROVAL_HANDLERS.has(handlerName) &&
    capability.approval_level >= 4 &&
    capability.io_class === 'write' &&
    !approved
  ) {
    return {
      ok: false,
      code: 'needs_approval',
      message: `${capability.capability_key} requires approval before execution.`,
      capability,
      needsApproval: true,
    }
  }
  return { ok: true, capability }
}

export interface IntentionDef {
  intention_key: string
  title: string
  nl_phrases: string[]
  capability_keys: string[]
  owned_by_copilot: CopilotOwner
  requires_approval: boolean
}

export const INTENTION_SEED: IntentionDef[] = [
  {
    intention_key: 'customer_profile',
    title: 'Complete customer profile',
    nl_phrases: [
      'show me everything about this customer',
      'complete customer profile',
      'customer profile',
      'tell me about this customer',
      'full profile for this client',
    ],
    capability_keys: ['customers.search', 'customers.overview', 'customers.history', 'policies.list.personal'],
    owned_by_copilot: 'ava',
    requires_approval: false,
  },
  {
    intention_key: 'prepare_customer_meeting',
    title: 'Prepare customer meeting brief',
    nl_phrases: [
      'prepare me for my meeting with this customer',
      'prepare for meeting',
      'meeting brief',
      'customer meeting prep',
      'prepare meeting pack',
    ],
    capability_keys: ['customers.overview', 'customers.history', 'policies.list.personal'],
    owned_by_copilot: 'ava',
    requires_approval: false,
  },
  {
    intention_key: 'create_followup_tasks',
    title: 'Create approved follow-up tasks',
    nl_phrases: [
      'create a follow-up task',
      'create follow-up tasks',
      'schedule a callback',
      'add a follow-up for this customer',
      'create approved customer follow-up',
    ],
    capability_keys: ['tasks.create'],
    owned_by_copilot: 'ava',
    requires_approval: true,
  },
]

/** Match natural language to a registered intention (longest phrase wins). */
export function matchIntention(text: string): IntentionDef | null {
  const t = text.toLowerCase().replace(/\s+/g, ' ').trim()
  let best: IntentionDef | null = null
  let bestLen = 0
  for (const intent of INTENTION_SEED) {
    for (const phrase of intent.nl_phrases) {
      if (t.includes(phrase) && phrase.length > bestLen) {
        best = intent
        bestLen = phrase.length
      }
    }
  }
  return best
}
