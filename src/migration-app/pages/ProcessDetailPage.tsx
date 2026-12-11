import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useDataCategory } from '@/lib/supabase/category'
import { getJob, requestCancelJob } from '../services/jobsApi'
import { JobMonitor } from '../components/JobMonitor'
import { avaLeadsApi } from '@/ava-leads/api'
import { useWorkingOn } from '../context/WorkingOnContext'

export default function ProcessDetailPage() {
  const { jobId } = useParams()
  const category = useDataCategory()
  const { setJob } = useWorkingOn()

  const q = useQuery({
    queryKey: ['migration-app', 'job', category, jobId],
    queryFn: () => getJob(category, jobId!),
    enabled: Boolean(jobId),
    refetchInterval: 5_000,
  })

  useEffect(() => {
    if (q.data) setJob(q.data.id, q.data.title)
  }, [q.data, setJob])

  if (q.isLoading) return <p className="mig-muted">Loading process…</p>
  if (!q.data) {
    return (
      <div className="mig-card">
        <p>Job not found.</p>
        <Link to="/migration/app/processes">Back</Link>
      </div>
    )
  }

  return (
    <div>
      <p className="mig-muted" style={{ marginBottom: 8 }}>
        <Link to="/migration/app/processes">Processes</Link> / {q.data.title}
      </p>
      <JobMonitor
        job={q.data}
        onCancel={() => void requestCancelJob(category, q.data!.id).then(() => q.refetch())}
        onPause={() => void avaLeadsApi.pauseJob(category, q.data!.id).then(() => q.refetch())}
        onReview={() => undefined}
      />
    </div>
  )
}
