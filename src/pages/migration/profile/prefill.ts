import type { Answers as ProfileAnswers, CoverId } from './types'
import type { FormType } from '../forms/formSpec'

export const PREFILL_KEY = 'bc-profile-prefill'
export const QUEUE_KEY = 'bc-profile-quote-queue'
export const ANSWERS_KEY = 'bc-profile-answers'
export const CUSTOMER_KEY = 'bc-profile-customer'

export const COVER_FORM: Record<CoverId, { path: string; form: FormType }> = {
  vehicle: { path: '/car-insurance#quote-form', form: 'car' },
  contents: { path: '/home-contents-insurance#quote-form', form: 'home_contents' },
  building: { path: '/building-insurance#quote-form', form: 'building' },
}

export type PrefillPayload = {
  form: FormType
  answers: Record<string, string>
}

export function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  return { first: parts[0] ?? '', surname: parts.slice(1).join(' ') || parts[0] || '' }
}

/** Map saved profile answers onto the live website form field names. */
export function formAnswersFor(
  cover: CoverId,
  answers: ProfileAnswers,
  customer: { fullName: string; loginEmail: string },
): Record<string, string> {
  const { first, surname } = splitName(customer.fullName)
  if (cover === 'vehicle') {
    return clean({
      VehicleYear: answers.vehicleYear,
      Make: answers.vehicleMake,
      Model: answers.vehicleModel,
      Variant: answers.vehicleVariant,
      ClaimHistory: answers.yearsInsured,
      NCBHistory: answers.claimFree,
      Name: first,
      Surname: surname,
      Email: customer.loginEmail,
    })
  }
  const prefix = cover === 'contents' ? 'hc-' : 'bi-'
  const mapped: Record<string, string> = {
    [`${prefix}address`]: answers.address,
    [`${prefix}use`]: answers.use,
    [`${prefix}own`]: answers.ownership,
    [`${prefix}occ`]: answers.occupancy,
    [`${prefix}by`]: answers.occupiedBy,
    [`${prefix}Name`]: first,
    [`${prefix}Surname`]: surname,
    [`${prefix}Email`]: customer.loginEmail,
  }
  if (cover === 'contents') {
    mapped['hc-area'] = answers.areaType
    mapped['hc-near'] = answers.neighbours
    mapped['hc-beds'] = answers.bedrooms
  } else {
    mapped['bi-value'] = answers.buildingValue
  }
  return clean(mapped)
}

function clean(row: Record<string, string | undefined>) {
  return Object.fromEntries(Object.entries(row).filter(([, v]) => Boolean(v?.trim()))) as Record<string, string>
}

export function storePrefill(
  payload: PrefillPayload,
  queue: CoverId[] = [],
  source?: { answers: ProfileAnswers; customer: { fullName: string; loginEmail: string } },
) {
  try {
    sessionStorage.setItem(PREFILL_KEY, JSON.stringify(payload))
    sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
    if (source) {
      sessionStorage.setItem(ANSWERS_KEY, JSON.stringify(source.answers))
      sessionStorage.setItem(CUSTOMER_KEY, JSON.stringify(source.customer))
    }
  } catch {
    /* private mode */
  }
}

export function prefillForCover(cover: CoverId): PrefillPayload | null {
  try {
    const answers = JSON.parse(sessionStorage.getItem(ANSWERS_KEY) || '{}') as ProfileAnswers
    const customer = JSON.parse(sessionStorage.getItem(CUSTOMER_KEY) || '{}') as { fullName: string; loginEmail: string }
    if (!customer.loginEmail) return null
    return { form: COVER_FORM[cover].form, answers: formAnswersFor(cover, answers, customer) }
  } catch {
    return null
  }
}

export function readPrefill(form: FormType): Record<string, string> | null {
  try {
    const raw = sessionStorage.getItem(PREFILL_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PrefillPayload
    if (parsed.form !== form || !parsed.answers) return null
    return parsed.answers
  } catch {
    return null
  }
}

export function readQueue(): CoverId[] {
  try {
    const raw = sessionStorage.getItem(QUEUE_KEY)
    const parsed = raw ? (JSON.parse(raw) as CoverId[]) : []
    return Array.isArray(parsed) ? parsed.filter((c) => c === 'vehicle' || c === 'contents' || c === 'building') : []
  } catch {
    return []
  }
}

export function clearPrefill() {
  try {
    sessionStorage.removeItem(PREFILL_KEY)
    sessionStorage.removeItem(QUEUE_KEY)
    sessionStorage.removeItem(ANSWERS_KEY)
    sessionStorage.removeItem(CUSTOMER_KEY)
  } catch {
    /* ignore */
  }
}

export function nextQueuedForm(): { path: string; form: FormType; cover: CoverId } | null {
  const queue = readQueue()
  const cover = queue[0]
  if (!cover) return null
  return { ...COVER_FORM[cover], cover }
}

export function advanceQueue() {
  const queue = readQueue().slice(1)
  try {
    sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {
    /* ignore */
  }
  return queue
}
