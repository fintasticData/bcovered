/** Shared repair-booking confirmation across customer board and broker claim desk (demo + local persist). */

export type ClaimBookingConfirmation = {
  claimId: string
  slotLabel: string
  confirmedAt: string
  confirmedByRole: 'customer' | 'broker'
}

const KEY = 'bcovered_claim_bookings_v1'

function readAll(): Record<string, ClaimBookingConfirmation> {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Record<string, ClaimBookingConfirmation>
  } catch {
    return {}
  }
}

function writeAll(map: Record<string, ClaimBookingConfirmation>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

export function getClaimBooking(claimId: string): ClaimBookingConfirmation | null {
  return readAll()[claimId] ?? null
}

export function confirmClaimBooking(input: {
  claimId: string
  slotLabel: string
  confirmedByRole: 'customer' | 'broker'
}): ClaimBookingConfirmation {
  const row: ClaimBookingConfirmation = {
    claimId: input.claimId,
    slotLabel: input.slotLabel,
    confirmedAt: new Date().toISOString(),
    confirmedByRole: input.confirmedByRole,
  }
  const all = readAll()
  all[input.claimId] = row
  writeAll(all)
  return row
}

export function formatBookingConfirmedAt(iso: string): string {
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return iso
  }
}
