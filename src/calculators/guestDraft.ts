import type { InputValues } from './engine/types'

const KEY = 'bc-calculator-guest'

export interface GuestDraft {
  calculatorId: string
  inputs: InputValues
  name?: string
}

export function readGuestDraft(): GuestDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as GuestDraft) : null
  } catch {
    return null
  }
}

export function writeGuestDraft(draft: GuestDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    /* ignore */
  }
}

export function clearGuestDraft() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
