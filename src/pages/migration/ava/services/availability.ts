import { CAPABILITY_SEED, type CapabilityDef } from '@/copilot/capabilities'
import type { CapabilityAvailability } from '../types'

export type Audience = 'customer' | 'broker' | 'manager' | 'admin'

/** Migration proof + mapped inventory. Source for Ava discovery and MCP Coverage. */
export const MIGRATION_INVENTORY: Array<{
  capability_key: string
  handler_name: string
  business_name: string
  family: string
  io_class: 'read' | 'write'
  owned_by_copilot: 'ava' | 'russ' | 'shared'
  audiences: Audience[]
  example_utterance: string
  source_screen: string
  mcp_status: 'observed' | 'missing' | 'demo-only'
  implementation_coverage: string
  provider_availability: CapabilityAvailability['provider_availability']
  gap_next_step?: string
}> = [
  {
    capability_key: 'ava.renewals.compare_motor',
    handler_name: 'ava.renewals.compare_motor',
    business_name: 'Compare motor renewal',
    family: 'renewals',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['customer', 'broker', 'manager', 'admin'],
    example_utterance: 'My premium went up. What changed on my Polo?',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.tasks.request_broker_option',
    handler_name: 'ava.tasks.request_broker_option',
    business_name: 'Request broker renewal option',
    family: 'tasks',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['customer', 'broker', 'manager', 'admin'],
    example_utterance: 'Ask my broker for an option with a R5,000 basic excess.',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
    gap_next_step: 'Wire idempotent create to live task.create with Level-4 approve when customer portal tasks land.',
  },
  {
    capability_key: 'ava.workspace.open_view',
    handler_name: 'ava.workspace.open_view',
    business_name: 'Open registered workspace view',
    family: 'workspace',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['customer', 'broker', 'manager', 'admin'],
    example_utterance: 'I want a lead oriented view',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
    gap_next_step: 'Flash /interpret maps utterance → open_view; chips skip Flash.',
  },
  {
    capability_key: 'ava.leads.followup_list',
    handler_name: 'ava.leads.followup_list',
    business_name: 'Lead follow-ups',
    family: 'leads',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Build my own view → Leads',
    source_screen: '/broker/leads',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
    gap_next_step: 'Reuse listLeads / LEAD_PIPELINE_STAGES from broker book.',
  },
  {
    capability_key: 'ava.renewals.needs_call',
    handler_name: 'ava.renewals.needs_call',
    business_name: 'Renewals needing a call',
    family: 'renewals',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Which renewals need a call today?',
    source_screen: '/broker/renewals',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
    gap_next_step: 'Point at pc_list_renewals + broker book filters for live.',
  },
  {
    capability_key: 'ava.quotes.alternatives_for_renewal',
    handler_name: 'ava.quotes.alternatives_for_renewal',
    business_name: 'Quote alternatives for renewal',
    family: 'quotations',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Get alternatives for this one with the old excess',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
    gap_next_step: 'Prefer qe.generate_quote when QE secrets are configured.',
  },
  {
    capability_key: 'ava.offers.prepare',
    handler_name: 'ava.offers.prepare',
    business_name: 'Prepare renewal offer',
    family: 'quotations',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Prepare Option A for Priya',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.offers.send_for_decision',
    handler_name: 'ava.offers.send_for_decision',
    business_name: 'Send offer for client decision',
    family: 'quotations',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Send Option A to Priya for her decision.',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'qe.generate_quote',
    handler_name: 'qe.generate_quote',
    business_name: 'Generate QE quote',
    family: 'quotations',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['customer', 'broker', 'manager', 'admin'],
    example_utterance: 'Get me insurer quotes for this motor risk',
    source_screen: '/migration/ava/quotes',
    mcp_status: 'observed',
    implementation_coverage: 'implemented',
    provider_availability: 'connected',
    gap_next_step: 'Falls back to labelled sample when QE secrets/auth unavailable.',
  },
  {
    capability_key: 'qe.get_quote_status',
    handler_name: 'qe.get_quote_status',
    business_name: 'QE connection status',
    family: 'quotations',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['customer', 'broker', 'manager', 'admin'],
    example_utterance: 'Is QE connected?',
    source_screen: '/migration/ava/quotes',
    mcp_status: 'observed',
    implementation_coverage: 'implemented',
    provider_availability: 'connected',
  },
  {
    capability_key: 'themes_list',
    handler_name: 'themes_list',
    business_name: 'List appearance themes',
    family: 'appearance',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'What themes do I have?',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'themes_create_batch',
    handler_name: 'themes_create_batch',
    business_name: 'Create themes batch',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Add ten themes',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'themes_patch',
    handler_name: 'themes_patch',
    business_name: 'Patch theme',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Make the third one warmer',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'themes_archive',
    handler_name: 'themes_archive',
    business_name: 'Archive theme',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Remove my test theme',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'appearance.apply_theme',
    handler_name: 'appearance.apply_theme',
    business_name: 'Apply theme to view',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Use African Sunset here',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'appearance.preview_view',
    handler_name: 'appearance.preview_view',
    business_name: 'Prepare renewal call view',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Prepare my motor renewal call. Use African Sunset…',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'appearance.patch_layout',
    handler_name: 'appearance.patch_layout',
    business_name: 'Patch renewal layout',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Make the offer wider',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'appearance.save_view',
    handler_name: 'appearance.save_view',
    business_name: 'Save renewal call view',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Save as my renewal call view',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.workspace.pin_case',
    handler_name: 'ava.workspace.pin_case',
    business_name: 'Pin Ava case',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Pin this case',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.workspace.save_template',
    handler_name: 'ava.workspace.save_template',
    business_name: 'Save Ava reusable view',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Save this as my renewal call view',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.workspace.set_default',
    handler_name: 'ava.workspace.set_default',
    business_name: 'Set Ava workspace default',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Save this as my default motor renewal view',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.workspace.pack_draft',
    handler_name: 'ava.workspace.pack_draft',
    business_name: 'Draft Ava starter pack',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['manager', 'admin'],
    example_utterance: 'Create a starter pack for a five-person South African brokerage',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.workspace.pack_publish',
    handler_name: 'ava.workspace.pack_publish',
    business_name: 'Publish Ava starter pack',
    family: 'appearance',
    io_class: 'write',
    owned_by_copilot: 'ava',
    audiences: ['manager', 'admin'],
    example_utterance: 'Publish the starter pack',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  {
    capability_key: 'ava.claims.followup_list',
    handler_name: 'ava.claims.followup_list',
    business_name: 'Claims follow-up list',
    family: 'claims',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Show claims follow-up',
    source_screen: '/migration/ava',
    mcp_status: 'demo-only',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
  },
  // Observed existing MCP / UI
  {
    capability_key: 'customers.overview',
    handler_name: 'records.overview',
    business_name: 'Customer overview',
    family: 'customers',
    io_class: 'read',
    owned_by_copilot: 'shared',
    audiences: ['customer', 'broker', 'manager', 'admin'],
    example_utterance: 'What do we know about this client?',
    source_screen: '/migration/ava',
    mcp_status: 'observed',
    implementation_coverage: 'demo',
    provider_availability: 'demo',
    gap_next_step:
      'Migration queries the demo broker book for Working on; promote to Edge records.overview / russ.business.overview with live ids.',
  },
  {
    capability_key: 'customers.search',
    handler_name: 'records.search',
    business_name: 'Find customers',
    family: 'customers',
    io_class: 'read',
    owned_by_copilot: 'shared',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Find Priya Naidoo',
    source_screen: '/broker/customers',
    mcp_status: 'observed',
    implementation_coverage: 'tested',
    provider_availability: 'connected',
  },
  {
    capability_key: 'tasks.create',
    handler_name: 'task.create',
    business_name: 'Create follow-up task',
    family: 'tasks',
    io_class: 'write',
    owned_by_copilot: 'shared',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Create a follow-up task for Priya',
    source_screen: '/broker/workspace',
    mcp_status: 'observed',
    implementation_coverage: 'implemented',
    provider_availability: 'connected',
  },
  {
    capability_key: 'renewals.list',
    handler_name: 'russ.renewals.list',
    business_name: 'List renewals',
    family: 'renewals',
    io_class: 'read',
    owned_by_copilot: 'russ',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Show renewals due in 90 days',
    source_screen: '/broker/renewals',
    mcp_status: 'observed',
    implementation_coverage: 'implemented',
    provider_availability: 'demo',
  },
  {
    capability_key: 'qe.compare_quotes',
    handler_name: 'qe.compare_quotes',
    business_name: 'Compare QE quotes',
    family: 'quotations',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['broker', 'manager', 'admin'],
    example_utterance: 'Compare quotes for this motor risk',
    source_screen: '/migration/ava/quotes',
    mcp_status: 'observed',
    implementation_coverage: 'implemented',
    provider_availability: 'connected',
  },
  {
    capability_key: 'ui.proof_of_cover',
    handler_name: 'ui.only',
    business_name: 'Proof of cover (UI)',
    family: 'documents',
    io_class: 'read',
    owned_by_copilot: 'ava',
    audiences: ['customer', 'broker'],
    example_utterance: 'Get proof of cover',
    source_screen: '/my',
    mcp_status: 'missing',
    implementation_coverage: 'awaiting',
    provider_availability: 'disconnected',
    gap_next_step: 'Expose documents API as MCP tool with customer scope.',
  },
]

const LAST_VERIFIED = '2026-12-08'

export function inventoryLastVerified() {
  return LAST_VERIFIED
}

function roleAudience(role: string): Audience {
  if (role === 'customer') return 'customer'
  if (role === 'admin') return 'admin'
  if (role === 'manager') return 'manager'
  return 'broker'
}

/** Merge registry seed with migration inventory; keep entitlement / implementation / provider distinct. */
export function resolveCapabilities(args: {
  role: string
  category: 'sample' | 'live'
  registry?: CapabilityDef[]
}): CapabilityAvailability[] {
  const audience = roleAudience(args.role)
  const registry = args.registry ?? CAPABILITY_SEED
  const byHandler = new Map(registry.map((c) => [c.handler_name, c]))
  const byKey = new Map(registry.map((c) => [c.capability_key, c]))

  return MIGRATION_INVENTORY.map((row) => {
    const reg = byKey.get(row.capability_key) ?? byHandler.get(row.handler_name)
    const envOk = !reg || reg.environments.includes(args.category)
    const entitled = row.audiences.includes(audience) && envOk
    return {
      capability_key: row.capability_key,
      business_name: row.business_name,
      family: row.family,
      handler_name: row.handler_name,
      io_class: row.io_class,
      owned_by_copilot: row.owned_by_copilot,
      entitled,
      enabled: reg?.enabled ?? row.mcp_status !== 'missing',
      implementation_coverage: row.implementation_coverage,
      provider_availability: row.provider_availability,
      example_utterance: row.example_utterance,
      source_screen: row.source_screen,
      audiences: row.audiences,
    }
  })
}

export function compactCapabilityIndex(caps: CapabilityAvailability[]): string {
  const available = caps.filter((c) => c.entitled && c.enabled && c.implementation_coverage !== 'awaiting')
  if (!available.length) return 'No authorised work operations are available in this mode yet.'
  const work = available.filter((c) => c.family !== 'appearance' || /renewal|theme|view/i.test(c.capability_key))
  const lines = work.slice(0, 8).map((c) => `• ${c.example_utterance ?? c.business_name}`)
  return [
    'Chat: ask general questions here — answers stay in this panel.',
    'Work: structured results open in the board beside chat (same Ava area).',
    '',
    'Work you can run now:',
    ...lines,
  ].join('\n')
}

export function coverageCounts(caps: CapabilityAvailability[]) {
  const implemented = caps.filter((c) => ['implemented', 'tested', 'production_ready', 'demo'].includes(c.implementation_coverage)).length
  const disconnected = caps.filter((c) => c.provider_availability === 'disconnected').length
  const demo = caps.filter((c) => c.provider_availability === 'demo' || c.implementation_coverage === 'demo').length
  const awaiting = caps.filter((c) => c.implementation_coverage === 'awaiting' || c.implementation_coverage === 'in_development').length
  return { total: caps.length, implemented, disconnected, demo, awaiting, lastVerified: LAST_VERIFIED }
}
