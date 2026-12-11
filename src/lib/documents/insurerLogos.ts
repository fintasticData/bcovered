import { BCOVERED_BRAND } from '@/themes/bcovered/brand.config'

/**
 * Panel logos from the public migration site (`/migration/partners/*`).
 * Used when QE `insurerImage` is empty.
 */
const PARTNER_LOGOS: Array<{ match: RegExp; url: string }> = [
  { match: /\bbudget\b/i, url: '/migration/partners/budget.png' },
  { match: /\bdial\s*direct\b|\bdialdirect\b/i, url: '/migration/partners/dialdirect.png' },
  { match: /\b1st\s*for\s*women\b|\bfirst\s*for\s*women\b/i, url: '/migration/partners/1st-for-women.png' },
  { match: /\bvirseker\b/i, url: '/migration/partners/virseker.png' },
  { match: /\bauto\s*&\s*general\b|\bauto\s+and\s+general\b/i, url: '/migration/partners/auto-general.png' },
]

/** Prefer QE-supplied image; otherwise map known panel insurers to migration partner logos. */
export function resolveInsurerLogoUrl(insurerName: string, qeImage?: string | null): string {
  const fromQe = qeImage?.trim()
  if (fromQe) return fromQe
  const name = insurerName.trim()
  if (!name) return ''
  for (const row of PARTNER_LOGOS) {
    if (row.match.test(name)) return row.url
  }
  return ''
}

/** B-Covered marks for Smart Quote headers (approved brand assets only). */
export const BCOVERED_REPORT_LOGOS = {
  /** Header on navy / Cello backgrounds */
  onDark: BCOVERED_BRAND.logos.darkBackground,
  /** Header on white / light documents */
  onLight: BCOVERED_BRAND.logos.landscape,
  symbol: BCOVERED_BRAND.logos.symbol,
} as const
