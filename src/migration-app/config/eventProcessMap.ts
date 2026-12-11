export const EVENT_PROCESS_MAP = [
  { event: 'New vehicle purchased', process: 'Capture asset and prepare quotes', capabilityKey: 'qe.generate_quote' },
  { event: 'Vehicle sold', process: 'Prepare removal endorsement', capabilityKey: null },
  { event: 'Asset valuation changes', process: 'Review adequacy of cover', capabilityKey: 'surface.valuations.overinsured' },
  { event: 'Premium increases', process: 'Compare alternatives', capabilityKey: 'qe.compare_quotes' },
  { event: 'Policy nearing renewal', process: 'Initiate renewal review', capabilityKey: 'ava.renewals.needs_call' },
  { event: 'Claim submitted', process: 'Coordinate documentation and providers', capabilityKey: 'claims.create' },
  { event: 'New fleet vehicle added', process: 'Review cover and tracking', capabilityKey: null },
  { event: 'Tracking device disconnected', process: 'Flag for investigation', capabilityKey: null },
  { event: 'New policy document received', process: 'Extract and reconcile', capabilityKey: null },
] as const
