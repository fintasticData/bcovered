/** Connected demo-book datasets available for Discovery (not PAS writes). */

export type CatalogueDataset = {
  id: string
  name: string
  entity: 'customers' | 'policies' | 'claims' | 'quotes' | 'insured_items'
  source: 'demo_book'
  description: string
  rowHint: number
  keyFields: string[]
  joinCandidates: Array<{ to: string; on: string; confidence: 'high' | 'medium' | 'low' }>
  audiences: Array<'broker' | 'ceo' | 'sales' | 'customer'>
}

export const DATASET_CATALOGUE: CatalogueDataset[] = [
  {
    id: 'cat-customers',
    name: 'Customers',
    entity: 'customers',
    source: 'demo_book',
    description: 'Broker book contacts and attention flags',
    rowHint: 12,
    keyFields: ['id', 'name', 'segment'],
    joinCandidates: [
      { to: 'policies', on: 'customerId', confidence: 'high' },
      { to: 'quotes', on: 'customerId', confidence: 'high' },
    ],
    audiences: ['broker', 'ceo', 'sales'],
  },
  {
    id: 'cat-policies',
    name: 'Policies',
    entity: 'policies',
    source: 'demo_book',
    description: 'In-force and renewal policies',
    rowHint: 18,
    keyFields: ['id', 'customerId', 'product', 'status'],
    joinCandidates: [
      { to: 'customers', on: 'customerId', confidence: 'high' },
      { to: 'insured_items', on: 'policyId', confidence: 'high' },
    ],
    audiences: ['broker', 'ceo'],
  },
  {
    id: 'cat-insured-items',
    name: 'Insured items',
    entity: 'insured_items',
    source: 'demo_book',
    description: 'Covered assets with declared values',
    rowHint: 24,
    keyFields: ['id', 'policyId', 'label', 'sumInsured'],
    joinCandidates: [
      { to: 'policies', on: 'policyId', confidence: 'high' },
      { to: 'uploaded_valuation', on: 'itemRef / registration', confidence: 'medium' },
    ],
    audiences: ['broker', 'ceo'],
  },
  {
    id: 'cat-quotes',
    name: 'Quotes',
    entity: 'quotes',
    source: 'demo_book',
    description: 'Open and compared quotes',
    rowHint: 10,
    keyFields: ['id', 'customerId', 'premium', 'status'],
    joinCandidates: [{ to: 'customers', on: 'customerId', confidence: 'high' }],
    audiences: ['broker', 'sales', 'ceo'],
  },
  {
    id: 'cat-claims',
    name: 'Claims',
    entity: 'claims',
    source: 'demo_book',
    description: 'Open claim matters (demo)',
    rowHint: 6,
    keyFields: ['id', 'customerId', 'status', 'amount'],
    joinCandidates: [{ to: 'customers', on: 'customerId', confidence: 'high' }],
    audiences: ['broker', 'ceo'],
  },
]

export function catalogueForAudience(role: string): CatalogueDataset[] {
  const key = role === 'admin' || role === 'manager' ? 'ceo' : role === 'sales' ? 'sales' : 'broker'
  return DATASET_CATALOGUE.filter((d) => d.audiences.includes(key as CatalogueDataset['audiences'][number]))
}
