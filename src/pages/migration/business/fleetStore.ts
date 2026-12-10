/**
 * Sample-mode Business & Fleet register.
 * Isolation: every query/mutation is scoped by businessId.
 * dataMode is always labelled sample unless a future live adapter is entitled.
 */
import type {
  FleetBusiness,
  FleetVehicle,
  ImportJob,
  ImportMappingSuggestion,
  ImportPreviewRow,
  MileageReading,
  QuotePrepPreview,
  TrackerFitment,
} from './fleetTypes'

const MI_TO_KM = 1.609344

export const DEMO_BUSINESS_A = 'biz-ubuntu-foods'
export const DEMO_BUSINESS_B = 'biz-spice-cafe'

const businesses: FleetBusiness[] = [
  {
    id: DEMO_BUSINESS_A,
    registeredName: 'Ubuntu Foods (Pty) Ltd',
    tradingName: 'Ubuntu Foods',
    registrationNumber: '2018/441022/07',
    industry: 'Food manufacturing & distribution',
    depots: ['East Rand', 'Cape Town'],
    dataMode: 'sample',
  },
  {
    id: DEMO_BUSINESS_B,
    registeredName: 'Spice Café CC',
    tradingName: 'Spice Café',
    registrationNumber: '2009/123456/23',
    industry: 'Hospitality',
    depots: ['Sandton'],
    dataMode: 'sample',
  },
]

