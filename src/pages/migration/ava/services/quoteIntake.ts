import { COVER_OPTIONS, type CoverCode, type MotorQuoteForm } from '@/lib/qe/types'
import { validateMotorForm } from '@/lib/qe/sampleQuotes'

export type QuoteIntakeField = keyof MotorQuoteForm

const FIELD_ORDER: QuoteIntakeField[] = [
  'name',
  'surname',
  'idNumber',
  'mobile',
  'email',
  'street',
  'suburb',
  'postalCode',
  'meadCode',
  'year',
  'colour',
  'cover',
]

const FIELD_PROMPT: Record<QuoteIntakeField, string> = {
  name: 'What is the policyholder’s first name?',
  surname: 'And their surname?',
  idNumber: 'SA ID number (13 digits) for ITC?',
  mobile: 'Mobile number (e.g. 082 123 4567)?',
  email: 'Email address?',
  street: 'Night parking street address?',
  suburb: 'Suburb (e.g. Greenstone Hill)?',
  postalCode: 'Postal code (4 digits — must match the suburb)?',
  meadCode: 'Vehicle M&M code (8 digits)?',
  year: 'Vehicle model year?',
  colour: 'Vehicle colour (optional — say “skip” to leave blank)?',
  cover: 'Cover type — Comprehensive, Third Party Fire & Theft, or Third Party only?',
}

const START_INTAKE_RE =
  /\b(start|new|begin).*(quote|rfq)|quote (with|for) (this|my|a)|fill (in|out).*(quote|details)|collect (quote )?details|chat.?fill|guided quote\b/i

const RUN_WITH_DRAFT_RE =
  /\b(run|get|generate|submit).*(quote|qe)|quotes? (please|now)|ready to quote|use (the )?(form|draft)\b/i

const SHOW_FORM_RE = /\b(show|open|use) (the )?form\b|\bfill (the |out )?form\b|\bform (mode|please)\b/i
const HIDE_FORM_RE = /\b(hide|close) (the )?form\b|\bchat (only|mode)\b/i

export function isStartQuoteIntake(text: string): boolean {
  return START_INTAKE_RE.test(text)
}

export function isRunDraftQuote(text: string): boolean {
  return RUN_WITH_DRAFT_RE.test(text)
}

export function isShowFormIntent(text: string): boolean {
  return SHOW_FORM_RE.test(text)
}

export function isHideFormIntent(text: string): boolean {
  return HIDE_FORM_RE.test(text)
}

export function nextMissingField(draft: MotorQuoteForm): QuoteIntakeField | null {
  const errors = validateMotorForm(draft)
  for (const field of FIELD_ORDER) {
    if (field === 'colour') continue
    if (errors[field]) return field
  }
  return null
}

export function intakePromptFor(field: QuoteIntakeField | null, draft: MotorQuoteForm): string {
  if (!field) {
    const who = [draft.name, draft.surname].filter(Boolean).join(' ') || 'this risk'
    return `I have enough for ${who}. Say “run quote” to submit to QE, or “show form” to edit fields yourself.`
  }
  return FIELD_PROMPT[field]
}

function coverFromText(raw: string): CoverCode | null {
  const t = raw.trim().toLowerCase()
  if (!t) return null
  if (/^(comp|comprehensive|0)$/.test(t) || t.includes('comprehensive')) return '0'
  if (/third.?party.?fire|tpft|fire.?&?.?theft|1/.test(t)) return '1'
  if (/third.?party|tpo|2/.test(t)) return '2'
  for (const opt of COVER_OPTIONS) {
    if (t === opt.code || t.includes(opt.label.toLowerCase())) return opt.code
  }
  return null
}

