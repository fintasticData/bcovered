import type { QuotePresentation, QuoteReportSectionKey } from '../qeQuoteMapping'

export type PresentationStyle = 'classic' | 'executive' | 'fintastic' | 'quick_quote'

export type DocumentAudience = 'customer' | 'broker'

export const PRESENTATION_STYLES: Array<{
  id: PresentationStyle
  label: string
  description: string
}> = [
  { id: 'classic', label: 'Classic', description: 'Compact, structured and familiar. Suitable for traditional broker reports.' },
  { id: 'executive', label: 'Executive', description: 'Premium proposal with summary metrics and visual comparisons.' },
  { id: 'fintastic', label: 'Fintastic', description: 'Visual insurer cards, personalised insights and modern comparisons.' },
  { id: 'quick_quote', label: 'Quick Quote', description: 'One-page decision summary, with full details and disclosures attached.' },
]

export const DEFAULT_PRESENTATION_STYLE: PresentationStyle = 'executive'

export const REQUIRED_SECTIONS: QuoteReportSectionKey[] = ['disclosures']

export type QuotePackConfig = {
  style: PresentationStyle
  audience: DocumentAudience
  sections: Record<QuoteReportSectionKey, boolean>
  sampleLabel?: string | null
}

export function defaultPackConfig(view?: QuotePresentation | null): QuotePackConfig {
  return {
    style: DEFAULT_PRESENTATION_STYLE,
    audience: 'customer',
    sections: view?.sections ?? {
      executive_summary: true,
      premium_comparison: true,
      asset_details: true,
      insurer_offers: true,
      insights: true,
      broker_contact: true,
      disclosures: true,
    },
    sampleLabel: null,
  }
}

export function enforceRequiredSections(
  sections: Record<QuoteReportSectionKey, boolean>,
): Record<QuoteReportSectionKey, boolean> {
  const next = { ...sections }
  for (const key of REQUIRED_SECTIONS) next[key] = true
  return next
}
