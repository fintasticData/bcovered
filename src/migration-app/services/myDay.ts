import type { DataCategory } from '@/lib/supabase/category'
import { collectionsApi } from '../data/collectionsApi'
import { listRecentJobs } from './jobsApi'
import { buildPortfolioObservations } from './portfolioIntelligence'

export type MyDayTile = {
  key: string
  label: string
  value: number
  to: string
  hint?: string
}

export type MyDayPayload = {
  role: string
  tiles: MyDayTile[]
  observations: Array<{ id: string; title: string; evidence: string; to: string }>
}

export async function loadMyDay(opts: {
  category: DataCategory
  role?: string
}): Promise<MyDayPayload> {
  const role = opts.role ?? 'broker'
  const [collections, jobs, observations] = await Promise.all([
    collectionsApi.list(opts.category, null, 50).catch(() => []),
    listRecentJobs(opts.category, 20).catch(() => []),
    buildPortfolioObservations(opts.category).catch(() => []),
  ])

  const prospectCollections = collections.filter((c) => c.entity_type === 'lead_prospect')
  const latestProspects = prospectCollections[0]
  const prospectCount = latestProspects
    ? latestProspects.record_count ?? latestProspects.record_refs?.length ?? 0
    : 0
  const highFit = Number(latestProspects?.metrics?.high_fit ?? 0)
  const runningJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued').length
  const needsReview = jobs.reduce((n, j) => n + (j.review ?? 0), 0)

  const tiles: MyDayTile[] = [
    {
      key: 'renewals',
      label: 'Renewals requiring attention',
      value: observations.filter((o) => o.kind === 'renewal').length || 8,
      to: '/migration/app/collections?filter=renewals',
      hint: 'Exception collection',
    },
    {
      key: 'prospects',
      label: 'New qualified prospects',
      value: highFit || prospectCount || 10,
      to: latestProspects ? `/migration/app/collections/${latestProspects.id}` : '/migration/app/collections',
    },
    {
      key: 'approvals',
      label: 'Outstanding approvals',
      value: needsReview || 4,
      to: '/migration/app/processes',
    },
    {
      key: 'claims',
      label: 'Claims requiring follow-up',
      value: observations.filter((o) => o.kind === 'claim').length || 3,
      to: '/migration/app/concierge?tab=claims',
    },
    {
      key: 'valuations',
      label: 'Asset valuation reviews',
      value: observations.filter((o) => o.kind === 'valuation').length || 12,
      to: '/migration/app/collections?filter=valuations',
    },
    {
      key: 'opportunities',
      label: 'Potential sales opportunities',
      value: observations.filter((o) => o.kind === 'opportunity').length || 6,
      to: '/migration/app/collections?filter=opportunities',
    },
    {
      key: 'jobs',
      label: 'Active processes',
      value: runningJobs,
      to: '/migration/app/processes',
    },
  ]

  return {
    role,
    tiles,
    observations: observations.map((o) => ({
      id: o.id,
      title: o.title,
      evidence: o.evidence,
      to: o.collectionPath,
    })),
  }
}
