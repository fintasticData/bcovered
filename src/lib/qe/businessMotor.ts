/**
 * QE Business Motor adapter shapes (External Quote API v0.2 draft §§5.2, 5.6, 5.8, A.2).
 * Live submissions stay gated — sample/preview only until partner contract + entitlement verified.
 *
 * Critical distinctions vs personal motor:
 * - Use businessVehicles (not vehicles)
 * - coverType A/B/C (not private cover "0")
 * - averageKms is a monthly distance BAND code — never an absolute odometer
 * - Do not omit trackingDeviceInstalled when unknown (hold instead)
 */

export const QE_BUSINESS_MOTOR_LIVE =
  (import.meta.env.VITE_QE_BUSINESS_MOTOR_LIVE ?? 'false') === 'true'

/** Documented band codes from the guide — verify interval boundaries with the provider option list. */
export const AVERAGE_KMS_BANDS = [
  { code: '4500', label: 'Up to ~4,500 km/month' },
  { code: '7500', label: '~7,500 km/month band' },
  { code: '10500', label: '~10,500 km/month band' },
  { code: '13501', label: 'Open-ended / 13,501+ band' },
] as const

export type AverageKmsBand = (typeof AVERAGE_KMS_BANDS)[number]['code']

/** Commercial cover types — do not reuse private motor "0". */
export const BUSINESS_COVER_TYPES = [
  { code: 'A', label: 'Comprehensive' },
  { code: 'B', label: 'Third party fire and theft' },
  { code: 'C', label: 'Third party only' },
] as const

export type BusinessCoverType = (typeof BUSINESS_COVER_TYPES)[number]['code']

export type QeBusinessCompany = {
  registeredName: string
  businessType: string
  registrationNumber?: string
}

export type QeBusinessPolicyholder = {
  name: string
  surname: string
  idNumber: string
  address: {
    postalCode: string
    suburb: string
    street?: string
  }
  company: QeBusinessCompany
  /** Representative SA ID — distinct from company registration number. */
  hasITCConsent: boolean
}

export type QeBusinessVehicle = {
  meadCode: string
  year: number
  coverType: BusinessCoverType
  averageKms?: AverageKmsBand
  use?: string
  vehicleType?: string
  weight?: number
  trackingDeviceInstalled?: boolean
  trackingDeviceCode?: string
  /** Source facts retained for reviewer — not always serialised to partner. */
  _source?: {
    odometerKm?: number
    odometerObservedAt?: string
    declaredAnnualKm?: number
    trackerStatus?: string
  }
}

export type QeBusinessMotorRequest = {
  hasITCConsent: boolean
  policyholder: QeBusinessPolicyholder
  businessVehicles: QeBusinessVehicle[]
}

export type BusinessMotorBuildResult =
  | { ok: true; request: QeBusinessMotorRequest; mode: 'sample' | 'qe_live' }
  | { ok: false; held: Array<{ vehicleId: string; reason: string }>; mode: 'sample' | 'qe_live' }

export type BusinessMotorVehicleInput = {
  id: string
  meadCode?: string
  year: number
  coverType?: BusinessCoverType
  averageKms?: AverageKmsBand
  trackerStatus?: string
  trackingDeviceInstalled?: boolean
  trackingDeviceCode?: string
  odometerKm?: number
  odometerObservedAt?: string
  declaredAnnualKm?: number
}

/**
 * Build a Business Motor payload. Unknown tracker → hold (never silent omit that asserts fitment).
 * Odometer never populates averageKms.
 */
export function buildBusinessMotorRequest(args: {
  policyholder: QeBusinessPolicyholder
  vehicles: BusinessMotorVehicleInput[]
}): BusinessMotorBuildResult {
  const mode = QE_BUSINESS_MOTOR_LIVE ? 'qe_live' : 'sample'
  const held: Array<{ vehicleId: string; reason: string }> = []
  const businessVehicles: QeBusinessVehicle[] = []

  for (const v of args.vehicles) {
    if (!v.meadCode || !/^\d{8}$/.test(v.meadCode)) {
      held.push({ vehicleId: v.id, reason: 'Missing or invalid M&M (meadCode)' })
      continue
    }
    if (!Number.isInteger(v.year) || v.year < 1980) {
      held.push({ vehicleId: v.id, reason: 'Invalid model year' })
      continue
    }
    if (v.trackerStatus === 'unknown' && v.trackingDeviceInstalled === undefined) {
      held.push({
        vehicleId: v.id,
        reason: 'Tracker unknown — hold so omission cannot silently assert fitment',
      })
      continue
    }
    if (!v.averageKms) {
      held.push({
        vehicleId: v.id,
        reason: 'averageKms monthly band not confirmed (odometer is not a band)',
      })
      continue
    }

    businessVehicles.push({
      meadCode: v.meadCode,
      year: v.year,
      coverType: v.coverType ?? 'A',
      averageKms: v.averageKms,
      trackingDeviceInstalled: v.trackingDeviceInstalled ?? false,
      trackingDeviceCode: v.trackingDeviceCode,
      _source: {
        odometerKm: v.odometerKm,
        odometerObservedAt: v.odometerObservedAt,
        declaredAnnualKm: v.declaredAnnualKm,
        trackerStatus: v.trackerStatus,
      },
    })
  }

  if (!businessVehicles.length) {
    return { ok: false, held, mode }
  }

  return {
    ok: true,
    mode,
    request: {
      hasITCConsent: args.policyholder.hasITCConsent,
      policyholder: args.policyholder,
      businessVehicles,
    },
  }
}

/** Propose a monthly band from declared annual km — still requires user confirmation. */
export function proposeAverageKmsFromAnnual(annualKm: number): AverageKmsBand | null {
  const monthly = annualKm / 12
  if (monthly <= 4500) return '4500'
  if (monthly <= 7500) return '7500'
  if (monthly <= 10500) return '10500'
  return '13501'
}
