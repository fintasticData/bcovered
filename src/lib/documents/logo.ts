import { fetchOrganisationMedia } from '@/lib/supabase/organisations'
import { BCOVERED_BRAND } from '@/themes/bcovered/brand.config'

const FALLBACK_LOGO_PATH = BCOVERED_BRAND.logos.landscape
const LEGACY_FALLBACK = BCOVERED_BRAND.logos.legacyFallback

async function fetchImageBytes(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    return new Uint8Array(await res.arrayBuffer())
  } catch {
    return null
  }
}

/** Prefer brokerage profile logo; fall back to bundled B-Covered mark for generated PDFs. */
export async function resolveDocumentLogoBytes(organisationId?: string | null): Promise<Uint8Array | null> {
  if (organisationId) {
    try {
      const media = await fetchOrganisationMedia(organisationId)
      if (media?.logo_url) {
        const bytes = await fetchImageBytes(media.logo_url)
        if (bytes?.byteLength) return bytes
      }
    } catch {
      // fall through to bundled mark
    }
  }
  return (await fetchImageBytes(FALLBACK_LOGO_PATH)) ?? fetchImageBytes(LEGACY_FALLBACK)
}
