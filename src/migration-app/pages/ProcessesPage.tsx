import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { listRecentJobs } from '../services/jobsApi'
import { JobMonitor } from '../components/JobMonitor'
import {
  quoteCountsByStatus,
  QUOTE_STATUS_LABEL,
  useDemoRecords,
  type DemoQuoteStatus,
} from '../services/demoRecordStore'

export default function ProcessesPage() {
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const demoRecords = useDemoRecords()
  const quoteCounts = quoteCountsByStatus(demoRecords)
  const q = useQuery({
    queryKey: ['migration-app', 'jobs', auth.userId, category],
    queryFn: () => listRecentJobs(category, 30),
    refetchInterval: 8_000,
  })

  return (
    <div>
      <h2 className="mig-heading" style={{ fontSize: '1.5rem' }}>
        Jobs & DEMO saves
      </h2>
      <p className="mig-muted" style={{ marginBottom: 14 }}>
        Browser DEMO records always tagged sample. Server jobs come from <code>automation_jobs</code> when signed in.
      </p>

      <div className="mig-quote-strip home" aria-label="DEMO quote counts by status" style={{ marginBottom: 14 }}>
        <span className="total">Quotes {quoteCounts.total}</span>
        {(Object.keys(QUOTE_STATUS_LABEL) as DemoQuoteStatus[]).map((k) =>
          quoteCounts[k] > 0 ? (
            <span key={k} className="pill">
              {QUOTE_STATUS_LABEL[k]} {quoteCounts[k]}
            </span>
          ) : null,
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <Link to="/migration/app/process-board" className="mig-chip">
          Process at a glance
        </Link>
        <Link to="/migration/app/demos/call-me-back" className="mig-chip">
          New Call me back
        </Link>
        <Link to="/migration/app/ava" className="mig-chip">
          Ask Ava · add vehicle
        </Link>
      </div>

      {demoRecords.length > 0 ? (
        <>
          <p className="mig-section-label">Saved DEMO records</p>
          <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
            {demoRecords.slice(0, 12).map((r) => (
              <div key={r.id} className="mig-card" style={{ padding: '0.85rem 1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span className="mig-demo-pill">DEMO</span>
                  <strong style={{ fontSize: 14, color: 'var(--brand-primary,#243665)' }}>{r.title}</strong>
                </div>
                <p className="mig-muted" style={{ margin: 0 }}>
                  {r.summary}
                </p>
                <p className="mig-muted" style={{ margin: '6px 0 0', fontSize: 11 }}>
                  {r.kind} · {r.id} · {r.created_at.slice(0, 16).replace('T', ' ')}
                  {r.reusable ? ' · reusable' : ''}
                </p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="mig-card mig-muted" style={{ marginBottom: 14 }}>
          No DEMO quote packs yet. Run{' '}
          <Link to="/migration/app/demos/call-me-back" style={{ fontWeight: 600 }}>
            Call me back
          </Link>{' '}
          to save one.
        </div>
      )}

      <p className="mig-section-label">Server automation jobs</p>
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
        <div className="mig-card mig-muted">No server jobs yet. Qualify a collection or run Fleet Hunter from Ava.</div>
      ) : null}
    </div>
  )
}
