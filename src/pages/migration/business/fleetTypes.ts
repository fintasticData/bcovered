export type DataMode = 'sample' | 'live'
export type ProviderMode = 'sample' | 'manual' | 'qe_test' | 'qe_live' | 'broker_refer' | 'unavailable'

export type CoverStatus = 'confirmed_on_cover' | 'uninsured_verified' | 'cover_unverified' | 'missing_evidence'
export type QuoteReadiness = 'quote_ready' | 'held' | 'not_applicable'
export type TrackerStatus =
  | 'not_required'
  | 'unknown'
  | 'requested'
  | 'booked'
  | 'installed'
  | 'evidence_verified'
  | 'exception'

export type FleetVehicle = {
  id: string
  businessId: string
  name: string
  registration: string
  vin?: string
  makeModel: string
  year: number
  depot: string
  use: string
  meadCode?: string
  insuredValueZar?: number
  valuationBasis?: 'retail' | 'market' | 'agreed' | 'unknown'
  coverStatus: CoverStatus
  quoteReadiness: QuoteReadiness
  trackerStatus: TrackerStatus
  trackerProviderRef?: string
  latestOdometerKm?: number
  latestOdometerAt?: string
  renewalDate?: string
  nextAction: string
  holdReason?: string
}

export type MileageReading = {
  id: string
  businessId: string
  vehicleId: string
  originalValue: number
  originalUnit: 'km' | 'mi'
  canonicalKm: number
  observedAt: string
  sourceType: 'manual' | 'import' | 'connected'
  sourceRef?: string
  validationState: 'accepted' | 'held' | 'superseded' | 'rejected'
  receivedAt: string
}

export type TrackerFitment = {
  id: string
  businessId: string
  vehicleId: string
  status: TrackerStatus
  providerRef?: string
  deviceId?: string
  fitmentDate?: string
  evidenceDocId?: string
  feedLastUpdate?: string
  feedConnected: boolean
  notes?: string
}

export type ImportRowOutcome = 'create' | 'update' | 'unchanged' | 'held' | 'skipped'

export type ImportMappingSuggestion = {
  sourceSheet: string
  sourceColumn: string
  sample: string
  targetEntity: string
  targetField: string
  transformation?: string
  confidence: 'high' | 'medium' | 'low'
  reason: string
  question?: string
}

export type ImportPreviewRow = {
  rowIndex: number
  sourceKey: string
  outcome: ImportRowOutcome
  vehicleName: string
  registration: string
  notes?: string
  proposed?: Partial<FleetVehicle>
}

export type ImportJob = {
  id: string
  businessId: string
  fileName: string
  status: 'profiled' | 'reviewed' | 'dry_run' | 'applied' | 'cancelled'
  dataMode: DataMode
  mappings: ImportMappingSuggestion[]
  rows: ImportPreviewRow[]
  createdAt: string
}

export type QuotePrepPreview = {
  businessId: string
  selectedIds: string[]
  quoteReadyIds: string[]
  heldIds: string[]
  providerMode: ProviderMode
  route: 'qe_business_motor' | 'broker_refer'
  notes: string[]
}

export type FleetBusiness = {
  id: string
  registeredName: string
  tradingName: string
  registrationNumber?: string
  industry: string
  depots: string[]
  dataMode: DataMode
}