function seedVehicles(): FleetVehicle[] {
  const rows: Array<Omit<FleetVehicle, 'businessId'> & { businessId?: string }> = [
    {
      id: 'v-er-01',
      name: 'East Rand Van 01',
      registration: 'HL 12 GP',
      vin: 'AHTBB48E507012001',
      makeModel: 'Toyota Quantum',
      year: 2021,
      depot: 'East Rand',
      use: 'Goods delivery',
      meadCode: '45012010',
      insuredValueZar: 420000,
      valuationBasis: 'retail',
      coverStatus: 'confirmed_on_cover',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'evidence_verified',
      trackerProviderRef: 'CT-001',
      latestOdometerKm: 78420,
      latestOdometerAt: '2026-12-01T08:00:00+02:00',
      renewalDate: '2027-03-01',
      nextAction: 'Include in Business Motor batch',
    },
    {
      id: 'v-er-02',
      name: 'East Rand Van 02',
      registration: 'HL 13 GP',
      makeModel: 'Toyota Quantum',
      year: 2020,
      depot: 'East Rand',
      use: 'Goods delivery',
      meadCode: '45012010',
      insuredValueZar: 390000,
      valuationBasis: 'retail',
      coverStatus: 'confirmed_on_cover',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'installed',
      trackerProviderRef: 'CT-002',
      latestOdometerKm: 91200,
      latestOdometerAt: '2026-11-28T09:00:00+02:00',
      renewalDate: '2027-03-01',
      nextAction: 'Verify feed freshness',
    },
    {
      id: 'v-er-03',
      name: 'East Rand Van 03',
      registration: 'HL 14 GP',
      makeModel: 'Nissan NP200',
      year: 2019,
      depot: 'East Rand',
      use: 'Service',
      meadCode: '44008020',
      coverStatus: 'cover_unverified',
      quoteReadiness: 'held',
      trackerStatus: 'unknown',
      latestOdometerKm: 120400,
      latestOdometerAt: '2026-10-12T10:00:00+02:00',
      nextAction: 'Clarify tracker evidence',
      holdReason: 'Tracker status unknown — cannot assert fitment on QE',
    },
    {
      id: 'v-er-04',
      name: 'East Rand Van 04',
      registration: 'HL 15 GP',
      vin: 'AHTBB48E507012004',
      makeModel: 'Toyota Hilux',
      year: 2022,
      depot: 'East Rand',
      use: 'Goods delivery',
      meadCode: '45021040',
      insuredValueZar: 385000,
      valuationBasis: 'retail',
      coverStatus: 'uninsured_verified',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'requested',
      latestOdometerKm: 45210,
      latestOdometerAt: '2026-12-05T07:30:00+02:00',
      nextAction: 'Prepare quote + tracker fitment',
    },
    {
      id: 'v-er-05',
      name: 'East Rand Van 05',
      registration: 'HL 16 GP',
      makeModel: 'Isuzu D-Max',
      year: 2018,
      depot: 'East Rand',
      use: 'Goods delivery',
      coverStatus: 'cover_unverified',
      quoteReadiness: 'held',
      trackerStatus: 'not_required',
      nextAction: 'Capture M&M code',
      holdReason: 'Missing M&M (meadCode)',
    },
    {
      id: 'v-er-06',
      name: 'East Rand Bakkie 06',
      registration: 'HL 17 GP',
      makeModel: 'Ford Ranger',
      year: 2021,
      depot: 'East Rand',
      use: 'Pool',
      meadCode: '46011030',
      coverStatus: 'confirmed_on_cover',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'evidence_verified',
      trackerProviderRef: 'CT-006',
      latestOdometerKm: 66500,
      latestOdometerAt: '2026-12-02T11:00:00+02:00',
      renewalDate: '2027-01-15',
      nextAction: 'Ready for batch',
    },
    {
      id: 'v-ct-01',
      name: 'Cape Town Van 01',
      registration: 'CA 441 GP',
      makeModel: 'Toyota Quantum',
      year: 2020,
      depot: 'Cape Town',
      use: 'Goods delivery',
      meadCode: '45012010',
      coverStatus: 'confirmed_on_cover',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'booked',
      latestOdometerKm: 88000,
      latestOdometerAt: '2026-11-20T08:00:00+02:00',
      renewalDate: '2027-06-01',
      nextAction: 'Await install confirmation',
    },
    {
      id: 'v-ct-02',
      name: 'Cape Town Van 02',
      registration: 'CA 442 GP',
      makeModel: 'Hyundai H100',
      year: 2017,
      depot: 'Cape Town',
      use: 'Goods delivery',
      meadCode: '43005010',
      coverStatus: 'uninsured_verified',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'unknown',
      latestOdometerKm: 155000,
      latestOdometerAt: '2026-09-01T08:00:00+02:00',
      nextAction: 'Confirm KM meaning then quote',
    },
    {
      id: 'v-ct-03',
      name: 'Cape Town Van 03',
      registration: 'CA 443 GP',
      makeModel: 'Toyota Quantum',
      year: 2023,
      depot: 'Cape Town',
      use: 'Goods delivery',
      meadCode: '45012010',
      coverStatus: 'cover_unverified',
      quoteReadiness: 'held',
      trackerStatus: 'exception',
      nextAction: 'Resolve tracker exception',
      holdReason: 'Device moved — assignment dates conflict',
    },
    // Known unchanged seed (matches import dry-run)
    {
      id: 'v-known-01',
      name: 'Service Bakkie Known',
      registration: 'KNOWN 01 GP',
      makeModel: 'Toyota Hilux',
      year: 2019,
      depot: 'East Rand',
      use: 'Service',
      meadCode: '45021040',
      coverStatus: 'confirmed_on_cover',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'evidence_verified',
      latestOdometerKm: 101200,
      latestOdometerAt: '2026-12-04T09:00:00+02:00',
      renewalDate: '2027-02-01',
      nextAction: 'No change expected on re-import',
    },
    // Deliberate update candidate
    {
      id: 'v-upd-01',
      name: 'Depot Shuttle',
      registration: 'UPD 01 GP',
      makeModel: 'VW Caddy',
      year: 2016,
      depot: 'Cape Town',
      use: 'Staff shuttle',
      meadCode: '42003010',
      coverStatus: 'confirmed_on_cover',
      quoteReadiness: 'quote_ready',
      trackerStatus: 'installed',
      latestOdometerKm: 140000,
      latestOdometerAt: '2026-08-01T08:00:00+02:00',
      renewalDate: '2027-04-01',
      nextAction: 'Accept odometer update from import',
    },
    // Conflicting identity held
    {
      id: 'v-conflict',
      name: 'Conflict Candidate',
      registration: 'CONF 01 GP',
      vin: 'VINCONFLICT000001',
      makeModel: 'Isuzu NPR',
      year: 2015,
      depot: 'East Rand',
      use: 'Goods delivery',
      coverStatus: 'cover_unverified',
      quoteReadiness: 'held',
      trackerStatus: 'unknown',
      nextAction: 'Resolve conflicting VIN/registration',
      holdReason: 'Conflicting vehicle identity — requires review',
    },
  ]

  return rows.map((r) => ({ ...r, businessId: DEMO_BUSINESS_A }))
}

