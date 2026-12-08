/** Labelled sample fixtures for the private-motor Polo renewal proof. Demo / sample only. */

export const POLO_FIXTURE_LABEL = 'Demo sample — Polo motor renewal'

export const ASSIGNED_BROKER = {
  id: 'broker-lerato-molefe',
  name: 'Lerato Molefe',
  email: 'lerato.molefe@bcovered.demo',
} as const

export interface CoverTerms {
  monthlyPremium: number
  basicExcess: number
  courtesyCarDays: number
  insurerReason: string | null
  sourceLabel: string
}

export interface PoloRenewalFixture {
  id: string
  clientId: string
  clientName: string
  clientNumber: string
  vehicleId: string
  vehicleLabel: string
  shortVehicleLabel: string
  policyId: string
  policyNumber: string
  renewalId: string
  dueDate: string
  reason: string
  nextAction: string
  current: CoverTerms
  offer: CoverTerms
  requestedExcess: number | null
  taskId: string | null
  assignedBrokerId: string
  assignedBrokerName: string
  customerRequestText: string | null
  caseKey: string
}

export const POLO_RENEWAL: PoloRenewalFixture = {
  id: 'renewal-polo-naidoo',
  clientId: 'client-priya-naidoo',
  clientName: 'Priya Naidoo',
  clientNumber: 'CL-S1001',
  vehicleId: 'vehicle-polo-2019',
  vehicleLabel: '2019 VW Polo',
  shortVehicleLabel: 'VW Polo',
  policyId: 'policy-polo-motor',
  policyNumber: 'POL-MOT-POLO-01',
  renewalId: 'renewal-polo-naidoo',
  dueDate: new Date().toISOString().slice(0, 10),
  reason: 'Basic excess increased',
  nextAction: 'Find alternatives',
  current: {
    monthlyPremium: 850,
    basicExcess: 5000,
    courtesyCarDays: 7,
    insurerReason: null,
    sourceLabel: 'Current schedule',
  },
  offer: {
    monthlyPremium: 950,
    basicExcess: 7500,
    courtesyCarDays: 7,
    insurerReason: null,
    sourceLabel: 'Renewal offer',
  },
  requestedExcess: null,
  taskId: null,
  assignedBrokerId: ASSIGNED_BROKER.id,
  assignedBrokerName: ASSIGNED_BROKER.name,
  customerRequestText: null,
  caseKey: 'case-polo-naidoo',
}

export interface NeedsCallRow {
  id: string
  clientName: string
  vehicleLabel: string
  reason: string
  dueDate: string
  nextAction: string
  isPolo: boolean
  customerRequestText: string | null
}

export const NEEDS_CALL_ROWS: NeedsCallRow[] = [
  {
    id: POLO_RENEWAL.id,
    clientName: POLO_RENEWAL.clientName,
    vehicleLabel: POLO_RENEWAL.shortVehicleLabel,
    reason: 'Basic excess increased',
    dueDate: POLO_RENEWAL.dueDate,
    nextAction: 'Find alternatives',
    isPolo: true,
    customerRequestText: null,
  },
  {
    id: 'renewal-sipho-corolla',
    clientName: 'Sipho Dlamini',
    vehicleLabel: 'Corolla',
    reason: 'Quote expires today',
    dueDate: new Date().toISOString().slice(0, 10),
    nextAction: 'Call client',
    isPolo: false,
    customerRequestText: null,
  },
  {
    id: 'renewal-ayesha-swift',
    clientName: 'Ayesha Khan',
    vehicleLabel: 'Swift',
    reason: 'Mileage needed',
    dueDate: shiftDays(1),
    nextAction: 'Confirm mileage',
    isPolo: false,
    customerRequestText: null,
  },
]

export interface QuoteAlternative {
  id: string
  label: string
  insurer: string
  monthlyPremium: number
  basicExcess: number
  courtesyCarDays: number
  match: 'match' | 'alternative' | 'unknown'
  note: string
  status: 'ready' | 'pending' | 'failed'
}

export const POLO_ALTERNATIVES: QuoteAlternative[] = [
  {
    id: 'option-a',
    label: 'Option A',
    insurer: 'Sample Insurer A',
    monthlyPremium: 930,
    basicExcess: 5000,
    courtesyCarDays: 7,
    match: 'match',
    note: 'Matches requested R5,000 basic excess; R20 less per month than renewal',
    status: 'ready',
  },
  {
    id: 'option-b',
    label: 'Option B',
    insurer: 'Sample Insurer B',
    monthlyPremium: 890,
    basicExcess: 7500,
    courtesyCarDays: 7,
    match: 'alternative',
    note: 'Lowest monthly premium; excess R2,500 above requested',
    status: 'ready',
  },
]

function shiftDays(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export function zar(n: number): string {
  return `R${n.toLocaleString('en-ZA')}`
}

export function comparePolo(fixture: PoloRenewalFixture = POLO_RENEWAL) {
  const premiumDelta = fixture.offer.monthlyPremium - fixture.current.monthlyPremium
  const excessDelta = fixture.offer.basicExcess - fixture.current.basicExcess
  return {
    fixture,
    premiumDelta,
    excessDelta,
    courtesyUnchanged: fixture.offer.courtesyCarDays === fixture.current.courtesyCarDays,
    insurerReasonAbsent: !fixture.offer.insurerReason,
    label: POLO_FIXTURE_LABEL,
  }
}

export function optionVersusRenewal(option: QuoteAlternative, renewal: CoverTerms = POLO_RENEWAL.offer) {
  return {
    premiumDeltaVsRenewal: option.monthlyPremium - renewal.monthlyPremium,
    excessDeltaVsRequest: option.basicExcess - (POLO_RENEWAL.current.basicExcess),
  }
}
