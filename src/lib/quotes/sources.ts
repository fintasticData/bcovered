/** How a quote comparison was produced. Demo sources never call QE. Test uses QE sandbox; Live needs live book + unlocked proxy. */
export type QuoteSource = 'sample_fixed' | 'sample_ai' | 'manual' | 'test' | 'live'

export const QUOTE_SOURCE_LABEL: Record<QuoteSource, string> = {
  sample_fixed: 'Demo · fixed sample',
  sample_ai: 'Demo · Russ / fal AI',
  manual: 'Manual capture',
  test: 'QE · Test',
  live: 'QE · Live',
}

export const QUOTE_SOURCE_HELP: Record<QuoteSource, string> = {
  sample_fixed: 'Deterministic demo premiums. Never real insurer prices. Never calls QE.',
  sample_ai: 'Russ asks fal to invent a full SAMPLE comparison. Still not binding cover. Never calls QE.',
  manual: 'You type insurer, product and premium yourself (broker capture).',
  test: 'QE External Quote API using Test mode. Requires Edge secrets QE_API_URL and QE_API_KEY. Use QE-approved test records only.',
  live: 'Actual authorised insurer requests. Requires Live category and unlocked QE proxy (QE_LIVE_ENABLED).',
}

/** Demo, Manual, Test, and Live are selectable in UI. Server still enforces live book + live unlock. */
export function isQuoteSourceEnabled(source: QuoteSource): boolean {
  void source
  return true
}

export function isQeNetworkSource(source: QuoteSource): source is 'test' | 'live' {
  return source === 'test' || source === 'live'
}

export function quoteSourceBadge(source: QuoteSource): { label: string; tone: 'sample' | 'manual' | 'live' | 'test' } {
  if (source === 'manual') return { label: 'Manual', tone: 'manual' }
  if (source === 'test') return { label: 'QE · Test', tone: 'test' }
  if (source === 'live') return { label: 'QE · Live', tone: 'live' }
  return { label: source === 'sample_ai' ? 'SAMPLE · AI' : 'SAMPLE · fixed', tone: 'sample' }
}
