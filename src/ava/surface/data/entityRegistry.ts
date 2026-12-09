/** Machine-readable entity handover derived from docs/insurance/INSURANCE_DATA_MODEL.md + live tables. */

export type Cardinality = '1' | '0..1' | '1..*' | '0..*'

export interface EntityDef {
  key: string
  label: string
  table: string
  glossary: string
  primaryKey: string
  tenantScoped: boolean
  sampleVsLive: boolean
  businessRules: string[]
}

export interface RelationshipDef {
  id: string
  from: string
  to: string
  cardinality: string
  via?: string
  description: string
}

export interface EnumDef {
  key: string
  values: string[]
  meaning: string
}

export const ENTITY_REGISTRY: EntityDef[] = [
  {
    key: 'organisation',
    label: 'Brokerage / organisation',
    table: 'organisations',
    glossary: 'Multi-tenant root for a brokerage.',
    primaryKey: 'id',
    tenantScoped: false,
    sampleVsLive: false,
    businessRules: ['All operational data hangs under organisations.id as tenant_id'],
  },
  {
    key: 'person',
    label: 'Customer / person',
    table: 'persons',
    glossary: 'Natural person in the client book. Prefer person-first sales/customer area.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: ['Lead is a stage/opportunity, not a second customer entity'],
  },
  {
    key: 'business',
    label: 'Business profile',
    table: 'business_profiles',
    glossary: 'Commercial or franchise client organisation.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: [],
  },
  {
    key: 'broker',
    label: 'Broker / sales team member',
    table: 'sales_team_members',
    glossary: 'Staff member with book ownership and routing.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: false,
    businessRules: ['Never grant sign-in from relationship roles alone'],
  },
  {
    key: 'policy',
    label: 'Policy',
    table: 'policies',
    glossary: 'Short-term and other lines share policies; cover via policy_cover.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: [
      'No expiry_date/renewal_date column — use anniversary_month / service requests for renewals',
      'Do not invent a parallel policies table',
    ],
  },
  {
    key: 'policy_version',
    label: 'Policy version',
    table: 'policy_versions',
    glossary: 'Effective-dated terms snapshot (excess, premium).',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: ['Historical cover as-of loss date uses policy_versions'],
  },
  {
    key: 'insured_item',
    label: 'Insured item',
    table: 'insured_items',
    glossary: 'Personal insurable asset (vehicle, contents, building).',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: ['Prefer attaching existing items; do not invent duplicate assets from labels'],
  },
  {
    key: 'valuation',
    label: 'Item valuation',
    table: 'insured_item_valuations',
    glossary: 'Historical market/sum-insured valuations for an insured item.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: ['Live personal valuations may be sparse — demo fixtures required for Surface PoC'],
  },
  {
    key: 'claim',
    label: 'Claim',
    table: 'claims',
    glossary: 'Insurance claim against a policy.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: [],
  },
  {
    key: 'renewal',
    label: 'Renewal / service request',
    table: 'policy_service_requests',
    glossary: 'Renewal, endorsement, cancellation and related policy service work.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: ['Renewal journeys may also use demo fixtures in Migration Ava'],
  },
  {
    key: 'lead',
    label: 'Lead / opportunity',
    table: 'leads',
    glossary: 'Sales pipeline stage linked toward person/business — not a second customer.',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: [],
  },
  {
    key: 'document',
    label: 'Customer document',
    table: 'customer_documents',
    glossary: 'Shared insurance documents (quotes, policies, evidence).',
    primaryKey: 'id',
    tenantScoped: true,
    sampleVsLive: true,
    businessRules: ['Prefer customer_documents over per-module document tables'],
  },
]

export const RELATIONSHIP_REGISTRY: RelationshipDef[] = [
  { id: 'org-persons', from: 'organisation', to: 'person', cardinality: '1 → 0..*', description: 'Brokerage owns many persons' },
  { id: 'person-items', from: 'person', to: 'insured_item', cardinality: '1 → 0..*', description: 'Person owns insured items' },
  { id: 'person-policies', from: 'person', to: 'policy', cardinality: '1 → 0..*', via: 'policy_cover', description: 'Person linked to policies via cover' },
  { id: 'policy-versions', from: 'policy', to: 'policy_version', cardinality: '1 → 1..*', description: 'Effective dating' },
  { id: 'version-items', from: 'policy_version', to: 'insured_item', cardinality: '1 → 0..*', via: 'policy_version_items', description: 'Items on a version' },
  { id: 'item-valuations', from: 'insured_item', to: 'valuation', cardinality: '1 → 0..*', description: 'Valuation history' },
  { id: 'policy-claims', from: 'policy', to: 'claim', cardinality: '1 → 0..*', description: 'Claims against policy' },
  { id: 'policy-renewals', from: 'policy', to: 'renewal', cardinality: '1 → 0..*', description: 'Service requests including renewals' },
  { id: 'broker-leads', from: 'broker', to: 'lead', cardinality: '1 → 0..*', description: 'Book ownership' },
]

export const ENUM_REGISTRY: EnumDef[] = [
  { key: 'data_category', values: ['sample', 'live'], meaning: 'Demo vs production book isolation' },
  { key: 'policy.status', values: ['draft', 'quoted', 'active', 'lapsed', 'cancelled'], meaning: 'Policy lifecycle (illustrative — reconcile with live check constraints)' },
  { key: 'claim.status', values: ['reported', 'open', 'pending_evidence', 'assessed', 'settled', 'closed'], meaning: 'Claim lifecycle (illustrative)' },
  { key: 'approval_level', values: ['1', '2', '3', '4', '5'], meaning: '1 read · 2 analyse · 3 prepare · 4 execute · 5 restricted' },
]

export const BUSINESS_GLOSSARY: Record<string, string> = {
  customer: 'Person or business receiving brokerage services.',
  insured_value: 'Sum insured on an item; may differ from estimated market value.',
  basic_excess: 'First amount payable by the insured on a claim.',
  renewal: 'Anniversary / continuation process for an existing policy.',
  endorsement: 'Mid-term change to policy terms or insured items.',
  pursuit: 'Long-running broker work with persistent context across sessions.',
  surface: 'Adaptive presentation layer — how results are shown, not what can be done.',
  capability: 'Registered MCP-backed business action with IO schemas and approval level.',
}
