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
  insurerIds: string[]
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
    if (raw) {
      // Older drafts stored a single insurerId.
      const { insurerId, ...saved } = JSON.parse(raw) as Partial<CallMeBackDraft> & { insurerId?: string | null }
      const ids = Array.isArray(saved.insurerIds) ? saved.insurerIds : insurerId ? [insurerId] : []
      return {
        ...defaultDraft(),
        ...saved,
        insurerIds: DEMO_INSURERS.filter((i) => ids.includes(i.id)).map((i) => i.id),
      }
    }
  } catch {
    /* ignore */
  }
  return defaultDraft()
}

function defaultDraft(): CallMeBackDraft {
  return {
    insurerIds: [],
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

export function selectedInsurers(draft: CallMeBackDraft): DemoInsurer[] {
  return DEMO_INSURERS.filter((i) => draft.insurerIds.includes(i.id))
}

export function formatInsurerNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** Demo “process” payload packaged for the insurer(s) — no live MCP required. */
export function buildInsurerPayload(draft: CallMeBackDraft) {
  const insurers = selectedInsurers(draft).map((i) => i.name)
  const vehicles = DEMO_VEHICLES.filter((v) => draft.vehicleIds.includes(v.id))
  return {
    process: 'demo.call_me_back.targeted_quote',
    capability_key: 'demo.call_me_back.request',
    processing_mode: 'grouped' as const,
    insurer: insurers.length ? formatInsurerNames(insurers) : null,
    insurers,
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
