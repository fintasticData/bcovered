/** Synthetic demo book for Ava Surface — never written to live tables. */

export type DemoCustomer = {
  id: string
  name: string
  kind: 'person' | 'business'
  policies: number
  monthlyPremium: number
  lastMonthPremium: number
  renewsInDays: number | null
  vehicles: number
  attention?: string
}

export type DemoPolicy = {
  id: string
  customerId: string
  customerName: string
  product: string
  status: string
  monthlyPremium: number
  basicExcess: number
  anniversaryMonth: number
}

export type DemoInsuredItem = {
  id: string
  policyId: string
  customerId: string
  customerName: string
  label: string
  type: 'vehicle' | 'contents' | 'building'
  insuredValue: number
  estimatedMarketValue: number
  review: string
}

export type DemoRenewal = {
  id: string
  customerId: string
  customerName: string
  reason: string
  dueInDays: number
  product: string
}

export const DEMO_CUSTOMERS: DemoCustomer[] = [
  {
    id: 'c-priya',
    name: 'Priya Naidoo',
    kind: 'person',
    policies: 2,
    monthlyPremium: 1840,
    lastMonthPremium: 1620,
    renewsInDays: 12,
    vehicles: 1,
    attention: 'Basic excess increased on renewal',
  },
  {
    id: 'c-sipho',
    name: 'Sipho Dlamini',
    kind: 'person',
    policies: 1,
    monthlyPremium: 980,
    lastMonthPremium: 980,
    renewsInDays: 0,
    vehicles: 1,
    attention: 'Quote expires today',
  },
  {
    id: 'c-nomsa',
    name: 'Nomsa Dube',
    kind: 'person',
    policies: 3,
    monthlyPremium: 2450,
    lastMonthPremium: 2380,
    renewsInDays: 28,
    vehicles: 2,
    attention: 'Claim awaiting photos',
  },
  {
    id: 'c-pieter',
    name: 'Pieter Botha',
    kind: 'person',
    policies: 2,
    monthlyPremium: 3120,
    lastMonthPremium: 2980,
    renewsInDays: 45,
    vehicles: 3,
  },
  {
    id: 'c-mpho',
    name: 'Mpho Botha',
    kind: 'person',
    policies: 1,
    monthlyPremium: 1560,
    lastMonthPremium: 1560,
    renewsInDays: 18,
    vehicles: 1,
    attention: 'Compare basic excess quotes',
  },
  {
    id: 'c-lindiwe',
    name: 'Lindiwe Mthembu',
    kind: 'person',
    policies: 0,
    monthlyPremium: 0,
    lastMonthPremium: 0,
    renewsInDays: null,
    vehicles: 0,
    attention: 'Lead unassigned',
  },
  {
    id: 'c-spice',
    name: "Priya's Spice Café",
    kind: 'business',
    policies: 1,
    monthlyPremium: 4200,
    lastMonthPremium: 4100,
    renewsInDays: 60,
    vehicles: 0,
    attention: 'Lead — commercial contents',
  },
]

export const DEMO_POLICIES: DemoPolicy[] = [
  {
    id: 'p-priya-motor',
    customerId: 'c-priya',
    customerName: 'Priya Naidoo',
    product: 'Private motor',
    status: 'active',
    monthlyPremium: 1240,
    basicExcess: 5000,
    anniversaryMonth: 12,
  },
  {
    id: 'p-priya-contents',
    customerId: 'c-priya',
    customerName: 'Priya Naidoo',
    product: 'Household contents',
    status: 'active',
    monthlyPremium: 600,
    basicExcess: 1000,
    anniversaryMonth: 3,
  },
  {
    id: 'p-sipho-motor',
    customerId: 'c-sipho',
    customerName: 'Sipho Dlamini',
    product: 'Private motor',
    status: 'quoted',
    monthlyPremium: 980,
    basicExcess: 4500,
    anniversaryMonth: 12,
  },
  {
    id: 'p-nomsa-motor',
    customerId: 'c-nomsa',
    customerName: 'Nomsa Dube',
    product: 'Private motor',
    status: 'active',
    monthlyPremium: 1100,
    basicExcess: 4000,
    anniversaryMonth: 1,
  },
  {
    id: 'p-nomsa-home',
    customerId: 'c-nomsa',
    customerName: 'Nomsa Dube',
    product: 'Buildings',
    status: 'active',
    monthlyPremium: 850,
    basicExcess: 2500,
    anniversaryMonth: 1,
  },
  {
    id: 'p-nomsa-contents',
    customerId: 'c-nomsa',
    customerName: 'Nomsa Dube',
    product: 'Household contents',
    status: 'active',
    monthlyPremium: 500,
    basicExcess: 1000,
    anniversaryMonth: 6,
  },
  {
    id: 'p-pieter-fleet',
    customerId: 'c-pieter',
    customerName: 'Pieter Botha',
    product: 'Private motor (multi)',
    status: 'active',
    monthlyPremium: 2680,
    basicExcess: 5000,
    anniversaryMonth: 2,
  },
  {
    id: 'p-pieter-contents',
    customerId: 'c-pieter',
    customerName: 'Pieter Botha',
    product: 'Household contents',
    status: 'active',
    monthlyPremium: 440,
    basicExcess: 1500,
    anniversaryMonth: 8,
  },
  {
    id: 'p-mpho-motor',
    customerId: 'c-mpho',
    customerName: 'Mpho Botha',
    product: 'Private motor',
    status: 'active',
    monthlyPremium: 1560,
    basicExcess: 6000,
    anniversaryMonth: 12,
  },
]

