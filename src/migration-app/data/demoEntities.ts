import type { ItemModel } from '../components/UniversalItemView'

/** Sample item payloads for Universal Item View when live RPCs are not wired yet. */
export const DEMO_ITEMS: Record<string, ItemModel[]> = {
  insured_item: [
    {
      id: 'demo-hilux',
      entityType: 'insured_item',
      label: 'Toyota Hilux 2.8',
      subtitle: '2024 · Personal vehicle',
      status: 'Insured',
      heroValue: 'R580,000',
      heroCaption: 'Insured value',
      fields: [
        { label: 'Tracking', value: 'Cartrack' },
        { label: 'Renewal', value: '15 January 2027' },
        { label: 'Documents', value: '4' },
      ],
      related: [
        { entityType: 'policy', id: 'demo-policy-motor', label: 'Comprehensive cover', caption: 'R1,850 / month' },
        { entityType: 'person', id: 'demo-person-1', label: 'Customer' },
      ],
      processes: [
        { capabilityKey: 'qe.compare_quotes', label: 'Compare cover' },
        { capabilityKey: 'qe.generate_quote', label: 'Get quotes' },
        { capabilityKey: 'claims.create', label: 'Start claim' },
      ],
      avaPrompt: 'Can I reduce my monthly premium without compromising cover on this Hilux?',
    },
  ],
  policy: [
    {
      id: 'demo-policy-motor',
      entityType: 'policy',
      label: 'Comprehensive motor',
      subtitle: 'Personal lines',
      status: 'Active',
      heroValue: 'R1,850',
      heroCaption: 'Monthly premium',
      fields: [
        { label: 'Renewal', value: '15 January 2027' },
        { label: 'Excess', value: 'R5,000' },
      ],
      related: [
        { entityType: 'insured_item', id: 'demo-hilux', label: 'Toyota Hilux 2.8' },
        { entityType: 'person', id: 'demo-person-1', label: 'Policyholder' },
      ],
      processes: [
        { capabilityKey: 'ava.renewals.compare_motor', label: 'Compare renewal' },
        { capabilityKey: 'qe.compare_quotes', label: 'Compare quotes' },
      ],
    },
  ],
  person: [
    {
      id: 'demo-person-1',
      entityType: 'person',
      label: 'Sample customer',
      subtitle: 'Concierge · Personal',
      status: 'Active',
      heroValue: 'R18.5m',
      heroCaption: 'Total cover (illustrative)',
      fields: [
        { label: 'Policies', value: '6' },
        { label: 'Assets', value: '9' },
      ],
      related: [
        { entityType: 'insured_item', id: 'demo-hilux', label: 'Toyota Hilux 2.8' },
        { entityType: 'policy', id: 'demo-policy-motor', label: 'Comprehensive motor' },
      ],
      processes: [{ capabilityKey: 'customers.overview', label: 'Customer overview' }],
    },
  ],
  lead_prospect: [],
  lead: [],
  concierge_request: [
    {
      id: 'demo-sr-1',
      entityType: 'concierge_request',
      label: 'Water damage — Main residence',
      subtitle: 'Assigned plumber · Awaiting assessment',
      status: 'In progress',
      fields: [
        { label: 'Step', value: 'Assessment and quotation' },
        { label: 'Provider', value: 'Assigned plumber' },
      ],
      related: [
        { entityType: 'insured_item', id: 'demo-hilux', label: 'Linked asset (optional)' },
        { entityType: 'person', id: 'demo-person-1', label: 'Customer' },
      ],
      processes: [],
    },
  ],
}
