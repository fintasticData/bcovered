import { useQuery } from '@tanstack/react-query'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { collectionsApi } from '../data/collectionsApi'
import { DEMO_VEHICLES } from '../demos/callMeBack/data'
import { listRecentJobs } from '../services/jobsApi'
import { quoteCountsByStatus, useDemoRecords } from '../services/demoRecordStore'
import type { SwitchboardMetrics } from './types'

/**
 * Honest metrics only for Switchboard Hub badges.
 * Returns null for a key when the source is unavailable — never invents deltas.
 */
export function useSwitchboardMetrics(): SwitchboardMetrics {
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const demoRecords = useDemoRecords()
  const quoteCounts = quoteCountsByStatus(demoRecords)
  const savedVehicles = demoRecords.filter((r) => r.kind === 'vehicle').length

  const q = useQuery({
    queryKey: ['migration-app', 'switchboard-metrics', auth.userId, category],
    queryFn: async () => {
      const [collections, jobs] = await Promise.all([
        collectionsApi.list(category, null, 50).catch(() => null),
        listRecentJobs(category, 20).catch(() => null),
      ])
      if (!collections && !jobs) {
        return {
          collections: null as number | null,
          jobs: null as number | null,
          prospects: null as number | null,
          approvals: null as number | null,
        }
      }
      const cols = collections ?? []
      const jlist = jobs ?? []
      const prospectCollections = cols.filter((c) => c.entity_type === 'lead_prospect')
      const latest = prospectCollections[0]
      const prospectCount = latest
        ? latest.record_count ?? latest.record_refs?.length ?? 0
        : 0
      const running = jlist.filter((j) => j.status === 'running' || j.status === 'queued').length
      const needsReview = jlist.reduce((n, j) => n + (j.review ?? 0), 0)
      return {
        collections: cols.length,
        jobs: running,
        prospects: prospectCount > 0 ? prospectCount : null,
        approvals: needsReview > 0 ? needsReview : null,
      }
    },
    staleTime: 20_000,
  })

  return {
    collections: q.data?.collections ?? null,
    jobs: q.data?.jobs ?? null,
    prospects: q.data?.prospects ?? null,
    approvals: q.data?.approvals ?? null,
    quotes: quoteCounts.total > 0 ? quoteCounts.total : null,
    vehicles: DEMO_VEHICLES.length + savedVehicles > 0 ? DEMO_VEHICLES.length + savedVehicles : null,
  }
}
