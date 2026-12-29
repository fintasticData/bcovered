import type { Answers } from '../lib/websiteApi'
import type { Field } from './formSpec'

export const EMAIL = /^\S+@\S+\.\S{2,}$/
export const isPhone = (v: string) => /^(\+27|0)\d{9}$/.test(v.replace(/[\s()-]/g, ''))

export function validSaid(s: string) {
  if (!/^\d{13}$/.test(s)) return false
  let total = 0
  for (let i = 0; i < 13; i++) {
    let n = Number(s[12 - i])
    if (i % 2 && (n *= 2) > 9) n -= 9
    total += n
  }
  return total % 10 === 0
}

export function isoYears(offset: number, now = new Date()) {
  const y = now.getFullYear() + offset
  const m = now.getMonth()
  const d = Math.min(now.getDate(), new Date(y, m + 1, 0).getDate())
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function dateRange(name: string): { min?: string; max?: string } {
  if (name === 'LicenseDate') return { min: isoYears(-100), max: isoYears(0) }
  if (name === 'LicenseExpiry') return { min: isoYears(0), max: isoYears(5) }
  return {}
}

export const yearsIn = (v: unknown) => (typeof v === 'string' ? parseInt(v, 10) || 0 : 0)

export function problem(f: Field, answers: Answers): string {
  const raw = answers[f.name]
  if (f.kind === 'checks') return ''
  const v = typeof raw === 'string' ? raw.trim() : ''
  const n = f.label
  if (!v) {
    if (!f.required) return ''
    if (f.kind === 'select' || f.kind === 'radio') return `Choose an option for “${n}”.`
    return `Enter your ${n.toLowerCase().replace('id number', 'ID number')}.`
  }
  if (f.kind === 'email' && !EMAIL.test(v)) return 'Enter an email address like name@example.co.za.'
  if (f.kind === 'tel' && !isPhone(v)) return 'Enter a South African number, such as 082 555 0123.'
  if (f.check === 'said' && !validSaid(v)) return 'Check the ID number. It should be the 13 digits on your ID.'
  if (f.check === 'post' && !/^\d{4}$/.test(v)) return 'Enter a 4-digit postal code.'
  if (f.check === 'money' && !/^R?\s?\d[\d ,]*(\.\d{1,2})?$/.test(v)) return `Enter an amount in rand for “${n}”.`
  if (f.kind === 'date') {
    const { min, max } = dateRange(f.name)
    if ((min && v < min) || (max && v > max))
      return f.name === 'LicenseExpiry' ? 'Your licence must still be valid. Check the expiry date.' : 'Check this date.'
  }
  if (f.name === 'LicenseDate') {
    const held = new Date().getFullYear() - Number(v.slice(0, 4))
    const insured = yearsIn(answers.ClaimHistory)
    if (insured > held) return `You chose ${insured} years of insurance in step 1, but this licence is ${held} years old. Change one of them.`
  }
  if (f.name === 'NCBHistory' && yearsIn(v) > yearsIn(answers.ClaimHistory))
    return 'Your claim-free years cannot be more than the years you have had insurance.'
  return ''
}
