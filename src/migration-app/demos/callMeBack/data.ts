export type DemoVehicle = {
  id: string
  makeModel: string
  year: number
  value: number
  valueLabel: string
  plate?: string
  cover?: string
}

export type DemoInsurer = {
  id: string
  name: string
  logoUrl?: string
}

export const DEMO_VEHICLES: DemoVehicle[] = [
  {
    id: 'veh-hilux',
    makeModel: 'Toyota Hilux 2.8',
    year: 2024,
    value: 580_000,
    valueLabel: 'R580,000',
    plate: 'CA 123-456',
    cover: 'Comprehensive',
  },
  {
    id: 'veh-polo',
    makeModel: 'VW Polo 1.0 TSI',
    year: 2022,
    value: 245_000,
    valueLabel: 'R245,000',
    plate: 'CA 987-654',
    cover: 'Comprehensive',
  },
  {
    id: 'veh-ranger',
    makeModel: 'Ford Ranger 2.0',
    year: 2023,
    value: 620_000,
    valueLabel: 'R620,000',
    plate: 'CY 555-111',
    cover: 'Comprehensive',
  },
]

export const DEMO_INSURERS: DemoInsurer[] = [
  { id: 'discovery', name: 'Discovery Insure' },
  { id: 'santam', name: 'Santam' },
  { id: 'outsurance', name: 'OUTsurance' },
  { id: 'budget', name: 'Budget', logoUrl: '/migration/partners/budget.png' },
  { id: 'miway', name: 'MiWay' },
  { id: 'dialdirect', name: 'Dial Direct', logoUrl: '/migration/partners/dialdirect.png' },
]

export const CALL_WINDOWS = [
  'Morning (08:00 – 12:00)',
  'Afternoon (12:00 – 17:00)',
  'Evening (17:00 – 19:00)',
] as const

export type CallMeBackDraft = {
  insurerId: string | null
  vehicleIds: string[]
  callWindow: string
  phone: string
  submittedAt?: string
  requestId?: string
}

const STORAGE_KEY = 'mig-app-demo-call-me-back'

export function loadDraft(): CallMeBackDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as CallMeBackDraft
  } catch {
    /* ignore */
  }
  return {
    insurerId: null,
    vehicleIds: DEMO_VEHICLES.slice(0, 2).map((v) => v.id),
    callWindow: CALL_WINDOWS[0],
    phone: '082 555 0142',
  }
}

export function saveDraft(draft: CallMeBackDraft) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
}

export function clearDraft() {
  localStorage.removeItem(STORAGE_KEY)
}

/** Demo “process” payload packaged for the insurer — no live MCP required. */
export function buildInsurerPayload(draft: CallMeBackDraft) {
  const insurer = DEMO_INSURERS.find((i) => i.id === draft.insurerId)
  const vehicles = DEMO_VEHICLES.filter((v) => draft.vehicleIds.includes(v.id))
  return {
    process: 'demo.call_me_back.targeted_quote',
    capability_key: 'demo.call_me_back.request',
    processing_mode: 'grouped' as const,
    insurer: insurer?.name ?? null,
    call_window: draft.callWindow,
    contact_number: draft.phone,
    vehicles: vehicles.map((v) => ({
      vehicle: v.makeModel,
      year: v.year,
      value: v.valueLabel,
      plate: v.plate,
      cover: v.cover,
    })),
    packaged_by: 'B-Covered Concierge',
    request_id: draft.requestId,
    submitted_at: draft.submittedAt,
  }
}
