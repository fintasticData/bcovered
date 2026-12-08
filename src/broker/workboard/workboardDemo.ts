/** Multi-client demo book for brokerage Workboard (Work + Transactions). Labelled SAMPLE where not live. */

import { CLAIM_ID, FLEET_PERSON_ID, MOKOENA_PARTNERS_PROFILE_ID, UBUNTU_FOODS_PROFILE_ID } from '@/fintastic-ux/fintasticDemoLinks'
import { UBUNTU_FOODS_RENEWAL_ID } from '@/fintastic-ux/renewalsDemo'
import { WORK_TYPE_DEFS, type WorkItem, type WorkType } from './workTypes'

export const DEMO_OWNER_NALEDI = {
  id: 'owner-naledi',
  label: 'Naledi Maseko',
}

export const DEMO_OWNER_THABO = {
  id: 'owner-thabo',
  label: 'Thabo Nkosi',
}

export const DEMO_OWNER_AYANDA = {
  id: 'owner-ayanda',
  label: 'Ayanda Pillay',
}

function stages(type: WorkType) {
  return WORK_TYPE_DEFS[type].stages
}

/** Brokerage-wide sample work queue — multiple clients, owners, types, route lengths, outcomes. */
export const WORKBOARD_DEMO: WorkItem[] = [
  {
    id: 'w-lead-khaya',
    type: 'lead',
    title: 'New motor enquiry',
    customerLabel: 'Khaya Motors',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    branch: 'JHB',
    dueAt: '2026-03-24',
    amount: null,
    amountMeaning: 'none',
    stages: stages('lead'),
    currentStop: 0,
    sample: true,
    sourceRef: { leadId: 'demo-lead-khaya' },
    bookScope: 'mine',
    facts: { channel: 'Website', product: 'Motor fleet' },
  },
  {
    id: 'w-quote-greenbuild',
    type: 'quote',
    title: 'Commercial combined quote',
    customerLabel: 'GreenBuild (Pty) Ltd',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    branch: 'CPT',
    dueAt: '2026-03-26',
    amount: 324000,
    amountMeaning: 'quote_premium',
    stages: stages('quote'),
    currentStop: 3,
    sample: true,
    sourceRef: { quoteId: 'demo-quote-greenbuild', businessProfileId: 'demo-greenbuild' },
    bookScope: 'mine',
    facts: { offers: 3, reference: 'Q-8821' },
  },
  {
    id: 'w-claim-mthembu',
    type: 'claim',
    title: 'Motor accident — Polo',
    customerLabel: 'Mthembu Family',
    customerCategory: 'individual',
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    branch: 'CPT',
    dueAt: '2026-03-22',
    amount: 48500,
    amountMeaning: 'claim_estimate',
    stages: stages('claim'),
    currentStop: 3,
    blockedStops: ['repair'],
    sample: true,
    sourceRef: { claimId: CLAIM_ID, personId: FLEET_PERSON_ID },
    bookScope: 'mine',
    facts: {
      repairer: 'AutoFix Cape Town',
      booking: 'Tue, 28 Jan · 09:00',
      vehicle: 'VW Polo',
      booking_confirmed_at: null,
    },
  },
  {
    id: 'w-renewal-siyanda',
    type: 'renewal',
    title: 'Fleet renewal — Truck 07',
    customerLabel: 'Siyanda Logistics',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    branch: 'JHB',
    dueAt: '2026-02-28',
    amount: 186000,
    amountMeaning: 'premium',
    stages: stages('renewal'),
    currentStop: 2,
    sample: true,
    sourceRef: { renewalId: 'r-siyanda', policyId: 'RCL-7', businessProfileId: 'demo-siyanda' },
    bookScope: 'mine',
    facts: {
      policyNumber: 'RCL-7',
      renewalDate: '2026-02-28',
      expiringExcess: 10000,
      proposedExcess: 15000,
      imageHint: 'truck',
    },
  },
  {
    id: 'w-renewal-ubuntu',
    type: 'renewal',
    title: 'Commercial combined renewal',
    customerLabel: 'Ubuntu Foods (Pty) Ltd',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    branch: 'JHB',
    dueAt: '2026-03-15',
    amount: 176640,
    amountMeaning: 'premium',
    stages: stages('renewal'),
    currentStop: 2,
    sample: true,
    sourceRef: {
      renewalId: UBUNTU_FOODS_RENEWAL_ID,
      policyId: 'BCF1234567',
      businessProfileId: UBUNTU_FOODS_PROFILE_ID,
    },
    bookScope: 'mine',
    facts: {
      policyNumber: 'BCF1234567',
      renewalDate: '2026-03-15',
      expiringExcess: 10000,
      proposedExcess: 15000,
    },
  },
  {
    id: 'w-commission-peak',
    type: 'commission_exception',
    title: 'Statement variance',
    customerLabel: 'Peak Equipment',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_THABO.id,
    ownerLabel: DEMO_OWNER_THABO.label,
    branch: 'JHB',
    dueAt: '2026-03-20',
    amount: 300,
    amountMeaning: 'commission_difference',
    stages: stages('commission_exception'),
    currentStop: 2,
    sample: true,
    sourceRef: { commissionTxnId: 'bf-peak-1', policyId: 'BC-1042' },
    bookScope: 'team',
    facts: {
      expected: 2400,
      received: 2100,
      outstanding: 300,
      linkedPremium: 14800,
      ratePct: 10,
      calculation: 'Linked premium R14 800 × 10% = R1 480 (partial)',
    },
  },
  {
    id: 'w-renewal-coastal',
    type: 'renewal',
    title: 'Property renewal',
    customerLabel: 'Coastal Property',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_AYANDA.id,
    ownerLabel: DEMO_OWNER_AYANDA.label,
    branch: 'DBN',
    dueAt: '2026-04-05',
    amount: 92000,
    amountMeaning: 'premium',
    stages: stages('renewal'),
    currentStop: 1,
    sample: true,
    sourceRef: { renewalId: 'r-coastal', policyId: 'BCF-CP-09' },
    bookScope: 'team',
    facts: { policyNumber: 'BCF-CP-09', expiringExcess: 5000, proposedExcess: 5000 },
  },
  {
    id: 'w-change-mokoena',
    type: 'policy_change',
    title: 'Add van 04 to schedule',
    customerLabel: 'Mokoena Logistics',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    branch: 'JHB',
    dueAt: '2026-03-25',
    amount: 12480,
    amountMeaning: 'premium',
    stages: stages('policy_change'),
    currentStop: 1,
    sample: true,
    sourceRef: { businessProfileId: MOKOENA_PARTNERS_PROFILE_ID, policyId: 'INV-1187' },
    bookScope: 'mine',
    facts: {
      asset: 'Van 04',
      driver: 'Sipho Dlamini',
      invoice: 'INV-1187',
      invoiceAmount: 12480,
    },
  },
  {
    id: 'w-provider-sipho',
    type: 'provider_request',
    title: 'Plumber assigned',
    customerLabel: 'Sipho Dlamini',
    customerCategory: 'individual',
    ownerId: DEMO_OWNER_THABO.id,
    ownerLabel: DEMO_OWNER_THABO.label,
    branch: 'JHB',
    dueAt: '2026-03-23',
    amount: null,
    amountMeaning: 'none',
    stages: stages('provider_request'),
    currentStop: 2,
    sample: true,
    sourceRef: { serviceJobId: 'demo-job-plumber' },
    bookScope: 'team',
    facts: { provider: 'FixRight Plumbing', booking: 'Wed 14:00' },
  },
  {
    id: 'w-claim-karoo',
    type: 'claim',
    title: 'Solar panel damage',
    customerLabel: 'Karoo Solar',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_AYANDA.id,
    ownerLabel: DEMO_OWNER_AYANDA.label,
    branch: 'CPT',
    dueAt: '2026-03-27',
    amount: 18500,
    amountMeaning: 'claim_estimate',
    stages: stages('claim'),
    currentStop: 1,
    sample: true,
    sourceRef: { claimId: 'demo-claim-karoo' },
    bookScope: 'team',
    facts: { next: 'Estimate received — review assessment' },
  },
  {
    id: 'w-quote-benoni',
    type: 'quote',
    title: 'Bakery contents quote',
    customerLabel: 'Benoni Bakery',
    customerCategory: 'business',
    ownerId: DEMO_OWNER_THABO.id,
    ownerLabel: DEMO_OWNER_THABO.label,
    branch: 'JHB',
    dueAt: '2026-03-29',
    amount: 48000,
    amountMeaning: 'quote_premium',
    stages: stages('quote'),
    currentStop: 2,
    sample: true,
    sourceRef: { quoteId: 'demo-quote-benoni' },
    bookScope: 'team',
    facts: { offers: 2 },
  },
  {
    id: 'w-lead-lost',
    type: 'lead',
    title: 'Personal lines enquiry',
    customerLabel: 'Dlamini Household',
    customerCategory: 'individual',
    ownerId: DEMO_OWNER_AYANDA.id,
    ownerLabel: DEMO_OWNER_AYANDA.label,
    branch: 'DBN',
    dueAt: '2026-02-10',
    amount: null,
    amountMeaning: 'none',
    stages: stages('lead'),
    currentStop: 2,
    outcome: 'lost',
    sample: true,
    sourceRef: { leadId: 'demo-lead-lost' },
    bookScope: 'team',
    facts: { reason: 'Chose another broker' },
  },
  {
    id: 'w-claim-settled-cash',
    type: 'claim',
    title: 'Phone theft — cash settled',
    customerLabel: 'Lerato Molefe',
    customerCategory: 'individual',
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    branch: 'CPT',
    dueAt: '2026-01-15',
    amount: 8900,
    amountMeaning: 'claim_payment',
    stages: [
      { id: 'reported', label: 'Reported' },
      { id: 'assessed', label: 'Assessed' },
      { id: 'authorised', label: 'Authorised' },
      { id: 'settled', label: 'Settled' },
    ],
    currentStop: 3,
    outcome: 'settled',
    sample: true,
    sourceRef: { claimId: 'demo-claim-phone' },
    bookScope: 'mine',
    facts: { note: 'Cash settled — no repair or collection' },
  },
]

