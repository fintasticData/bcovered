import type { DataCategory } from '@/lib/supabase/category'
import { authorizeCapabilityLocal } from '@/copilot/capabilities'

export type ObservationKind = 'renewal' | 'valuation' | 'gap' | 'claim' | 'opportunity' | 'document'

export type PortfolioObservation = {
  id: string
  kind: ObservationKind
  title: string
  evidence: string
  assumptions: string[]
  recordRefs: Array<{ id: string; entityType: string; label: string }>
  collectionPath: string
  verified: boolean
}

/**
 * Portfolio intelligence observations.
 * Live PAS gaps: mark unverified estimates explicitly — never as established facts.
 */
export async function buildPortfolioObservations(category: DataCategory): Promise<PortfolioObservation[]> {
  const gate = authorizeCapabilityLocal('customers.overview', category, 'ava', false)
  // When overview is unavailable we still return sample observations labelled unverified.
  const sample: PortfolioObservation[] = [
    {
      id: 'obs-renewal-1',
      kind: 'renewal',
      title: '2 policies renewing within 30 days',
      evidence: 'Renewal horizon scan (sample indicators).',
      assumptions: ['Uses service-request / demo horizon when expiry_date is missing.'],
      recordRefs: [
        { id: 'sample-policy-1', entityType: 'policy', label: 'Motor comprehensive' },
        { id: 'sample-policy-2', entityType: 'policy', label: 'Home buildings' },
      ],
      collectionPath: '/migration/app/collections?filter=renewals',
      verified: false,
    },
    {
      id: 'obs-val-1',
      kind: 'valuation',
      title: '2 assets require valuation reviews',
      evidence: 'Insured value vs last valuation age.',
      assumptions: ['Live valuations often sparse; treat as attention queue, not market fact.'],
      recordRefs: [
        { id: 'sample-item-1', entityType: 'insured_item', label: 'Toyota Hilux 2.8' },
        { id: 'sample-item-2', entityType: 'insured_item', label: 'Ford Ranger' },
      ],
      collectionPath: '/migration/app/collections?filter=valuations',
      verified: false,
    },
    {
      id: 'obs-gap-1',
      kind: 'gap',
      title: '1 asset has no linked insurance policy',
      evidence: 'Asset without policy_version_items link.',
      assumptions: [],
      recordRefs: [{ id: 'sample-item-3', entityType: 'insured_item', label: 'Contents schedule' }],
      collectionPath: '/migration/app/collections?filter=gaps',
      verified: false,
    },
    {
      id: 'obs-opt-1',
      kind: 'opportunity',
      title: 'Potential premium optimisation opportunity',
      evidence: 'Bundle / excess review candidate set.',
      assumptions: ['Estimates only until QE compare is live for the book.'],
      recordRefs: [],
      collectionPath: '/migration/app/collections?filter=opportunities',
      verified: false,
    },
  ]

  if (!gate.ok) {
    return sample.map((o) => ({
      ...o,
      evidence: `${o.evidence} Capability customers.overview unavailable — sample attention list.`,
    }))
  }

  return sample
}
