import { Link } from 'react-router-dom'
import { DEMO_PROCESSES } from './registry'

export default function DemoHubPage() {
  let recent: Array<{ id: string; title: string; status: string; at: string }> = []
  try {
    recent = JSON.parse(localStorage.getItem('mig-app-demo-process-runs') || '[]') as typeof recent
  } catch {
    recent = []
  }

  return (
    <div>
      <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
        Demo processes
      </h2>
      <p className="mig-muted" style={{ marginBottom: 14 }}>
        Simple runnable demos — no live insurer API required. Uses Universal Ops patterns (item · collection · process).
      </p>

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
          <p className="mig-section-label">Recent demo runs</p>
          <div className="mig-list">
            {recent.slice(0, 5).map((r) => (
              <div key={r.id} className="mig-list-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', cursor: 'default' }}>
                <div>
                  <div className="title">{r.title}</div>
                  <div className="sub">
                    {r.id} · {new Date(r.at).toLocaleString()}
                  </div>
                </div>
                <span className="mig-badge">{r.status}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
