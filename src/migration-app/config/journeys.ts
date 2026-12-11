/** Six validation journeys — composition stubs for Phase 8. */

export type JourneyStep = {
  key: string
  label: string
  capabilityKeys: string[]
}

export type JourneyDef = {
  key: string
  title: string
  description: string
  steps: JourneyStep[]
  chips: string[]
  coverage: 'implemented' | 'partial' | 'demo' | 'planned'
}

export const JOURNEY_REGISTRY: JourneyDef[] = [
  {
    key: 'concierge_onboarding',
    title: 'Customer concierge onboarding',
    description: 'Join Concierge → profile → adviser → portfolio.',
    coverage: 'partial',
    chips: ['Open Concierge', 'Build profile'],
    steps: [
      { key: 'join', label: 'Join Concierge', capabilityKeys: [] },
      { key: 'profile', label: 'Build profile & assets', capabilityKeys: ['customers.overview'] },
      { key: 'adviser', label: 'Concierge setup', capabilityKeys: [] },
    ],
  },
  {
    key: 'portfolio_review',
    title: 'Multi-asset portfolio review',
    description: 'Observations → collections → bulk processes.',
    coverage: 'demo',
    chips: ['Portfolio observations', 'Valuation reviews'],
    steps: [
      { key: 'observe', label: 'Portfolio intelligence', capabilityKeys: ['customers.overview'] },
      { key: 'collect', label: 'Open exception collections', capabilityKeys: [] },
      { key: 'act', label: 'Run review processes', capabilityKeys: ['surface.valuations.overinsured'] },
    ],
  },
  {
    key: 'fleet_quote',
    title: 'Bulk fleet import and quotation',
    description: 'Import vehicles → grouped vs parallel quote per QE rules.',
    coverage: 'partial',
    chips: ['Fleet workspace', 'QE compare'],
    steps: [
      { key: 'import', label: 'Import fleet register', capabilityKeys: [] },
      { key: 'quote', label: 'Generate quotes', capabilityKeys: ['qe.generate_quote', 'qe.compare_quotes'] },
    ],
  },
  {
    key: 'call_me_back',
    title: 'Call me back — targeted quote',
    description: 'Demo: insurer → vehicles → callback with packaged vehicle info.',
    coverage: 'implemented',
    chips: ['Run demo', 'My Vehicles'],
    steps: [
      { key: 'insurer', label: 'Choose insurer', capabilityKeys: ['demo.call_me_back.request'] },
      { key: 'vehicles', label: 'Select vehicles (collection)', capabilityKeys: [] },
      { key: 'confirm', label: 'Request call back', capabilityKeys: ['demo.call_me_back.request'] },
    ],
  },
  {
    key: 'lead_discovery',
    title: 'Ava-driven lead discovery and allocation',
    description: 'Discover → collection → qualify → assign.',
    coverage: 'implemented',
    chips: ['Get 10 Cape Town fleet leads', 'Qualify selected'],
    steps: [
      { key: 'discover', label: 'Discover businesses', capabilityKeys: ['ava.leads.discover_businesses', 'ava.leads.list_prospects'] },
      { key: 'qualify', label: 'Enrich & score', capabilityKeys: ['ava.leads.enrich_profile', 'ava.leads.score_prospect'] },
      { key: 'allocate', label: 'Assign brokers', capabilityKeys: ['ava.leads.assign_prospect'] },
    ],
  },
  {
    key: 'renewal_compare',
    title: 'Policy renewal and comparison',
    description: 'Needs-call list → compare → prepare offer.',
    coverage: 'demo',
    chips: ['Renewals attention', 'Compare motor'],
    steps: [
      { key: 'list', label: 'Renewals needing attention', capabilityKeys: ['ava.renewals.needs_call'] },
      { key: 'compare', label: 'Compare', capabilityKeys: ['ava.renewals.compare_motor', 'qe.compare_quotes'] },
      { key: 'offer', label: 'Prepare / send offer', capabilityKeys: ['ava.offers.prepare', 'ava.offers.send_for_decision'] },
    ],
  },
  {
    key: 'claim_concierge',
    title: 'Claim and concierge service coordination',
    description: 'Service request process with optional claim link.',
    coverage: 'partial',
    chips: ['Service requests', 'Providers'],
    steps: [
      { key: 'request', label: 'Open service request', capabilityKeys: [] },
      { key: 'assign', label: 'Assign provider', capabilityKeys: [] },
      { key: 'complete', label: 'Complete & reconcile', capabilityKeys: ['claims.create'] },
    ],
  },
]