export type TxnType = 'premium' | 'claim' | 'sale' | 'commission' | 'service' | 'refund'

export type TransactionRow = {
  id: string
  time: string
  date: string
  type: TxnType
  client: string
  event: string
  amount: number | null
  amountLabel: string
  payerPayee: string
  relatedRef: string
  status: string
  journeyDone: number
  journeyTotal: number
  journeyCurrent: number
  sample?: boolean
  workItemId?: string
  policyId?: string
  claimId?: string
  commissionExpected?: number
  commissionReceived?: number
}

export const TXN_TYPE_CLASS: Record<TxnType, string> = {
  premium: 'bg-sky-100 text-sky-900',
  claim: 'bg-violet-100 text-violet-900',
  sale: 'bg-orange-100 text-orange-900',
  commission: 'bg-emerald-100 text-emerald-900',
  service: 'bg-cyan-100 text-cyan-900',
  refund: 'bg-amber-100 text-amber-900',
}

export const TRANSACTIONS_DEMO: TransactionRow[] = [
  {
    id: 'tx-1',
    time: '15:34',
    date: '2026-03-22',
    type: 'commission',
    client: 'Ubuntu Foods',
    event: 'Commission posted',
    amount: 1480,
    amountLabel: 'Commission received',
    payerPayee: 'Insurer · Santam',
    relatedRef: 'Policy BC-1042',
    status: 'Posted',
    journeyDone: 4,
    journeyTotal: 5,
    journeyCurrent: 4,
    sample: true,
    workItemId: 'w-commission-peak',
    policyId: 'BC-1042',
    commissionExpected: 1480,
    commissionReceived: 1480,
  },
  {
    id: 'tx-2',
    time: '14:52',
    date: '2026-03-22',
    type: 'premium',
    client: 'Ubuntu Foods',
    event: 'Premium received',
    amount: 14800,
    amountLabel: 'Premium received',
    payerPayee: 'Ubuntu Foods',
    relatedRef: 'Policy BC-1042',
    status: 'Cleared',
    journeyDone: 3,
    journeyTotal: 4,
    journeyCurrent: 3,
    sample: true,
    policyId: 'BC-1042',
  },
  {
    id: 'tx-3',
    time: '13:20',
    date: '2026-03-22',
    type: 'claim',
    client: 'Mokoena Logistics',
    event: 'Claim paid',
    amount: 5000,
    amountLabel: 'Claim payment',
    payerPayee: 'Insurer → Insured',
    relatedRef: 'Claim CLM-441',
    status: 'Paid',
    journeyDone: 5,
    journeyTotal: 6,
    journeyCurrent: 5,
    sample: true,
    claimId: 'demo-claim-mokoena',
  },
  {
    id: 'tx-4',
    time: '12:05',
    date: '2026-03-22',
    type: 'sale',
    client: 'Benoni Bakery',
    event: 'Quote sent',
    amount: 48000,
    amountLabel: 'Quote premium (indicative)',
    payerPayee: '—',
    relatedRef: 'Quote Q-910',
    status: 'Sent',
    journeyDone: 2,
    journeyTotal: 5,
    journeyCurrent: 2,
    sample: true,
    workItemId: 'w-quote-benoni',
  },
  {
    id: 'tx-5',
    time: '11:40',
    date: '2026-03-22',
    type: 'claim',
    client: 'Benoni Bakery',
    event: 'Photos attached',
    amount: null,
    amountLabel: 'Evidence',
    payerPayee: '—',
    relatedRef: 'Claim CLM-512',
    status: 'Logged',
    journeyDone: 1,
    journeyTotal: 6,
    journeyCurrent: 1,
    sample: true,
  },
  {
    id: 'tx-6',
    time: '10:15',
    date: '2026-03-22',
    type: 'service',
    client: 'Sipho Dlamini',
    event: 'Plumber assigned',
    amount: null,
    amountLabel: 'Service',
    payerPayee: 'FixRight Plumbing',
    relatedRef: 'Job J-88',
    status: 'Assigned',
    journeyDone: 2,
    journeyTotal: 4,
    journeyCurrent: 2,
    sample: true,
    workItemId: 'w-provider-sipho',
  },
  {
    id: 'tx-7',
    time: '09:50',
    date: '2026-03-22',
    type: 'claim',
    client: 'Karoo Solar',
    event: 'Estimate received',
    amount: 18500,
    amountLabel: 'Claim estimate',
    payerPayee: 'Assessor',
    relatedRef: 'Claim CLM-601',
    status: 'Assessed',
    journeyDone: 2,
    journeyTotal: 6,
    journeyCurrent: 1,
    sample: true,
    workItemId: 'w-claim-karoo',
  },
  {
    id: 'tx-8',
    time: '09:10',
    date: '2026-03-22',
    type: 'premium',
    client: 'Cape Print',
    event: 'Premium received',
    amount: 10000,
    amountLabel: 'Premium received',
    payerPayee: 'Cape Print',
    relatedRef: 'Policy BC-2201',
    status: 'Cleared',
    journeyDone: 3,
    journeyTotal: 4,
    journeyCurrent: 3,
    sample: true,
  },
  {
    id: 'tx-9',
    time: '08:45',
    date: '2026-03-22',
    type: 'commission',
    client: 'Cape Print',
    event: 'Commission posted',
    amount: 1000,
    amountLabel: 'Commission received',
    payerPayee: 'Insurer',
    relatedRef: 'Policy BC-2201',
    status: 'Posted',
    journeyDone: 4,
    journeyTotal: 5,
    journeyCurrent: 4,
    sample: true,
  },
  {
    id: 'tx-10',
    time: '08:20',
    date: '2026-03-22',
    type: 'commission',
    client: 'Peak Equipment',
    event: 'Commission difference',
    amount: 300,
    amountLabel: 'Commission outstanding',
    payerPayee: 'Insurer statement',
    relatedRef: 'Policy BC-1042',
    status: 'Exception',
    journeyDone: 2,
    journeyTotal: 4,
    journeyCurrent: 2,
    sample: true,
    workItemId: 'w-commission-peak',
    policyId: 'BC-1042',
    commissionExpected: 2400,
    commissionReceived: 2100,
  },
]