function seedSpiceFleet(): FleetVehicle[] {
  return [
    {
      id: 'v-spice-01',
      businessId: DEMO_BUSINESS_B,
      name: 'Spice Delivery Scooter',
      registration: 'SC 01 GP',
      makeModel: 'Honda Activa',
      year: 2022,
      depot: 'Sandton',
      use: 'Delivery',
      coverStatus: 'uninsured_verified',
      quoteReadiness: 'held',
      trackerStatus: 'not_required',
      nextAction: 'Broker refer — scooter class',
      holdReason: 'Outside Business Motor thin adapter in sample mode',
    },
  ]
}

let vehicles: FleetVehicle[] = [...seedVehicles(), ...seedSpiceFleet()]

function seedReadings(): MileageReading[] {
  return [
    {
      id: 'mr-1',
      businessId: DEMO_BUSINESS_A,
      vehicleId: 'v-er-04',
      originalValue: 45210,
      originalUnit: 'km',
      canonicalKm: 45210,
      observedAt: '2026-12-05T07:30:00+02:00',
      sourceType: 'manual',
      validationState: 'accepted',
      receivedAt: '2026-12-05T07:35:00+02:00',
    },
    {
      id: 'mr-2',
      businessId: DEMO_BUSINESS_A,
      vehicleId: 'v-upd-01',
      originalValue: 87000,
      originalUnit: 'mi',
      canonicalKm: Math.round(87000 * MI_TO_KM * 10) / 10,
      observedAt: '2026-07-01T08:00:00+02:00',
      sourceType: 'import',
      sourceRef: 'meter-log-row-4',
      validationState: 'accepted',
      receivedAt: '2026-12-08T12:00:00+02:00',
    },
  ]
}

let readings: MileageReading[] = seedReadings()

let fitments: TrackerFitment[] = [
  {
    id: 'tf-1',
    businessId: DEMO_BUSINESS_A,
    vehicleId: 'v-er-01',
    status: 'evidence_verified',
    providerRef: 'CT-001',
    deviceId: 'CT-001',
    fitmentDate: '2025-06-01',
    feedConnected: true,
    feedLastUpdate: '2026-12-09T18:00:00+02:00',
  },
  {
    id: 'tf-2',
    businessId: DEMO_BUSINESS_A,
    vehicleId: 'v-er-04',
    status: 'requested',
    feedConnected: false,
    notes: 'Product handoff — not a live Cartrack API booking',
  },
  {
    id: 'tf-3',
    businessId: DEMO_BUSINESS_A,
    vehicleId: 'v-ct-03',
    status: 'exception',
    providerRef: 'CT-004',
    deviceId: 'CT-004',
    feedConnected: false,
    notes: 'Device previously on Van 02 — assignment by observation date required',
  },
]

let importJobs: ImportJob[] = []
const appliedFingerprints = new Set<string>()

export function listBusinesses(): FleetBusiness[] {
  return businesses.map((b) => ({ ...b }))
}

export function getBusiness(id: string): FleetBusiness | undefined {
  return businesses.find((b) => b.id === id)
}

export function assertBusinessScope(businessId: string, entityBusinessId: string) {
  if (businessId !== entityBusinessId) {
    throw new Error('business_isolation_violation')
  }
}

export type FleetFilter = {
  depot?: string
  coverStatus?: FleetVehicle['coverStatus']
  quoteReadiness?: FleetVehicle['quoteReadiness']
  trackerNeedsEvidence?: boolean
  renewalsDue?: boolean
  search?: string
}

export function listVehicles(businessId: string, filter: FleetFilter = {}): FleetVehicle[] {
  const now = Date.now()
  const in90 = 90 * 24 * 60 * 60 * 1000
  return vehicles
    .filter((v) => v.businessId === businessId)
    .filter((v) => (filter.depot ? v.depot === filter.depot : true))
    .filter((v) => (filter.coverStatus ? v.coverStatus === filter.coverStatus : true))
    .filter((v) => (filter.quoteReadiness ? v.quoteReadiness === filter.quoteReadiness : true))
    .filter((v) =>
      filter.trackerNeedsEvidence
        ? ['unknown', 'requested', 'booked', 'installed', 'exception'].includes(v.trackerStatus)
        : true,
    )
    .filter((v) => {
      if (!filter.renewalsDue) return true
      if (!v.renewalDate) return false
      const t = Date.parse(v.renewalDate)
      return Number.isFinite(t) && t - now <= in90
    })
    .filter((v) => {
      if (!filter.search) return true
      const q = filter.search.toLowerCase()
      return [v.name, v.registration, v.makeModel, v.depot].join(' ').toLowerCase().includes(q)
    })
    .map((v) => ({ ...v }))
}