/** Merge a chat answer into the draft. Returns which fields changed. */
export function applyChatAnswer(
  draft: MotorQuoteForm,
  text: string,
  preferred?: QuoteIntakeField | null,
): { draft: MotorQuoteForm; applied: QuoteIntakeField[]; note?: string } {
  const trimmed = text.trim()
  const next = { ...draft }
  const applied: QuoteIntakeField[] = []

  const idMatch = trimmed.match(/\b(\d{13})\b/)
  const postalMatch = trimmed.match(/\b(\d{4})\b/)
  const meadMatch = trimmed.match(/\b(\d{8})\b/)
  const yearMatch = trimmed.match(/\b(19\d{2}|20[0-2]\d)\b/)
  const emailMatch = trimmed.match(/\b(\S+@\S+\.\S+)\b/)
  const mobileMatch = trimmed.match(/(\+27\d{9}|0\d{9})/)
  const cover = coverFromText(trimmed)

  const set = (field: QuoteIntakeField, value: string) => {
    if (field === 'cover') {
      next.cover = value as CoverCode
    } else {
      next[field] = value
    }
    applied.push(field)
  }

  if (preferred === 'colour' && /^(skip|none|n\/a|-)$/i.test(trimmed)) {
    set('colour', '')
    return { draft: next, applied, note: 'Colour left blank.' }
  }

  if (preferred) {
    if (preferred === 'cover') {
      if (!cover) return { draft: next, applied, note: 'Choose Comprehensive, Third Party Fire & Theft, or Third Party only.' }
      set('cover', cover)
      return { draft: next, applied }
    }
    if (preferred === 'idNumber' && idMatch) {
      set('idNumber', idMatch[1])
      return { draft: next, applied }
    }
    if (preferred === 'postalCode' && postalMatch) {
      set('postalCode', postalMatch[1])
      return { draft: next, applied }
    }
    if (preferred === 'meadCode' && meadMatch) {
      set('meadCode', meadMatch[1])
      return { draft: next, applied }
    }
    if (preferred === 'year' && yearMatch) {
      set('year', yearMatch[1])
      return { draft: next, applied }
    }
    if (preferred === 'email' && emailMatch) {
      set('email', emailMatch[1])
      return { draft: next, applied }
    }
    if (preferred === 'mobile' && mobileMatch) {
      set('mobile', mobileMatch[1])
      return { draft: next, applied }
    }
    if (preferred === 'name' || preferred === 'surname' || preferred === 'street' || preferred === 'suburb' || preferred === 'colour') {
      set(preferred, trimmed)
      return { draft: next, applied }
    }
  }

  // Opportunistic multi-field parse when not answering a single prompt
  if (idMatch && !next.idNumber) set('idNumber', idMatch[1])
  if (emailMatch) set('email', emailMatch[1])
  if (mobileMatch) set('mobile', mobileMatch[1])
  if (meadMatch && !next.meadCode) set('meadCode', meadMatch[1])
  if (yearMatch && (!next.year || next.year.length < 4)) set('year', yearMatch[1])
  if (cover) set('cover', cover)

  const nameParts = trimmed.match(/^(?:i(?:'m| am)|name is|client is)?\s*([A-Za-zÀ-ÿ' -]{2,})\s+([A-Za-zÀ-ÿ' -]{2,})\s*$/i)
  if (nameParts && !preferred) {
    set('name', nameParts[1].trim())
    set('surname', nameParts[2].trim())
  }

  const suburbPostal = trimmed.match(/^([A-Za-zÀ-ÿ0-9' -]+?)\s+(\d{4})$/)
  if (suburbPostal && !preferred) {
    set('suburb', suburbPostal[1].trim())
    set('postalCode', suburbPostal[2])
  }

  if (!applied.length && preferred && trimmed.length >= 2) {
    set(preferred, trimmed)
  }

  return { draft: next, applied }
}

/** Chrome / chat status only — never echo ID numbers or full personal names (POPI). */
export function draftSummary(draft: MotorQuoteForm): string {
  const cover = draft.cover ? COVER_OPTIONS.find((c) => c.code === draft.cover)?.label ?? null : null
  const bits = [
    draft.year ? `${draft.year} vehicle` : null,
    cover,
    draft.suburb?.trim() || null,
    draft.meadCode ? 'M&M on file' : null,
    draft.idNumber?.trim() ? 'ID on file' : null,
    draft.name?.trim() || draft.surname?.trim() ? 'Client on file' : null,
  ].filter(Boolean)
  return bits.length ? bits.join(' · ') : 'No details yet'
}

/** Safe labels when listing which fields were captured (no values). */
export function fieldCaptureLabel(field: QuoteIntakeField): string {
  const labels: Record<QuoteIntakeField, string> = {
    name: 'first name',
    surname: 'surname',
    idNumber: 'ID number',
    mobile: 'mobile',
    email: 'email',
    street: 'street',
    suburb: 'suburb',
    postalCode: 'postal code',
    meadCode: 'M&M code',
    year: 'year',
    colour: 'colour',
    cover: 'cover',
  }
  return labels[field]
}