export function txnTotals(rows: TransactionRow[]) {
  const premiums = rows.filter((r) => r.type === 'premium' && r.amount != null).reduce((s, r) => s + (r.amount ?? 0), 0)
  const claimsPaid = rows.filter((r) => r.type === 'claim' && r.amountLabel === 'Claim payment').reduce((s, r) => s + (r.amount ?? 0), 0)
  const commissionPosted = rows
    .filter((r) => r.type === 'commission' && r.amountLabel === 'Commission received')
    .reduce((s, r) => s + (r.amount ?? 0), 0)
  const commissionDiff = rows
    .filter((r) => r.type === 'commission' && r.status === 'Exception')
    .reduce(
      (acc, r) => ({
        expected: acc.expected + (r.commissionExpected ?? 0),
        received: acc.received + (r.commissionReceived ?? 0),
        outstanding: acc.outstanding + (r.amount ?? 0),
      }),
      { expected: 0, received: 0, outstanding: 0 },
    )
  return { premiums, claimsPaid, commissionPosted, commissionDiff }
}

/** Mutable in-session assignment overrides for My book / Team demos. */
let assignmentOverrides: Record<string, { ownerId: string; ownerLabel: string; bookScope: 'mine' | 'team' }> = {}

export function getWorkboardItems(): WorkItem[] {
  return WORKBOARD_DEMO.map((item) => {
    const o = assignmentOverrides[item.id]
    if (!o) return { ...item }
    return { ...item, ownerId: o.ownerId, ownerLabel: o.ownerLabel, bookScope: o.bookScope }
  })
}

export function assignWorkItems(ids: string[], ownerId: string, ownerLabel: string) {
  for (const id of ids) {
    assignmentOverrides[id] = { ownerId, ownerLabel, bookScope: ownerId === DEMO_OWNER_NALEDI.id ? 'mine' : 'team' }
  }
}

export function confirmClaimBookingDemo(workItemId: string, atIso: string) {
  const item = WORKBOARD_DEMO.find((w) => w.id === workItemId)
  if (!item?.facts) return
  item.facts.booking_confirmed_at = atIso
  if (item.blockedStops?.includes('repair')) {
    item.blockedStops = item.blockedStops.filter((s) => s !== 'repair')
  }
  if (item.currentStop < 3) item.currentStop = 3
}

export function resetWorkboardDemoAssignments() {
  assignmentOverrides = {}
}
