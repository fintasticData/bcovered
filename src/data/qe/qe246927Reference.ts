import type { QeInsurerQuote, QeMotorRequest, QeQuotedItem, QeResult } from '@/lib/qe/types'
import { deepFreeze } from './freeze'

/** Synthetic anonymised customer for DoD / screenshots — figures match QE246927 at quotation time. */
export const QE246927_REQUEST: Readonly<QeMotorRequest> = deepFreeze({
  hasITCConsent: true,
  source: 'ExternalAPI',
  policyholder: {
    name: 'Aisha',
    surname: 'Reference',
    idNumber: '9107160028084',
    mobile: '0810000000',
    email: 'aisha.reference@example.com',
    address: {
      street: '1 Example Crescent',
      suburb: 'Greenstone Hill',
      postalCode: '1609',
    },
    licence: { code: '3', issueDate: '15 Feb 2010' },
    noClaim: { noClaimYears: 5, insuredYears: 13 },
  },
  vehicles: [
    {
      meadCode: '32105040',
      year: 2013,
      colour: 'White',
      cover: '0',
      use: 'Private Use',
      daytimeParking: 'Access Controlled Area',
      overnightParking: 'Access Controlled Area',
      valueType: 'Retail',
      hailCover: true,
      windscreenCover: true,
      carHire: 'No Car Hire',
      excessOptions: 'Basic',
      financed: false,
      nightAddress: { street: '1 Example Crescent', suburb: 'Greenstone Hill', postalCode: '1609' },
      dayAddress: { street: '1 Example Crescent', suburb: 'Greenstone Hill', postalCode: '1609' },
    },
  ],
})

const basic = (value: number) => [{ name: 'Basic', description: 'Basic excess', value }]

function vehicleItem(
  quoteItemID: number,
  quoted: { premium: number; excess: number; sasria: number } | null,
  messages: Array<{ message: string }> = [],
): QeQuotedItem {
  return {
    quoteItemID,
    name: 'Vehicle',
    index: 1,
    premium: quoted?.premium ?? 0,
    statusID: quoted ? 2 : 1,
    status: quoted ? 'Quoted' : 'No Quote',
    breakdown: quoted ? [{ name: 'Sasria', value: quoted.sasria }] : [],
    valueAddedProducts: [],
    messages: messages.map((m, i) => ({
      messageTypeID: 196000 + i,
      messageTypeName: 'QuoteItem',
      message: m.message,
    })),
    excess: quoted ? basic(quoted.excess) : [],
  }
}

function insurer(fields: {
  insurerID: number
  insurerName: string
  insurerReference: string
  quoteID: number
  item: QeQuotedItem
  totalPremium: number
  fees?: Array<{ name: string; value: number }>
}): QeInsurerQuote {
  const hasQuote = fields.item.status === 'Quoted'
  return {
    status: 'Complete',
    statusID: 3,
    selectedID: 0,
    superseded: false,
    submitDate: '2026-12-09T21:24:00',
    selectedCode: null,
    contactId: '',
    message: '',
    insurerID: fields.insurerID,
    insurerParentID: 0,
    insurerName: fields.insurerName,
    insurerReference: fields.insurerReference,
    insurerImage: '',
    validDays: hasQuote ? 30 : 0,
    requestID: 246927,
    quoteID: fields.quoteID,
    hasExpired: false,
    hasQuote: true,
    quoteDate: '2026-12-09T21:24:00',
    quoteExpires: hasQuote ? '2027-01-08T21:24:00' : null,
    totalPremium: fields.totalPremium,
    vapPremium: 0,
    vaP3PPremium: 0,
    items: [fields.item],
    fees: fields.fees ?? [{ name: 'Broker fee', value: 0 }],
    valueAddedProducts: [],
    messages: [{ messageTypeID: 1, messageTypeName: 'Details', message: 'Premium and Excess may differ for certain events.' }],
    history: [],
  }
}

/**
 * Reference snapshot for QE246927 (9 Dec 2026 21:24).
 * Figures are frozen at quotation time — not a claim that offers remain valid today.
 * Auto & General: hasQuote true, totalPremium 0, item No Quote (Appendix B.3 pattern).
 */
export const QE246927_RESULT: Readonly<QeResult> = deepFreeze({
  requestID: 246927,
  status: 'Complete',
  requestStatus: 'Open',
  isComplete: true,
  expectedInsurers: 5,
  completedInsurers: 5,
  elapsedSeconds: 12,
  estimatedSecondsRemaining: null,
  quotes: [
    insurer({
      insurerID: 1,
      insurerName: 'Auto & General - Personal',
      insurerReference: 'AG-REF-NQ',
      quoteID: 408220,
      totalPremium: 0,
      item: vehicleItem(135580, null, [
        { message: 'Active Policy (Same Brand) For AUTO & GENERAL INSURANCE' },
      ]),
    }),
    insurer({
      insurerID: 2,
      insurerName: 'Budget - Personal',
      insurerReference: 'BUD-REF-531',
      quoteID: 408221,
      totalPremium: 531.42,
      item: vehicleItem(135581, { premium: 531.42, excess: 6600, sasria: 2.62 }),
    }),
    insurer({
      insurerID: 3,
      insurerName: 'Dial Direct - Personal',
      insurerReference: 'DD-REF-554',
      quoteID: 408222,
      totalPremium: 554.45,
      item: vehicleItem(135582, { premium: 554.45, excess: 6350, sasria: 2.62 }),
    }),
    insurer({
      insurerID: 4,
      insurerName: 'First for Women - Personal',
      insurerReference: 'FFW-REF-573',
      quoteID: 408223,
      totalPremium: 573.81,
      item: vehicleItem(135583, { premium: 573.81, excess: 6350, sasria: 2.62 }),
    }),
    insurer({
      insurerID: 5,
      insurerName: 'Virseker - Personal',
      insurerReference: 'VIR-REF-591',
      quoteID: 408224,
      totalPremium: 591.48,
      item: vehicleItem(135584, { premium: 591.48, excess: 6350, sasria: 2.62 }),
    }),
  ],
})

/** Display name for vehicle line on comparison (portal-style). */
export const QE246927_VEHICLE_LINE =
  '2013 Kia Picanto 1.0 LX auto · Comprehensive · Private use · Retail value basis.'
