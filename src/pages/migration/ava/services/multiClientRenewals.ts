import { POLO_ALTERNATIVES, POLO_RENEWAL, zar, type QuoteAlternative } from '../fixtures/poloRenewal'

export interface RenewalClientCase {
  id: string
  clientId: string
  clientName: string
  vehicleLabel: string
  shortVehicleLabel: string
  renewalId: string
  caseKey: string
  requestedBasicExcess: number
  current: { monthlyPremium: number; basicExcess: number; courtesyCarDays: number }
  renewal: { monthlyPremium: number; basicExcess: number; courtesyCarDays: number }
  offers: QuoteAlternative[]
  scenario: 'match' | 'no_match' | 'provider_pending'
  nextStep?: string
}

const CLIENTS: RenewalClientCase[] = [
  {
    id: POLO_RENEWAL.id,
    clientId: POLO_RENEWAL.clientId,
    clientName: POLO_RENEWAL.clientName,
    vehicleLabel: POLO_RENEWAL.vehicleLabel,
    shortVehicleLabel: POLO_RENEWAL.shortVehicleLabel,
    renewalId: POLO_RENEWAL.renewalId,
    caseKey: POLO_RENEWAL.caseKey,
    requestedBasicExcess: 5000,
    current: POLO_RENEWAL.current,
    renewal: POLO_RENEWAL.offer,
    offers: POLO_ALTERNATIVES,
    scenario: 'match',
  },
  {
    id: 'renewal-thandi-i20',
    clientId: 'client-thandi-mokoena',
    clientName: 'Thandi Mokoena',
    vehicleLabel: '2020 Hyundai i20',
    shortVehicleLabel: 'i20',
    renewalId: 'renewal-thandi-i20',
    caseKey: 'case-thandi-i20',
    requestedBasicExcess: 4000,
    current: { monthlyPremium: 780, basicExcess: 4000, courtesyCarDays: 7 },
    renewal: { monthlyPremium: 860, basicExcess: 7500, courtesyCarDays: 7 },
    offers: [
      {
        id: 'thandi-opt-a',
        label: 'Option A',
        insurer: 'Sample Insurer A',
        monthlyPremium: 840,
        basicExcess: 5000,
        courtesyCarDays: 7,
        match: 'alternative',
        note: 'Excess R1,000 above requested R4,000',
        status: 'ready',
      },
      {
        id: 'thandi-opt-b',
        label: 'Option B',
        insurer: 'Sample Insurer B',
        monthlyPremium: 810,
        basicExcess: 7500,
        courtesyCarDays: 7,
        match: 'alternative',
        note: 'Lowest premium; excess well above request',
        status: 'ready',
      },
    ],
    scenario: 'no_match',
    nextStep: 'Ask insurer for a R4,000 basic-excess option, or discuss raising the client request.',
  },
  {
    id: 'renewal-jabu-golf',
    clientId: 'client-jabu-nkosi',
    clientName: 'Jabu Nkosi',
    vehicleLabel: '2018 VW Golf',
    shortVehicleLabel: 'Golf',
    renewalId: 'renewal-jabu-golf',
    caseKey: 'case-jabu-golf',
    requestedBasicExcess: 5000,
    current: { monthlyPremium: 920, basicExcess: 5000, courtesyCarDays: 7 },
    renewal: { monthlyPremium: 990, basicExcess: 7500, courtesyCarDays: 7 },
    offers: [
      {
        id: 'jabu-pending',
        label: 'Pending quote',
        insurer: 'Sample Insurer C',
        monthlyPremium: 0,
        basicExcess: 5000,
        courtesyCarDays: 7,
        match: 'unknown',
        note: 'Provider response pending',
        status: 'pending',
      },
    ],
    scenario: 'provider_pending',
    nextStep: 'Wait for provider; result attaches only to this case.',
  },
]

const pendingResolved = new Map<string, QuoteAlternative[]>()

export function listRenewalClients() {
  return CLIENTS.map((c) => ({
    ...c,
    offers: pendingResolved.get(c.id) ?? c.offers,
  }))
}

export function getRenewalClient(idOrName: string): RenewalClientCase | undefined {
  const lower = idOrName.toLowerCase()
  return listRenewalClients().find(
    (c) =>
      c.id === idOrName ||
      c.renewalId === idOrName ||
      c.clientId === idOrName ||
      c.clientName.toLowerCase().includes(lower) ||
      c.shortVehicleLabel.toLowerCase() === lower,
  )
}

export function alternativesForClient(clientId: string, requestedExcess?: number) {
  const client = getRenewalClient(clientId)
  if (!client) return { ok: false as const, error: 'Client renewal not in the demo book.' }
  const excess = requestedExcess ?? client.requestedBasicExcess
  const offers = (pendingResolved.get(client.id) ?? client.offers).map((o) => ({
    ...o,
    match:
      o.status === 'ready' && o.basicExcess === excess
        ? ('match' as const)
        : o.status === 'pending'
          ? ('unknown' as const)
          : ('alternative' as const),
  }))
  const matches = offers.filter((o) => o.match === 'match' && o.status === 'ready')
  const highlighted =
    matches.length > 0
      ? [...matches].sort((a, b) => a.monthlyPremium - b.monthlyPremium)[0]
      : null
  return {
    ok: true as const,
    client,
    requestedExcess: excess,
    offers,
    matches,
    highlighted,
    noMatchingOffer: matches.length === 0 && client.scenario !== 'provider_pending',
    providerPending: offers.some((o) => o.status === 'pending'),
    nextStep: client.nextStep,
    ruleKey: 'highlight_lowest_monthly_among_comparable_meeting_requested_basic_excess',
    qualification:
      matches.length === 0
        ? `No comparable offer meets the requested ${zar(excess)} basic excess.`
        : null,
  }
}

/** Resolve a pending provider result for a specific case only. */
export function resolvePendingForCase(caseId: string, offer: QuoteAlternative) {
  const client = getRenewalClient(caseId)
  if (!client) return { ok: false as const, error: 'Unknown case' }
  const next = [...client.offers.filter((o) => o.status !== 'pending'), { ...offer, status: 'ready' as const, match: 'match' as const }]
  pendingResolved.set(client.id, next)
  return { ok: true as const, caseId: client.id, offers: next }
}

export function resetMultiClientForTests() {
  pendingResolved.clear()
}

export { zar }
