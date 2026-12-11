import type { ActionKey } from './actionMatrix'

export type EntityField = {
  key: string
  label: string
  kind?: 'text' | 'money' | 'percent' | 'status' | 'date' | 'number'
}

export type EntityConfig = {
  entityType: string
  label: string
  labelPlural: string
  primaryField: string
  subtitleField?: string
  valueField?: string
  fields: EntityField[]
  related: Array<{ entityType: string; label: string; cardinality: 'one' | 'many' }>
  defaultActions: ActionKey[]
  processCapabilityKeys: string[]
  listColumns: Array<{ key: string; label: string }>
}

export const ENTITY_CONFIGS: Record<string, EntityConfig> = {
  lead_prospect: {
    entityType: 'lead_prospect',
    label: 'Prospect',
    labelPlural: 'Prospects',
    primaryField: 'label',
    subtitleField: 'subtitle',
    valueField: 'fit_score',
    fields: [
      { key: 'label', label: 'Business' },
      { key: 'subtitle', label: 'Location / sector' },
      { key: 'fit_score', label: 'Fit score', kind: 'percent' },
      { key: 'intelligence_stage', label: 'Stage', kind: 'status' },
    ],
    related: [
      { entityType: 'lead', label: 'CRM lead', cardinality: 'one' },
      { entityType: 'document', label: 'Evidence', cardinality: 'many' },
    ],
    defaultActions: ['assign', 'run_process', 'ask_ava', 'export', 'view_history'],
    processCapabilityKeys: [
      'ava.leads.enrich_profile',
      'ava.leads.score_prospect',
      'ava.leads.assign_prospect',
      'ava.leads.convert_to_lead',
    ],
    listColumns: [
      { key: 'label', label: 'Business' },
      { key: 'subtitle', label: 'Detail' },
      { key: 'fit_score', label: 'Fit' },
    ],
  },
  person: {
    entityType: 'person',
    label: 'Customer',
    labelPlural: 'Customers',
    primaryField: 'label',
    subtitleField: 'subtitle',
    fields: [
      { key: 'label', label: 'Name' },
      { key: 'subtitle', label: 'Contact' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    related: [
      { entityType: 'policy', label: 'Policies', cardinality: 'many' },
      { entityType: 'insured_item', label: 'Assets', cardinality: 'many' },
      { entityType: 'claim', label: 'Claims', cardinality: 'many' },
    ],
    defaultActions: ['edit', 'share', 'ask_ava', 'run_process', 'view_history', 'add_related'],
    processCapabilityKeys: ['customers.overview', 'customers.history'],
    listColumns: [
      { key: 'label', label: 'Name' },
      { key: 'subtitle', label: 'Detail' },
      { key: 'status', label: 'Status' },
    ],
  },
  insured_item: {
    entityType: 'insured_item',
    label: 'Asset',
    labelPlural: 'Assets',
    primaryField: 'label',
    subtitleField: 'subtitle',
    valueField: 'insured_value',
    fields: [
      { key: 'label', label: 'Asset' },
      { key: 'subtitle', label: 'Type / year' },
      { key: 'insured_value', label: 'Insured value', kind: 'money' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    related: [
      { entityType: 'policy', label: 'Policy', cardinality: 'one' },
      { entityType: 'document', label: 'Documents', cardinality: 'many' },
      { entityType: 'person', label: 'Owner', cardinality: 'one' },
    ],
    defaultActions: ['edit', 'run_process', 'ask_ava', 'attach_documents', 'view_history', 'share'],
    processCapabilityKeys: ['surface.valuations.overinsured', 'qe.generate_quote'],
    listColumns: [
      { key: 'label', label: 'Asset' },
      { key: 'subtitle', label: 'Detail' },
      { key: 'insured_value', label: 'Value' },
    ],
  },
  policy: {
    entityType: 'policy',
    label: 'Policy',
    labelPlural: 'Policies',
    primaryField: 'label',
    subtitleField: 'subtitle',
    valueField: 'premium',
    fields: [
      { key: 'label', label: 'Policy' },
      { key: 'subtitle', label: 'Cover' },
      { key: 'premium', label: 'Premium', kind: 'money' },
      { key: 'status', label: 'Status', kind: 'status' },
      { key: 'renewal_date', label: 'Renewal', kind: 'date' },
    ],
    related: [
      { entityType: 'insured_item', label: 'Insured items', cardinality: 'many' },
      { entityType: 'person', label: 'Customer', cardinality: 'one' },
      { entityType: 'claim', label: 'Claims', cardinality: 'many' },
      { entityType: 'document', label: 'Documents', cardinality: 'many' },
    ],
    defaultActions: ['edit', 'run_process', 'ask_ava', 'share', 'export', 'view_history'],
    processCapabilityKeys: ['policies.list.personal', 'ava.renewals.compare_motor', 'qe.compare_quotes'],
    listColumns: [
      { key: 'label', label: 'Policy' },
      { key: 'subtitle', label: 'Cover' },
      { key: 'premium', label: 'Premium' },
    ],
  },
  lead: {
    entityType: 'lead',
    label: 'Lead',
    labelPlural: 'Leads',
    primaryField: 'label',
    subtitleField: 'subtitle',
    fields: [
      { key: 'label', label: 'Lead' },
      { key: 'subtitle', label: 'Stage' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    related: [
      { entityType: 'person', label: 'Person', cardinality: 'one' },
      { entityType: 'lead_prospect', label: 'Prospect', cardinality: 'one' },
    ],
    defaultActions: ['assign', 'change_status', 'ask_ava', 'run_process', 'schedule_followup'],
    processCapabilityKeys: ['ava.leads.followup_list', 'sales.book.grid'],
    listColumns: [
      { key: 'label', label: 'Lead' },
      { key: 'subtitle', label: 'Stage' },
      { key: 'status', label: 'Status' },
    ],
  },
  concierge_request: {
    entityType: 'concierge_request',
    label: 'Service request',
    labelPlural: 'Service requests',
    primaryField: 'label',
    subtitleField: 'subtitle',
    fields: [
      { key: 'label', label: 'Request' },
      { key: 'subtitle', label: 'Provider / status' },
      { key: 'status', label: 'Status', kind: 'status' },
    ],
    related: [
      { entityType: 'insured_item', label: 'Asset', cardinality: 'one' },
      { entityType: 'claim', label: 'Claim', cardinality: 'one' },
      { entityType: 'person', label: 'Customer', cardinality: 'one' },
    ],
    defaultActions: ['change_status', 'assign', 'ask_ava', 'run_process', 'view_history'],
    processCapabilityKeys: [],
    listColumns: [
      { key: 'label', label: 'Request' },
      { key: 'subtitle', label: 'Detail' },
      { key: 'status', label: 'Status' },
    ],
  },
}

export function getEntityConfig(entityType: string): EntityConfig {
  return (
    ENTITY_CONFIGS[entityType] ?? {
      entityType,
      label: entityType,
      labelPlural: entityType,
      primaryField: 'label',
      fields: [{ key: 'label', label: 'Name' }],
      related: [],
      defaultActions: ['ask_ava', 'view_history'],
      processCapabilityKeys: [],
      listColumns: [{ key: 'label', label: 'Name' }],
    }
  )
}
