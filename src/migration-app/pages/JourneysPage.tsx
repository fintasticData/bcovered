import { Link } from 'react-router-dom'
import { JOURNEY_REGISTRY } from '../config/journeys'

const COVERAGE_COLOUR: Record<string, string> = {
  implemented: 'var(--status-success,#15803d)',
  partial: 'var(--status-attention,#d4a52c)',
  demo: 'var(--status-info,#2563eb)',
  planned: 'var(--status-inactive,#6b7280)',
}

export default function JourneysPage() {
  return (
    <div>
      <h2 className="mig-heading" style={{ fontSize: '1.5rem' }}>
        Journeys
      </h2>
      <p className="mig-muted" style={{ marginBottom: 14 }}>
        Six validation journeys — composed from registered MCP capabilities. Coverage stays honest.
      </p>
      <div style={{ display: 'grid', gap: 12 }}>
        {JOURNEY_REGISTRY.map((j) => (
          <div key={j.key} className="mig-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <h3 className="mig-heading" style={{ fontSize: '1.1rem', margin: 0 }}>
                {j.title}
              </h3>
              <span className="mig-badge" style={{ color: COVERAGE_COLOUR[j.coverage] }}>
                {j.coverage}
              </span>
            </div>
            <p className="mig-muted">{j.description}</p>
            <ol style={{ margin: '8px 0', paddingLeft: 18, fontSize: 13 }}>
              {j.steps.map((s) => (
                <li key={s.key}>
                  {s.label}
                  {s.capabilityKeys.length ? (
                    <span className="mig-muted"> · {s.capabilityKeys.join(', ')}</span>
                  ) : null}
                </li>
              ))}
            </ol>
            <div className="mig-chips" style={{ padding: 0 }}>
              {j.chips.map((c) => (
                <span key={c} className="mig-chip">
                  {c}
                </span>
              ))}
              {j.key === 'lead_discovery' ? (
                <Link to="/migration/app/collections" className="mig-chip">
                  Open collections
                </Link>
              ) : null}
              {j.key === 'call_me_back' ? (
                <Link to="/migration/app/demos/call-me-back" className="mig-chip">
                  Run demo
                </Link>
              ) : null}
              {j.key === 'concierge_onboarding' || j.key === 'claim_concierge' ? (
                <Link to="/migration/app/concierge" className="mig-chip">
                  Concierge
                </Link>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
