import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { listRecentJobs } from '../services/jobsApi'
import { JobMonitor } from '../components/JobMonitor'

export default function ProcessesPage() {
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const q = useQuery({
    queryKey: ['migration-app', 'jobs', auth.userId, category],
    queryFn: () => listRecentJobs(category, 30),
    refetchInterval: 8_000,
  })

  return (
    <div>
      <h2 className="mig-heading" style={{ fontSize: '1.5rem' }}>
        Processes
      </h2>
      <p className="mig-muted" style={{ marginBottom: 14 }}>
        Parent jobs from <code>automation_jobs</code> — continue server-side when you leave this screen.
      </p>
      {q.isLoading ? <p className="mig-muted">Loading jobs…</p> : null}
      {q.error ? (
        <p role="alert" style={{ color: 'var(--status-error,#b91c1c)', fontSize: 13 }}>
          {(q.error as Error).message}
        </p>
      ) : null}
      <div style={{ display: 'grid', gap: 12 }}>
        {(q.data ?? []).map((job) => (
          <div key={job.id}>
            <JobMonitor
              job={job}
              onReview={() => undefined}
              onOpenThread={() => undefined}
            />
            <p style={{ marginTop: 6 }}>
              <Link to={`/migration/app/processes/${job.id}`} className="mig-chip">
                Open process view
              </Link>
            </p>
          </div>
        ))}
      </div>
      {!q.isLoading && (q.data?.length ?? 0) === 0 ? (
        <div className="mig-card mig-muted">No jobs yet. Qualify a collection or run Fleet Hunter from Ava.</div>
      ) : null}
    </div>
  )
}
