import { daysBetween } from './quoteEngine'
import { speciesInfo } from '../content'
import type { ExcessRule, Pet, PetPolicy } from '../types'

export function rand(n: number | null | undefined, empty = '—') {
  if (n == null || !Number.isFinite(Number(n))) return empty
  const v = Number(n)
  const [whole, cents] = Math.abs(v).toFixed(Number.isInteger(v) ? 0 : 2).split('.')
  return `${v < 0 ? '-' : ''}R${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${cents ? `.${cents}` : ''}`
}

export function dateLabel(iso: string | null | undefined, empty = '—') {
  if (!iso) return empty
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  if (Number.isNaN(d.getTime())) return empty
  return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function todayIso(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function ageLabel(dob: string | null | undefined) {
  if (!dob) return 'Age unknown'
  const days = daysBetween(dob)
  if (days < 0) return 'Age unknown'
  if (days < 60) return `${Math.max(1, Math.floor(days / 7))} weeks`
  const months = Math.floor(days / 30.44)
  if (months < 24) return `${months} months`
  return `${Math.floor(days / 365.25)} years`
}

export function humanise(s: string | null | undefined) {
  if (!s) return '—'
  const t = s.replace(/_/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function excessLabel(rule: ExcessRule | null | undefined) {
  if (!rule) return '—'
  return rule.kind === 'percent' ? `${rule.pct}% (min ${rand(rule.minimum)})` : rand(rule.amount)
}

export function waitingLabel(days: number | null | undefined) {
  if (days == null) return '—'
  if (days === 0) return 'None'
  return days === 1 ? '1 day' : `${days} days`
}

export function petSummary(pet: Pick<Pet, 'species' | 'species_detail' | 'breed' | 'date_of_birth'>) {
  const kind = pet.breed || pet.species_detail || humanise(speciesInfo(pet.species).singular)
  return `${kind} · ${ageLabel(pet.date_of_birth)}`
}

export function isActive(policy: PetPolicy | null | undefined) {
  return policy?.status === 'in_force' || policy?.status === 'reinstated'
}
export function isPending(policy: PetPolicy | null | undefined) {
  return Boolean(policy && ['application_submitted', 'underwriting', 'accepted', 'proposed'].includes(policy.status))
}

export function coverStatus(pet: Pet): { label: string; tone: 'success' | 'attention' | 'info' | 'inactive' } {
  if (isActive(pet.policy)) return { label: 'Insured', tone: 'success' }
  if (isPending(pet.policy)) return { label: 'Application pending', tone: 'attention' }
  if (pet.quotes.some((q) => q.status === 'offers_ready')) return { label: 'Quotes ready', tone: 'info' }
  if (pet.quotes.some((q) => q.status === 'with_broker')) return { label: 'With broker', tone: 'info' }
  return { label: 'Not insured', tone: 'inactive' }
}

/** Latest due date per vaccine, soonest first. */
export function upcomingVaccinations(pet: Pet) {
  const latest = new Map<string, Pet['vaccinations'][number]>()
  for (const v of pet.vaccinations) {
    if (!v.next_due_on) continue
    const k = v.vaccine.toLowerCase()
    const cur = latest.get(k)
    if (!cur || v.next_due_on > cur.next_due_on!) latest.set(k, v)
  }
  return [...latest.values()].sort((a, b) => a.next_due_on!.localeCompare(b.next_due_on!))
}

export function nextVaccination(pet: Pet) {
  return upcomingVaccinations(pet)[0] ?? null
}

export type Outstanding = { id: string; label: string; tab: string }

export function outstandingActions(pet: Pet): Outstanding[] {
  const out: Outstanding[] = []
  for (const t of pet.tasks) if (t.audience === 'customer') out.push({ id: t.id, label: t.title, tab: 'documents' })
  for (const c of pet.claims) {
    if (c.evidence.some((e) => e.status === 'outstanding')) out.push({ id: c.id, label: `Upload documents for claim ${c.reference}`, tab: 'claims' })
  }
  for (const v of upcomingVaccinations(pet)) {
    const d = daysBetween(v.next_due_on!)
    if (d >= -30) out.push({ id: v.id, label: `${v.vaccine} ${d > 0 ? 'overdue' : 'due soon'}`, tab: 'vaccinations' })
  }
  const open = pet.quotes.find((q) => q.status === 'offers_ready')
  if (open && !isActive(pet.policy)) out.push({ id: open.id, label: 'Review your quotes', tab: 'quotes' })
  return out
}