export function fleetCounts(businessId: string) {
  const all = listVehicles(businessId)
  return {
    vehicles: all.length,
    confirmedOnCover: all.filter((v) => v.coverStatus === 'confirmed_on_cover').length,
    quoteReady: all.filter((v) => v.quoteReadiness === 'quote_ready').length,
    trackingEvidenceNeeded: all.filter((v) =>
      ['unknown', 'requested', 'booked', 'installed', 'exception'].includes(v.trackerStatus),
    ).length,
    renewalsDue: listVehicles(businessId, { renewalsDue: true }).length,
    coverUnverified: all.filter((v) => v.coverStatus === 'cover_unverified').length,
    missingValues: all.filter((v) => !v.insuredValueZar || !v.meadCode).length,
  }
}

export function getVehicle(businessId: string, vehicleId: string): FleetVehicle | undefined {
  const v = vehicles.find((x) => x.id === vehicleId)
  if (!v || v.businessId !== businessId) return undefined
  return { ...v }
}

export function listMileage(businessId: string, vehicleId: string): MileageReading[] {
  return readings
    .filter((r) => r.businessId === businessId && r.vehicleId === vehicleId)
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
    .map((r) => ({ ...r }))
}

/** Newest accepted observation by observedAt wins; older uploads do not replace newer. */
export function addMileageReading(
  businessId: string,
  input: Omit<MileageReading, 'id' | 'canonicalKm' | 'receivedAt' | 'businessId'>,
): MileageReading {
  const vehicle = getVehicle(businessId, input.vehicleId)
  if (!vehicle) throw new Error('vehicle_not_found')
  const canonicalKm =
    input.originalUnit === 'mi'
      ? Math.round(input.originalValue * MI_TO_KM * 10) / 10
      : input.originalValue
  const reading: MileageReading = {
    ...input,
    id: `mr-${Date.now()}`,
    businessId,
    canonicalKm,
    receivedAt: new Date().toISOString(),
  }
  readings = [reading, ...readings]
  const accepted = listMileage(businessId, input.vehicleId).filter((r) => r.validationState === 'accepted')
  const newest = accepted[0]
  if (newest && newest.id === reading.id && reading.validationState === 'accepted') {
    vehicles = vehicles.map((v) =>
      v.id === input.vehicleId && v.businessId === businessId
        ? { ...v, latestOdometerKm: newest.canonicalKm, latestOdometerAt: newest.observedAt }
        : v,
    )
  }
  return { ...reading }
}

export function getFitment(businessId: string, vehicleId: string): TrackerFitment | undefined {
  const f = fitments.find((x) => x.businessId === businessId && x.vehicleId === vehicleId)
  return f ? { ...f } : undefined
}

export function advanceFitment(
  businessId: string,
  vehicleId: string,
  status: TrackerFitment['status'],
): TrackerFitment {
  const existing = fitments.find((x) => x.businessId === businessId && x.vehicleId === vehicleId)
  if (!existing) {
    const created: TrackerFitment = {
      id: `tf-${Date.now()}`,
      businessId,
      vehicleId,
      status,
      feedConnected: false,
      notes: 'Manual / product handoff — provider mode sample',
    }
    fitments = [created, ...fitments]
    vehicles = vehicles.map((v) =>
      v.id === vehicleId && v.businessId === businessId ? { ...v, trackerStatus: status } : v,
    )
    return { ...created }
  }
  assertBusinessScope(businessId, existing.businessId)
  const updated = { ...existing, status }
  fitments = fitments.map((f) => (f.id === existing.id ? updated : f))
  vehicles = vehicles.map((v) =>
    v.id === vehicleId && v.businessId === businessId ? { ...v, trackerStatus: status } : v,
  )
  return { ...updated }
}

