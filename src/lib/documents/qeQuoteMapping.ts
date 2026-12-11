import { basicExcess, coverLabel, isQuoted, vehicleItem } from '@/lib/qe/sampleQuotes'
import type { QeExcess, QeInsurerQuote, QeMotorRequest, QeQuotedItem, QeResult } from '@/lib/qe/types'
import { resolveInsurerLogoUrl } from './insurerLogos'

/** B-Covered letterhead — FSP left empty until brokerage profile supplies it (never invent). */
export const DEFAULT_QE_QUOTE_LETTERHEAD = {
  legalName: 'B-Covered (PTY) LTD t/a BCovered',
  registration: '2017/419904/07',
  vatNumber: '9093646231',
  fspNumber: '',
  telephone: '722447645',
  email: 'lemark@bcovered.co.za',
  address: '2nd floor 3 Dorethea Street, Annlin Pretoria',
} as const

export type QeQuoteLetterhead = {
  legalName: string
  registration?: string | null
  vatNumber?: string | null
  fspNumber?: string | null
  telephone?: string | null
  email?: string | null
  address?: string | null
}

/** Match QE pack money: `R531.42` / `R6 600.00` (currency with amount, space thousands). */
export function formatQuoteRand(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return 'Not supplied'
  const negative = n < 0
  const [int, dec] = Math.abs(n).toFixed(2).split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${negative ? '-' : ''}R${grouped}.${dec}`
}

export function sasriaFromItem(item: QeQuotedItem | undefined): number | null {
  if (!item?.breakdown?.length) return null
  const hit = item.breakdown.find((b) => /sasria/i.test(b.name))
  return hit ? hit.value : null
}

export function feesTotal(quote: QeInsurerQuote): number | null {
  const fees = quote.fees
  if (!Array.isArray(fees) || !fees.length) return null
  let sum = 0
  let found = false
  for (const fee of fees) {
    if (fee && typeof fee === 'object' && 'value' in fee && typeof (fee as { value: unknown }).value === 'number') {
      sum += (fee as { value: number }).value
      found = true
    } else if (typeof fee === 'number') {
      sum += fee
      found = true
    }
  }
  return found ? sum : null
}

export function insurerMessages(quote: QeInsurerQuote): string[] {
  return [...(quote.message ? [quote.message] : []), ...quote.messages.map((m) => m.message)].filter(Boolean)
}

export function itemMessages(quote: QeInsurerQuote): string[] {
  return vehicleItem(quote)?.messages.map((m) => m.message).filter(Boolean) ?? []
}

/** Customer-facing reason from item/insurer messages (no jargon codes when a plain sentence exists). */
export function plainUnquotedReason(quote: QeInsurerQuote): string {
  const raw = [...itemMessages(quote), ...insurerMessages(quote)].find((m) => m.trim())
  if (!raw) return 'This insurer did not provide a quote for this vehicle.'
  if (/active policy.*same brand/i.test(raw)) {
    return 'Auto & General reported an active policy with the same brand.'
  }
  return raw.replace(/^QR\d+:\s*/i, '').replace(/^SR\d+[A-Z]?:\s*/i, '').trim()
}

export function shortInsurerName(name: string): string {
  return name.replace(/\s*-\s*Personal\s*$/i, '').trim()
}

export type OfferOutcome = 'quoted' | 'no_quote' | 'declined' | 'review'

export type ExcessLine = { name: string; description: string; value: number | null; kind: 'basic' | 'additional' | 'other' }

export type QuotedOfferView = {
  kind: 'quoted'
  quoteID: number
  insurerID: number
  insurerName: string
  displayName: string
  insurerReference: string
  /** QE insurerImage URL when supplied; empty string means use initials fallback. */
  insurerImage: string
  monthlyPremium: number
  /** monthlyPremium * 12 — illustrative, unchanged premiums assumed. */
  annualisedPremium: number
  vehiclePremium: number
  basicExcess: number | null
  excessLines: ExcessLine[]
  sasria: number | null
  fees: number | null
  quoteDate: string | null
  quoteExpires: string | null
  hasExpired: boolean
  superseded: boolean
  selectable: boolean
  lowestPremium: boolean
  /** 0–100 relative to highest priced offer on this comparison. */
  premiumBarPct: number
  /** Monthly premium minus lowest priced offer (0 for the lowest). */
  premiumDeltaFromLowest: number
  messages: string[]
}

export type UnquotedOfferView = {
  kind: 'unquoted'
  quoteID: number
  insurerID: number
  insurerName: string
  displayName: string
  insurerReference: string
  insurerImage: string
  outcome: OfferOutcome
  reason: string
  selectable: false
  messages: string[]
}

export type QuoteReportSectionKey =
  | 'executive_summary'
  | 'premium_comparison'
  | 'asset_details'
  | 'insurer_offers'
  | 'insights'
  | 'broker_contact'
  | 'disclosures'

export type QuotePresentationMetrics = {
  lowestMonthlyPremium: number | null
  lowestQuotedExcess: number | null
  availableOffersLabel: string
  pricedCount: number
  unquotedCount: number
}

export type OfferView = QuotedOfferView | UnquotedOfferView

export type DetailField = { label: string; value: string; group: 'vehicle' | 'use' | 'parking' | 'driver' | 'options' | 'policyholder' }

export type QuotePresentation = {
  requestID: number
  reference: string
  customerDisplayName: string
  quoteDateLabel: string
  vehicleSummary: string
  headline: string
  subheadline: string
  /** True when an insured rand amount was supplied (never invent). */
  insuredAmount: number | null
  askedFields: DetailField[]
  policyholderPublic: DetailField[]
  priced: QuotedOfferView[]
  unquoted: UnquotedOfferView[]
  metrics: QuotePresentationMetrics
  /** Same as priced[].premiumBarPct, keyed for chart helpers. */
  premiumBars: Array<{ quoteID: number; displayName: string; pct: number; monthlyPremium: number }>
  comparisonHint: string | null
  lowestPremiumLabel: string | null
  nextStep: string
  coverStartsNote: string
  excessExplainer: string
  /** Internal only — never render on customer documents. */
  brokerMissing: string[]
  /** Default section visibility for pack builders (disclosures always required). */
  sections: Record<QuoteReportSectionKey, boolean>
}

function classifyExcess(x: QeExcess): ExcessLine['kind'] {
  const n = `${x.name} ${x.description}`.toLowerCase()
  if (/basic/.test(n)) return 'basic'
  if (/additional|percentage|minimum|event/.test(n)) return 'additional'
  return 'other'
}

function excessLinesOf(item: QeQuotedItem | undefined): ExcessLine[] {
  if (!item?.excess?.length) return []
  return item.excess.map((x) => ({
    name: x.name,
    description: x.description,
    value: typeof x.value === 'number' ? x.value : null,
    kind: classifyExcess(x),
  }))
}

function unquotedBase(
  quote: QeInsurerQuote,
  displayName: string,
  outcome: OfferOutcome,
  reason: string,
  messages: string[],
): UnquotedOfferView {
  return {
    kind: 'unquoted',
    quoteID: quote.quoteID,
    insurerID: quote.insurerID,
    insurerName: quote.insurerName,
    displayName,
    insurerReference: quote.insurerReference,
    insurerImage: resolveInsurerLogoUrl(displayName, quote.insurerImage),
    outcome,
    reason,
    selectable: false,
    messages,
  }
}

/** A priced option requires a Quoted item and coherent insurer result — not hasQuote/total alone. */
export function classifyOffer(quote: QeInsurerQuote): OfferView {
  const item = vehicleItem(quote)
  const itemStatus = item?.status
  const messages = [...itemMessages(quote), ...insurerMessages(quote)]
  const displayName = shortInsurerName(quote.insurerName)

  if (itemStatus === 'Declined') {
    return unquotedBase(quote, displayName, 'declined', plainUnquotedReason(quote), messages)
  }

  const quotedItem = isQuoted(quote)
  if (!quotedItem) {
    return unquotedBase(quote, displayName, 'no_quote', plainUnquotedReason(quote), messages)
  }

  // Quoted item with unexplained zero total → broker review (exclude from ranking/selection)
  if (quote.totalPremium === 0 && (item?.premium ?? 0) === 0) {
    return unquotedBase(
      quote,
      displayName,
      'review',
      'Quoted item returned with an unexplained zero premium — broker review required.',
      messages,
    )
  }

  const basic = basicExcess(item)
  const expired = quote.hasExpired || quote.superseded
  return {
    kind: 'quoted',
    quoteID: quote.quoteID,
    insurerID: quote.insurerID,
    insurerName: quote.insurerName,
    displayName,
    insurerReference: quote.insurerReference,
    insurerImage: resolveInsurerLogoUrl(displayName, quote.insurerImage),
    monthlyPremium: quote.totalPremium,
    annualisedPremium: Math.round(quote.totalPremium * 12 * 100) / 100,
    vehiclePremium: item?.premium ?? quote.totalPremium,
    basicExcess: basic?.value ?? null,
    excessLines: excessLinesOf(item),
    sasria: sasriaFromItem(item),
    fees: feesTotal(quote),
    quoteDate: quote.quoteDate,
    quoteExpires: quote.quoteExpires,
    hasExpired: quote.hasExpired,
    premiumBarPct: 0,
    premiumDeltaFromLowest: 0,
    superseded: quote.superseded,
    selectable: !expired,
    lowestPremium: false,
    messages,
  }
}

export function vehicleSummaryLine(request: Readonly<QeMotorRequest>, portalLabel?: string): string {
  if (portalLabel?.trim()) return portalLabel.trim()
  const v = request.vehicles[0]
  if (!v) return 'Vehicle'
  const bits = [
    String(v.year),
    `M&M ${v.meadCode}`,
    coverLabel(v.cover),
    v.use ?? 'Private use',
    v.valueType ? `${v.valueType} value basis` : null,
  ].filter(Boolean)
  return bits.join(' · ')
}

function askedFields(request: Readonly<QeMotorRequest>): DetailField[] {
  const v = request.vehicles[0]
  const p = request.policyholder
  const fields: DetailField[] = []
  if (!v) return fields
  fields.push({ label: 'Vehicle', value: `${v.year} · M&M ${v.meadCode}${v.colour ? ` · ${v.colour}` : ''}`, group: 'vehicle' })
  fields.push({ label: 'Cover requested', value: coverLabel(v.cover), group: 'vehicle' })
  fields.push({ label: 'Use', value: v.use ?? 'Private Use', group: 'use' })
  if (v.valueType) fields.push({ label: 'Value basis', value: v.valueType, group: 'use' })
  if (v.financed === false) fields.push({ label: 'Financed', value: 'No', group: 'use' })

  const day = v.daytimeParking
  const night = v.overnightParking
  if (day && night && day === night) {
    fields.push({ label: 'Parking (day & night)', value: day, group: 'parking' })
  } else {
    if (day) fields.push({ label: 'Daytime parking', value: day, group: 'parking' })
    if (night) fields.push({ label: 'Overnight parking', value: night, group: 'parking' })
  }
  const parkAddr = v.nightAddress ?? p.address
  fields.push({
    label: 'Parking suburb',
    value: [parkAddr.suburb, parkAddr.postalCode].filter(Boolean).join(' '),
    group: 'parking',
  })

  fields.push({ label: 'Regular driver', value: `${p.name} ${p.surname}`, group: 'driver' })
  if (p.licence?.code) fields.push({ label: 'Licence', value: `Code B (QE code ${p.licence.code})`, group: 'driver' })
  if (p.noClaim) {
    fields.push({
      label: 'No-claim / years insured',
      value: `${p.noClaim.noClaimYears ?? '–'} / ${p.noClaim.insuredYears ?? '–'}`,
      group: 'driver',
    })
  }

  if (v.hailCover === true) fields.push({ label: 'Hail cover requested', value: 'Yes', group: 'options' })
  if (v.windscreenCover === true) fields.push({ label: 'Windscreen cover requested', value: 'Yes', group: 'options' })
  if (v.carHire) fields.push({ label: 'Car hire requested', value: v.carHire, group: 'options' })
  if (v.excessOptions) fields.push({ label: 'Excess option', value: v.excessOptions, group: 'options' })
  return fields
}

function policyholderPublic(request: Readonly<QeMotorRequest>): DetailField[] {
  const p = request.policyholder
  // POPI: never show ID digits on customer/broker comparison surfaces. ITC uses ID server-side only.
  const initial = p.name?.trim()?.[0]
  const surname = p.surname?.trim()
  const displayName =
    initial && surname ? `${initial}. ${surname}` : surname || (initial ? `${initial}.` : 'On file')
  return [
    { label: 'Client', value: displayName, group: 'policyholder' },
    { label: 'ID / ITC', value: p.idNumber?.trim() ? 'Verified for quote (not shown)' : 'Not provided', group: 'policyholder' },
    { label: 'Suburb', value: p.address.suburb, group: 'policyholder' },
  ]
}

function comparisonHint(priced: QuotedOfferView[]): string | null {
  if (priced.length < 2) return null
  const [lowest, second] = priced
  if (lowest.basicExcess == null || second.basicExcess == null) return null
  const premDiff = second.monthlyPremium - lowest.monthlyPremium
  const excessDiff = lowest.basicExcess - second.basicExcess
  if (premDiff <= 0) return null
  const excessPart =
    excessDiff > 0
      ? ` and lists a vehicle excess ${formatQuoteRand(excessDiff)} lower`
      : excessDiff < 0
        ? ` and lists a vehicle excess ${formatQuoteRand(Math.abs(excessDiff))} higher`
        : ''
  return `${second.displayName} costs ${formatQuoteRand(premDiff)} more per month than ${lowest.displayName}${excessPart}.`
}

export function letterheadGaps(letterhead: QeQuoteLetterhead): string[] {
  const gaps: string[] = []
  if (!letterhead.fspNumber?.trim()) gaps.push('FSP number is not configured on the brokerage profile')
  if (!letterhead.telephone?.trim()) gaps.push('Broker telephone is missing')
  if (!letterhead.email?.trim()) gaps.push('Broker email is missing')
  return gaps
}

export function buildQuotePresentation(input: {
  request: Readonly<QeMotorRequest>
  result: Readonly<QeResult>
  letterhead?: Partial<QeQuoteLetterhead> | null
  quoteDate?: Date | string | null
  vehicleSummaryOverride?: string | null
  insuredAmount?: number | null
}): QuotePresentation {
  const letterhead: QeQuoteLetterhead = { ...DEFAULT_QE_QUOTE_LETTERHEAD, ...input.letterhead }
  const offers = (input.result.quotes ?? []).map(classifyOffer)
  const priced = offers
    .filter((o): o is QuotedOfferView => o.kind === 'quoted' && o.selectable)
    .sort((a, b) => a.monthlyPremium - b.monthlyPremium)
  const maxPremium = priced.reduce((m, p) => Math.max(m, p.monthlyPremium), 0)
  const lowestPremium = priced[0]?.monthlyPremium ?? 0
  if (priced[0]) {
    for (const p of priced) {
      p.lowestPremium = p.monthlyPremium === priced[0].monthlyPremium
      p.premiumBarPct = maxPremium > 0 ? Math.round((p.monthlyPremium / maxPremium) * 100) : 0
      p.premiumDeltaFromLowest = Math.round((p.monthlyPremium - lowestPremium) * 100) / 100
    }
  }
  const unquoted = offers.filter((o): o is UnquotedOfferView => o.kind === 'unquoted')

  const ref = `QE${input.result.requestID}`
  const dateSrc =
    input.quoteDate ??
    input.result.quotes?.find((q) => q.quoteDate)?.quoteDate ??
    null
  const quoteDateLabel =
    typeof dateSrc === 'string'
      ? new Date(dateSrc).toLocaleString('en-ZA', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      : dateSrc instanceof Date
        ? dateSrc.toLocaleString('en-ZA', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
        : 'Date not supplied'

  const tel = letterhead.telephone?.trim()
  const email = letterhead.email?.trim()
  const contactBits = [tel ? `Tel ${tel}` : null, email ? `Email ${email}` : null].filter(Boolean).join(' · ')

  const excesses = priced.map((p) => p.basicExcess).filter((x): x is number => x != null)
  const totalInsurers = priced.length + unquoted.length

  return {
    requestID: input.result.requestID,
    reference: ref,
    customerDisplayName: `${input.request.policyholder.name} ${input.request.policyholder.surname}`.trim(),
    quoteDateLabel,
    vehicleSummary: vehicleSummaryLine(input.request, input.vehicleSummaryOverride ?? undefined),
    headline: 'Your car. Your cover. Your choice.',
    subheadline: 'Personalised motor insurance comparison',
    insuredAmount: input.insuredAmount ?? null,
    askedFields: askedFields(input.request),
    policyholderPublic: policyholderPublic(input.request),
    priced,
    unquoted,
    metrics: {
      lowestMonthlyPremium: priced[0]?.monthlyPremium ?? null,
      lowestQuotedExcess: excesses.length ? Math.min(...excesses) : null,
      availableOffersLabel: totalInsurers ? `${priced.length} of ${totalInsurers}` : '0',
      pricedCount: priced.length,
      unquotedCount: unquoted.length,
    },
    premiumBars: priced.map((p) => ({
      quoteID: p.quoteID,
      displayName: p.displayName,
      pct: p.premiumBarPct,
      monthlyPremium: p.monthlyPremium,
    })),
    comparisonHint: comparisonHint(priced),
    lowestPremiumLabel: priced[0] ? `Lowest monthly premium: ${priced[0].displayName}` : null,
    nextStep: `To proceed, tell your broker which insurer you prefer and quote reference ${ref}.${contactBits ? ` ${contactBits}.` : ''}`,
    coverStartsNote:
      'Cover starts only after the insurer accepts your application. The inception date appears on your policy document.',
    excessExplainer: 'An excess is the amount you may have to pay towards a claim. Additional or event-specific excesses are listed under each insurer.',
    brokerMissing: letterheadGaps(letterhead),
    sections: {
      executive_summary: true,
      premium_comparison: true,
      asset_details: true,
      insurer_offers: true,
      insights: true,
      broker_contact: true,
      disclosures: true,
    },
  }
}

/** @deprecated Prefer buildQuotePresentation — kept for transitional callers. */
export type QeQuoteComparisonRow = {
  quoteID: number
  insurerName: string
  quoted: boolean
  riskPremium: number
  excess: number | null
  sasria: number | null
  vehiclePremium: number
  fees: number
  total: number | null
  messages: string[]
  vehicleLabel: string
}

export function vehicleDisplayLabel(request: Readonly<QeMotorRequest>): string {
  return vehicleSummaryLine(request)
}

export function buildComparisonRows(request: Readonly<QeMotorRequest>, result: Readonly<QeResult>): QeQuoteComparisonRow[] {
  const presentation = buildQuotePresentation({ request, result })
  const vehicleLabel = presentation.vehicleSummary
  return [
    ...presentation.priced.map((p) => ({
      quoteID: p.quoteID,
      insurerName: p.insurerName,
      quoted: true,
      riskPremium: p.vehiclePremium,
      excess: p.basicExcess,
      sasria: p.sasria,
      vehiclePremium: p.vehiclePremium,
      fees: p.fees ?? 0,
      total: p.monthlyPremium,
      messages: p.messages,
      vehicleLabel,
    })),
    ...presentation.unquoted.map((u) => ({
      quoteID: u.quoteID,
      insurerName: u.insurerName,
      quoted: false,
      riskPremium: 0,
      excess: null,
      sasria: null,
      vehiclePremium: 0,
      fees: 0,
      total: null,
      messages: [u.reason, ...u.messages],
      vehicleLabel,
    })),
  ]
}

export function providedInfoLines(request: Readonly<QeMotorRequest>): string[] {
  return askedFields(request).map((f) => `${f.label}: ${f.value}`)
}

export const QUOTE_PACK_DISCLAIMERS = [
  'Cover starts only after the insurer accepts your application. The inception date appears on your policy document.',
  'Your entire insurance quote, including the estimated premium and the prospective terms of coverage, is tentative and subject to change based on underwriting criteria. If a quote and a policy differ, the policy governs.',
  'Actual premiums and terms are confirmed only after you submit an application that the insurer accepts. The insurer may verify information from lawful sources.',
] as const

export const STATUTORY_NOTICE_PARAGRAPHS = [
  'STATUTORY NOTICE TO SHORT-TERM INSURANCE POLICY HOLDERS',
  'IMPORTANT - PLEASE READ CAREFULLY',
  'DISCLOSURE AND OTHER LEGAL REQUIREMENTS',
  'This notice does not form part of your insurance contract. For the complete nature and extent of benefits, please refer to the policy document. For any monetary obligations, premium payment obligations, manner and frequency thereof, and the consequences of non-payment of premium, please refer to the policy document. For details regarding brokerages, remuneration, commission, fees and incentives paid to the FSP (if any) and who pays it, please refer to the policy document. For details of special conditions, exclusions, excesses or restrictions, please refer to the policy document. For a detailed claims procedure, please refer to the policy document.',
  'As a short-term insurance policy holder, or prospective policy holder, you have the right to the following information;',
  'About the intermediary (Insurance broker): Name, physical address, postal address and telephone number; legal status and any interest in the insurer; whether or not in possession of professional indemnity insurance; details of how to institute a claim; Rand amount for fees and commission payable; written mandate to act on behalf of insurer.',
  'About the insurer: Name, physical address, postal address and telephone numbers; telephone number of compliance department of the insurer; details of how to institute a claim and/or complaint; type of policy involved; extent of premium obligations you assume as policyholder.',
  'Other matters of importance: You must be informed of any material changes to the information referred to above. If information was given orally, it must be confirmed in writing within 30 days. If any complaint to the intermediary or insurer is not resolved to your satisfaction, you may submit the complaint to the Registrar of Short-term insurance.',
  'If premium is paid by debit order: It may only be in favour of one person and may not be transferred without your approval; and the insurer must inform you at least 30 days before the cancellation thereof, in writing, of its intention to cancel such a debit order.',
  'The insurer and not the intermediary must give reasons for repudiating your claim. Your insurer may not cancel your insurance merely by informing your intermediary. There is an obligation to make sure that the notice has been sent to you. You are entitled to a copy of the policy free of charge.',
  'Warning: Do not sign any blank or partially completed application form. Complete all forms in ink. Keep all documents handed to you. Keep notes of what is said to you. Do not be pressured to buy the product. Incorrect or non-disclosure of relevant facts by you may influence an insurer on any claims arising from your contract of insurance.',
] as const
