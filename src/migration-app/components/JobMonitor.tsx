export type JobStepView = {
  key: string
  name: string
  status: string
  done?: number
  total?: number
}

export type JobView = {
  id: string
  title: string
  /** Raw automation job_type — used for AI helper attribution. */
  jobType?: string
  status: string
  complete: number
  total: number
  review?: number
  running?: number
  queued?: number
  steps: JobStepView[]
}

type Props = {
  job: JobView
  onPause?: () => void
  onCancel?: () => void
  onReview?: () => void
  onOpenThread?: () => void
}

export function JobMonitor({ job, onPause, onCancel, onReview, onOpenThread }: Props) {
  const pct = job.total > 0 ? Math.min(100, Math.round((job.complete / job.total) * 100)) : 0
  return (
    <div className="mig-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'start' }}>
        <div>
          <p className="mig-muted" style={{ margin: 0, textTransform: 'uppercase', fontSize: 11, letterSpacing: '0.05em' }}>
            Bulk job · {job.status}
          </p>
          <h3 className="mig-heading" style={{ fontSize: '1.25rem' }}>
            {job.title}
          </h3>
        </div>
        <span className="mig-badge">{job.id.slice(0, 8)}</span>
      </div>

      <div className="mig-kpi-grid" style={{ margin: '12px 0' }}>
        <div className="mig-kpi" style={{ cursor: 'default' }}>
          <div className="value">
            {job.complete} / {job.total}
          </div>
          <div className="label">Complete</div>
        </div>
        <div className="mig-kpi" style={{ cursor: 'default' }}>
          <div className="value">{job.review ?? 0}</div>
          <div className="label">Review</div>
        </div>
        <div className="mig-kpi" style={{ cursor: 'default' }}>
          <div className="value">{job.running ?? 0}</div>
          <div className="label">Running</div>
        </div>
        <div className="mig-kpi" style={{ cursor: 'default' }}>
          <div className="value">{job.queued ?? 0}</div>
          <div className="label">Queued</div>
        </div>
      </div>

      <div className="mig-progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }} />
      </div>

      <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0 0', display: 'grid', gap: 8 }}>
        {job.steps.map((s) => (
          <li key={s.key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ fontWeight: 600, color: 'var(--brand-primary,#243665)' }}>{s.name}</span>
            <span className="mig-muted">
              {s.done != null && s.total != null ? `${s.done}/${s.total}` : s.status}
            </span>
          </li>
        ))}
      </ul>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        {onPause ? (
          <button type="button" className="mig-btn secondary" onClick={onPause}>
            Pause
          </button>
        ) : null}
        {onCancel ? (
          <button type="button" className="mig-btn secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        {onReview ? (
          <button type="button" className="mig-btn" onClick={onReview}>
            Review
          </button>
        ) : null}
        {onOpenThread ? (
          <button type="button" className="mig-btn secondary" onClick={onOpenThread}>
            Thread
          </button>
        ) : null}
      </div>
    </div>
  )
}