export const DEMO_ITEMS: DemoInsuredItem[] = [
  {
    id: 'i-a',
    policyId: 'p-priya-motor',
    customerId: 'c-priya',
    customerName: 'Customer A · Priya Naidoo',
    label: 'VW Polo 2020',
    type: 'vehicle',
    insuredValue: 280000,
    estimatedMarketValue: 215000,
    review: 'Vehicle',
  },
  {
    id: 'i-b',
    policyId: 'p-pieter-fleet',
    customerId: 'c-pieter',
    customerName: 'Customer B · Pieter Botha',
    label: 'Toyota Fortuner 2019',
    type: 'vehicle',
    insuredValue: 450000,
    estimatedMarketValue: 365000,
    review: 'Vehicle',
  },
  {
    id: 'i-c',
    policyId: 'p-nomsa-contents',
    customerId: 'c-nomsa',
    customerName: 'Customer C · Nomsa Dube',
    label: 'Household contents',
    type: 'contents',
    insuredValue: 185000,
    estimatedMarketValue: 140000,
    review: 'Contents',
  },
  {
    id: 'i-d',
    policyId: 'p-pieter-fleet',
    customerId: 'c-pieter',
    customerName: 'Pieter Botha',
    label: 'BMW 3 Series 2018',
    type: 'vehicle',
    insuredValue: 320000,
    estimatedMarketValue: 240000,
    review: 'Vehicle',
  },
  {
    id: 'i-e',
    policyId: 'p-sipho-motor',
    customerId: 'c-sipho',
    customerName: 'Sipho Dlamini',
    label: 'Hyundai i20 2021',
    type: 'vehicle',
    insuredValue: 195000,
    estimatedMarketValue: 188000,
    review: 'Vehicle',
  },
]

export const DEMO_RENEWALS: DemoRenewal[] = [
  {
    id: 'r-priya',
    customerId: 'c-priya',
    customerName: 'Priya Naidoo',
    reason: 'Insured value may be outdated · excess increased',
    dueInDays: 12,
    product: 'Private motor',
  },
  {
    id: 'r-sipho',
    customerId: 'c-sipho',
    customerName: 'Sipho Dlamini',
    reason: 'Quote expires today',
    dueInDays: 0,
    product: 'Private motor',
  },
  {
    id: 'r-mpho',
    customerId: 'c-mpho',
    customerName: 'Mpho Botha',
    reason: 'Compare basic excess options',
    dueInDays: 18,
    product: 'Private motor',
  },
  {
    id: 'r-nomsa',
    customerId: 'c-nomsa',
    customerName: 'Nomsa Dube',
    reason: 'Multi-policy anniversary cluster',
    dueInDays: 28,
    product: 'Private motor + buildings',
  },
  {
    id: 'r-pieter',
    customerId: 'c-pieter',
    customerName: 'Pieter Botha',
    reason: 'Fleet values likely overstated',
    dueInDays: 45,
    product: 'Private motor (multi)',
  },
]

export function zar(n: number): string {
  return `R${n.toLocaleString('en-ZA')}`
}

export function overinsuredItems() {
  return DEMO_ITEMS.filter((i) => i.insuredValue > i.estimatedMarketValue).map((i) => ({
    ...i,
    difference: i.insuredValue - i.estimatedMarketValue,
    potentialMonthlySaving: Math.round(((i.insuredValue - i.estimatedMarketValue) / i.insuredValue) * 40),
  }))
}

export function attentionKpis() {
  const followUps = DEMO_CUSTOMERS.filter((c) => c.attention?.toLowerCase().includes('lead')).length + 10
  return {
    followUps: Math.max(followUps, 12),
    renewals: DEMO_RENEWALS.length + 3,
    openClaims: 5,
    approvals: 3,
  }
}

export type DemoQuote = {
  id: string
  customerId: string
  customerName: string
  product: string
  insurer: string
  monthlyPremium: number
  basicExcess: number
  status: 'draft' | 'offered' | 'accepted' | 'expired'
  expiresInDays: number
}

export const DEMO_QUOTES: DemoQuote[] = [
  {
    id: 'q-sipho-a',
    customerId: 'c-sipho',
    customerName: 'Sipho Dlamini',
    product: 'Private motor',
    insurer: 'African Sunset',
    monthlyPremium: 980,
    basicExcess: 4500,
    status: 'offered',
    expiresInDays: 0,
  },
  {
    id: 'q-sipho-b',
    customerId: 'c-sipho',
    customerName: 'Sipho Dlamini',
    product: 'Private motor',
    insurer: 'Coastal Shield',
    monthlyPremium: 1040,
    basicExcess: 3500,
    status: 'offered',
    expiresInDays: 0,
  },
  {
    id: 'q-mpho-a',
    customerId: 'c-mpho',
    customerName: 'Mpho Botha',
    product: 'Private motor',
    insurer: 'African Sunset',
    monthlyPremium: 1560,
    basicExcess: 6000,
    status: 'offered',
    expiresInDays: 18,
  },
  {
    id: 'q-mpho-b',
    customerId: 'c-mpho',
    customerName: 'Mpho Botha',
    product: 'Private motor',
    insurer: 'Highveld Mutual',
    monthlyPremium: 1490,
    basicExcess: 5000,
    status: 'draft',
    expiresInDays: 18,
  },
  {
    id: 'q-priya-renewal',
    customerId: 'c-priya',
    customerName: 'Priya Naidoo',
    product: 'Private motor renewal',
    insurer: 'African Sunset',
    monthlyPremium: 1380,
    basicExcess: 5500,
    status: 'offered',
    expiresInDays: 12,
  },
]