const SYNTHETIC_MAPPINGS: ImportMappingSuggestion[] = [
  {
    sourceSheet: 'Vehicles',
    sourceColumn: 'Vehicle Name',
    sample: 'East Rand Van 04',
    targetEntity: 'Vehicles',
    targetField: 'Name',
    confidence: 'high',
    reason: 'Register sheet includes VIN, registration and model year — display name for the vehicle.',
  },
  {
    sourceSheet: 'Meter Log',
    sourceColumn: 'ODO (mi)',
    sample: '50,000',
    targetEntity: 'MileageReading',
    targetField: 'originalValue',
    transformation: 'mi → canonical km',
    confidence: 'high',
    reason: 'Dated reading with unit; keep original miles and convert for display.',
  },
  {
    sourceSheet: 'Vehicles',
    sourceColumn: 'KM',
    sample: '82,100',
    targetEntity: 'Held',
    targetField: 'ambiguous',
    confidence: 'low',
    reason: 'Ambiguous KM column.',
    question: 'Is KM the odometer at the reading date, distance driven this year, or expected annual use?',
  },
  {
    sourceSheet: 'Assets',
    sourceColumn: 'Name',
    sample: 'Cold Room 1',
    targetEntity: 'Equipment',
    targetField: 'description',
    confidence: 'medium',
    reason: 'Neighbouring columns suggest premises equipment, not a vehicle.',
    question: 'Confirm Cold Room 1 is equipment (not a vehicle or site label).',
  },
]

/** Synthetic workbook dry-run: 9 create, 1 unchanged, 1 update, 1 held (12 data rows). */
export function profileSyntheticWorkbook(businessId: string): ImportJob {
  if (!getBusiness(businessId)) throw new Error('business_not_found')
  const creates: ImportPreviewRow[] = Array.from({ length: 9 }, (_, i) => ({
    rowIndex: i + 1,
    sourceKey: `NEW-${i + 1}`,
    outcome: 'create' as const,
    vehicleName: `Import Van ${i + 1}`,
    registration: `IMP ${String(i + 1).padStart(2, '0')} GP`,
    proposed: {
      name: `Import Van ${i + 1}`,
      registration: `IMP ${String(i + 1).padStart(2, '0')} GP`,
      makeModel: 'Toyota Quantum',
      year: 2021,
      depot: i < 5 ? 'East Rand' : 'Cape Town',
      use: 'Goods delivery',
      coverStatus: 'cover_unverified',
      quoteReadiness: 'held',
      trackerStatus: 'unknown',
      nextAction: 'Complete mapping review',
    },
  }))
  const rows: ImportPreviewRow[] = [
    ...creates,
    {
      rowIndex: 10,
      sourceKey: 'KNOWN 01 GP',
      outcome: 'unchanged',
      vehicleName: 'Service Bakkie Known',
      registration: 'KNOWN 01 GP',
      notes: 'Fingerprint matches existing register row',
    },
    {
      rowIndex: 11,
      sourceKey: 'UPD 01 GP',
      outcome: 'update',
      vehicleName: 'Depot Shuttle',
      registration: 'UPD 01 GP',
      notes: 'Proposed odometer 87,000 mi → ~140,013.9 km (older than current accepted reading — keep both)',
      proposed: { latestOdometerKm: Math.round(87000 * MI_TO_KM * 10) / 10 },
    },
    {
      rowIndex: 12,
      sourceKey: 'CONF 01 GP',
      outcome: 'held',
      vehicleName: 'Conflict Candidate',
      registration: 'CONF 01 GP',
      notes: 'Conflicting VIN vs existing row — requires review',
    },
  ]
  const job: ImportJob = {
    id: `imp-${Date.now()}`,
    businessId,
    fileName: 'Ubuntu_fleet_workbook_synth.xlsx',
    status: 'dry_run',
    dataMode: 'sample',
    mappings: SYNTHETIC_MAPPINGS,
    rows,
    createdAt: new Date().toISOString(),
  }
  importJobs = [job, ...importJobs]
  return { ...job, rows: job.rows.map((r) => ({ ...r })), mappings: [...job.mappings] }
}

