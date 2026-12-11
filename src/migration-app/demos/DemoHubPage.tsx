import { Link } from 'react-router-dom'
import { DEMO_PROCESSES } from './registry'
import { useDemoRecords } from '../services/demoRecordStore'

export default function DemoHubPage() {
  const recent = useDemoRecords()

  return (
    <div>
      <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
        Demo processes
      </h2>
      <p className="mig-muted" style={{ marginBottom: 14 }}>
        Runnable DEMO area — records save as sample. Switch roles anytime; open Process board for Trix stops.
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <Link to="/migration/app/process-board" className="mig-chip">
          Process at a glance
        </Link>
        <Link to="/migration/app/help" className="mig-chip">
          Help guide
        </Link>
      </div>

      <div className="mig-list">
        {DEMO_PROCESSES.map((p) => (
          <Link
            key={p.key}
            to={p.to}
            className="mig-list-row"
            style={{ textDecoration: 'none', gridTemplateColumns: 'minmax(0,1fr) auto' }}
          >
            <div>
              <div className="title">{p.title}</div>
              <div className="sub">{p.description}</div>
            </div>
            <span className="mig-badge">{p.badge}</span>
          </Link>
        ))}
      </div>

      {recent.length > 0 ? (
        <>
          <p className="mig-section-label">Saved DEMO records</p>
          <div className="mig-list">
            {recent.slice(0, 8).map((r) => (
              <Link
                key={r.id}
                to="/migration/app/process-board"
                className="mig-list-row"
                style={{ textDecoration: 'none', gridTemplateColumns: 'minmax(0,1fr) auto' }}
              >
                <div>
                  <div className="title">{r.title}</div>
                  <div className="sub">
                    {r.id} · {new Date(r.created_at).toLocaleString()} · {r.kind}
                  </div>
                </div>
                <span className="mig-badge">DEMO</span>
              </Link>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
