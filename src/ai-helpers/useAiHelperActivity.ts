import { useQuery } from '@tanstack/react-query'
import { useDataCategory } from '@/lib/supabase/category'
import { listRecentJobs } from '@/migration-app/services/jobsApi'
import { buildTeamActivity, type ApprovalSignal, type JobSignal } from './stateFromJobs'
import type { AgentActivitySummary } from './types'

async function loadApprovalSignals(): Promise<ApprovalSignal[]> {
  // Soft: approvals table may be empty or RLS-limited in demo.
  try {
    const { supabase } = await import('@/lib/supabase/client')
    if (!supabase) return []
    const { data } = await supabase
      .from('approval_requests')
      .select('id, status, summary, approval_type, created_at')
      .in('status', ['pending', 'awaiting', 'open', 'requested'])
      .order('created_at', { ascending: false })
      .limit(20)
    return (data ?? []).map((row) => {
      const r = row as { id: string; status?: string; summary?: string; approval_type?: string }
      return {
        id: String(r.id),
        status: String(r.status ?? 'pending'),
        title: String(r.summary || r.approval_type || 'Approval needed'),
      }
    })
  } catch {
    return []
  }
}

export function useAiHelperActivity(opts?: { helping?: boolean; thinking?: boolean }) {
  const category = useDataCategory()

  return useQuery({
    queryKey: ['ai-helpers', 'activity', category, opts?.helping, opts?.thinking],
    queryFn: async (): Promise<AgentActivitySummary[]> => {
      let jobs: JobSignal[] = []
      try {
        const rows = await listRecentJobs(category, 30)
        jobs = rows.map((j) => ({
          id: j.id,
          title: j.title,
          jobType: j.jobType || j.title,
          status: j.status,
          complete: j.complete,
          total: j.total,
          updatedAt: undefined,
        }))
      } catch {
        jobs = []
      }
      const approvals = await loadApprovalSignals()
      return buildTeamActivity({
        jobs,
        approvals,
        helping: opts?.helping,
        thinking: opts?.thinking,
      })
    },
    staleTime: 15_000,
  })
}
