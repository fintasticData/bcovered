import { QE246927_VEHICLE_LINE } from '@/data/qe/qe246927Reference'
import { shortInsurerName, plainUnquotedReason } from '@/lib/documents/qeQuoteMapping'
import { basicExcess, coverLabel, isQuoted, vehicleItem } from '@/lib/qe/sampleQuotes'
import type { QeMotorRequest, QeResult } from '@/lib/qe/types'
import type { AvaQuoteInline } from '../ava/services/qeViaAva'

const PERSONAL_RE =
  /\b\d{13}\b|(?:\+27|0)\d{9}\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

export type ProfileQuoteSource = AvaQuoteInline['mode']

export interface ProfileQuoteOfferPack {
  id: string
  insurerName: string
  monthlyPremium: number
  basicExcess: number
  quoted: boolean
  reason: string
}

export interface ProfileQuotePack {
  quotes: ProfileQuoteOfferPack[]
  requestID: number | null
  source: ProfileQuoteSource
  demo: boolean
  demoLabel: string
  vehicleSummary: string
}

export function redactPersonalText(value: string | null | undefined): string {
  return (value ?? '').replace(PERSONAL_RE, '[redacted]').trim()
}

export function demoLabelFor(source: ProfileQuoteSource): string {
  if (source === 'qe_reference') {
    return 'Labelled demo — reference pack, figures frozen at quotation time, not binding cover'
  }
  if (source === 'qe_sample') return 'Labelled demo — sample quotes, not binding cover'
  if (source === 'qe_test') return 'Labelled demo — QE test quotes, not binding cover'
  return 'Indicative live quotes. Personal details are hidden.'
}

/** Vehicle line only — never name, ID, phone, email or street. */
export function redactedVehicleSummary(
  request: Readonly<QeMotorRequest>,
  result: QeResult,
  vehicleSummary?: string | null,
): string {
  if (vehicleSummary?.trim()) return redactPersonalText(vehicleSummary)
  if (result.requestID === 246927) return QE246927_VEHICLE_LINE
  const vehicle = request.vehicles[0]
  const bits = [
    vehicle?.year ? String(vehicle.year) : null,
    vehicle?.cover ? coverLabel(vehicle.cover) : null,
    'Personal details hidden',
  ].filter(Boolean)
  return bits.join(' · ')
}

export function buildProfileQuotePack(inline: AvaQuoteInline): ProfileQuotePack {
  const quotes = (inline.result.quotes ?? []).map((quote) => {
    const item = vehicleItem(quote)
    const quoted = isQuoted(quote)
    const premium = item?.premium ?? quote.totalPremium ?? 0
    return {
      id: String(quote.quoteID || quote.insurerID),
      insurerName: redactPersonalText(shortInsurerName(quote.insurerName || `Insurer ${quote.insurerID}`)),
      monthlyPremium: quoted ? premium : 0,
      basicExcess: quoted ? (basicExcess(item)?.value ?? 0) : 0,
      quoted,
      reason: quoted ? '' : redactPersonalText(plainUnquotedReason(quote)),
    }
  })

  return {
    quotes,
    requestID: inline.requestID ?? inline.result.requestID ?? null,
    source: inline.mode,
    demo: inline.mode !== 'qe_live',
    demoLabel: demoLabelFor(inline.mode),
    vehicleSummary: redactedVehicleSummary(inline.request, inline.result, inline.vehicleSummary),
  }
}

export function packContainsPersonalInfo(pack: ProfileQuotePack, request: Readonly<QeMotorRequest>): boolean {
  const blob = JSON.stringify(pack).toLowerCase()
  const p = request.policyholder
  const needles = [p.idNumber, p.mobile, p.email, p.address.street, `${p.name} ${p.surname}`]
    .map((v) => (v ?? '').trim().toLowerCase())
    .filter((v) => v.length >= 5)
  return needles.some((n) => blob.includes(n))
}