export function applyImportJob(businessId: string, jobId: string, opts?: { readyOnly?: boolean }): ImportJob {
  const job = importJobs.find((j) => j.id === jobId && j.businessId === businessId)
  if (!job) throw new Error('import_job_not_found')
  const fingerprint = `${businessId}:${job.fileName}:${job.rows.map((r) => r.sourceKey).join('|')}`
  if (appliedFingerprints.has(fingerprint) && job.status === 'applied') {
    return { ...job, rows: job.rows.map((r) => ({ ...r })) }
  }

  const applyRows = job.rows.filter((r) => {
    if (r.outcome === 'held' || r.outcome === 'skipped' || r.outcome === 'unchanged') return false
    if (opts?.readyOnly && r.outcome !== 'create' && r.outcome !== 'update') return false
    return r.outcome === 'create' || r.outcome === 'update'
  })

  for (const row of applyRows) {
    if (row.outcome === 'create' && row.proposed) {
      const id = `v-imp-${row.sourceKey}`
      if (!vehicles.some((v) => v.businessId === businessId && v.registration === row.registration)) {
        vehicles = [
          {
            id,
            businessId,
            name: row.proposed.name ?? row.vehicleName,
            registration: row.registration,
            makeModel: row.proposed.makeModel ?? 'Unknown',
            year: row.proposed.year ?? new Date().getFullYear(),
            depot: row.proposed.depot ?? 'East Rand',
            use: row.proposed.use ?? 'Goods delivery',
            coverStatus: 'cover_unverified',
            quoteReadiness: 'held',
            trackerStatus: 'unknown',
            nextAction: 'Complete quote readiness fields',
          },
          ...vehicles,
        ]
      }
    }
    if (row.outcome === 'update' && row.registration === 'UPD 01 GP') {
      addMileageReading(businessId, {
        vehicleId: 'v-upd-01',
        originalValue: 87000,
        originalUnit: 'mi',
        observedAt: '2026-07-01T08:00:00+02:00',
        sourceType: 'import',
        sourceRef: job.id,
        validationState: 'accepted',
      })
    }
  }

  appliedFingerprints.add(fingerprint)
  const updated: ImportJob = { ...job, status: 'applied' }
  importJobs = importJobs.map((j) => (j.id === jobId ? updated : j))
  return { ...updated, rows: updated.rows.map((r) => ({ ...r })) }
}

export function getImportJob(businessId: string, jobId: string): ImportJob | undefined {
  const job = importJobs.find((j) => j.id === jobId && j.businessId === businessId)
  return job ? { ...job, rows: job.rows.map((r) => ({ ...r })), mappings: [...job.mappings] } : undefined
}

export function prepareQuotes(businessId: string, selectedIds: string[]): QuotePrepPreview {
  const selected = selectedIds
    .map((id) => getVehicle(businessId, id))
    .filter((v): v is FleetVehicle => Boolean(v))
  const quoteReadyIds = selected.filter((v) => v.quoteReadiness === 'quote_ready' && v.meadCode).map((v) => v.id)
  const heldIds = selected.filter((v) => !quoteReadyIds.includes(v.id)).map((v) => v.id)
  const liveEnabled = (import.meta.env.VITE_QE_BUSINESS_MOTOR_LIVE ?? 'false') === 'true'
  return {
    businessId,
    selectedIds: selected.map((v) => v.id),
    quoteReadyIds,
    heldIds,
    providerMode: liveEnabled ? 'qe_live' : 'sample',
    route: quoteReadyIds.length ? 'qe_business_motor' : 'broker_refer',
    notes: [
      liveEnabled
        ? 'Provider mode: qe_live — submit only through server-side commercial adapter.'
        : 'Provider mode: sample — Business Motor live submissions gated until partner contract verified.',
      `${quoteReadyIds.length} vehicle(s) eligible for Business Motor payload (businessVehicles).`,
      `${heldIds.length} vehicle(s) held for missing fields or referral.`,
      'averageKms is a monthly band code — not an odometer reading.',
      'Unknown tracker must not omit trackingDeviceInstalled (hold instead).',
    ],
  }
}

/** Scale fixture metadata — does not materialise 10k rows in memory by default. */
export function scaleReport(businessId: string) {
  const n = listVehicles(businessId).length
  return {
    businessId,
    registerSize: n,
    syntheticTarget: 10_000,
    note: 'Exercise large registers with virtualised grid + server pagination; sample store reports current scoped size.',
    isolationCheck: listVehicles(DEMO_BUSINESS_B).every((v) => v.businessId === DEMO_BUSINESS_B),
  }
}

export function resetFleetSampleStore() {
  vehicles = [...seedVehicles(), ...seedSpiceFleet()]
  readings = seedReadings()
  importJobs = []
  appliedFingerprints.clear()
}
