import { Link, useSearchParams } from 'react-router-dom'
import { DEMO_ITEMS } from '../data/demoEntities'
import { EVENT_PROCESS_MAP } from '../config/eventProcessMap'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'policies', label: 'Policies' },
  { key: 'assets', label: 'Assets' },
  { key: 'for-you', label: 'For you' },
  { key: 'requests', label: 'Requests' },
  { key: 'adviser', label: 'Adviser' },
] as const

export default function ConciergePage() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as (typeof TABS)[number]['key']) || 'overview'

  return (
    <div>
      <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
        Concierge
      </h2>
      <p className="mig-muted" style={{ marginBottom: 12 }}>
        Dedicated insurance experience — assets, cover, proactive service, Ava.
      </p>

      {tab === 'overview' ? (
        <div className="mig-card" style={{ marginBottom: 12, padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              background:
                'linear-gradient(160deg, var(--brand-primary,#243665), color-mix(in srgb, var(--brand-primary,#243665) 70%, var(--brand-accent,#8bd8bd)))',
              color: '#fff',
              padding: '1.25rem 1rem',
            }}
          >
            <p style={{ margin: 0, fontSize: 12, opacity: 0.85 }}>Your dedicated insurance experience</p>
            <h3 className="mig-heading" style={{ color: '#fff', fontSize: '1.25rem', marginTop: 6 }}>
              Concierge
            </h3>
            <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13, opacity: 0.95 }}>
              <li>A dedicated adviser</li>
              <li>Multi-asset cover</li>
              <li>Proactive management</li>
            </ul>
          </div>
          <div style={{ padding: '0.85rem' }}>
            <Link to="/migration/app/ava" className="mig-btn block" style={{ textDecoration: 'none' }}>
              Ask Ava about my cover
            </Link>
          </div>
        </div>
      ) : null}

      <div className="mig-chips" style={{ padding: 0, marginBottom: 14 }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className="mig-chip"
            style={
              tab === t.key
                ? { borderColor: 'var(--brand-primary,#243665)', background: 'color-mix(in srgb, var(--brand-accent,#8bd8bd) 25%, #fff)' }
                : undefined
            }
            onClick={() => setParams({ tab: t.key })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <>
          <div className="mig-kpi-grid">
            <Link to="/migration/app/items/person/demo-person-1" className="mig-kpi">
              <div className="value">R18.5m</div>
              <div className="label">Total cover</div>
            </Link>
            <Link to="?tab=assets" className="mig-kpi" onClick={() => setParams({ tab: 'assets' })}>
              <div className="value">9</div>
              <div className="label">Assets</div>
            </Link>
            <Link to="?tab=policies" className="mig-kpi" onClick={() => setParams({ tab: 'policies' })}>
              <div className="value">6</div>
              <div className="label">Policies</div>
            </Link>
            <div className="mig-kpi" style={{ cursor: 'default' }}>
              <div className="value">2</div>
              <div className="label">Renewals</div>
            </div>
          </div>
          <p className="mig-section-label">Composition</p>
          <div className="mig-card">
            {[
              ['Car', '41%'],
              ['Home', '32%'],
              ['Contents', '15%'],
              ['Other', '12%'],
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span className="mig-muted">{k}</span>
                <strong style={{ color: 'var(--brand-primary,#243665)' }}>{v}</strong>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {tab === 'assets' ? <EntityLinks items={DEMO_ITEMS.insured_item} empty="No assets" /> : null}
      {tab === 'policies' ? <EntityLinks items={DEMO_ITEMS.policy} empty="No policies" /> : null}

      {tab === 'for-you' ? (
        <div className="mig-list">
          {[
            { t: 'Renewal coming up', s: 'Home Building · 30 days', to: '/migration/app/collections?filter=renewals' },
            { t: 'Cover gap identified', s: 'No household contents cover', to: '/migration/app/collections?filter=gaps' },
            { t: 'Optimisation opportunity', s: 'Save up to R4,200 / year', to: '/migration/app/ava' },
            { t: 'Claim update', s: 'Claim #CL-10456 · In progress', to: '/migration/app/concierge?tab=requests' },
          ].map((c) => (
            <Link key={c.t} to={c.to} className="mig-list-row" style={{ textDecoration: 'none', gridTemplateColumns: 'minmax(0,1fr)' }}>
              <div>
                <div className="title">{c.t}</div>
                <div className="sub">{c.s}</div>
              </div>
            </Link>
          ))}
          <Link to="/migration/app/ava" className="mig-btn block" style={{ textDecoration: 'none', marginTop: 8 }}>
            Review with Ava / adviser
          </Link>
        </div>
      ) : null}

      {tab === 'requests' ? <EntityLinks items={DEMO_ITEMS.concierge_request} empty="No requests" /> : null}

      {tab === 'adviser' ? (
        <div className="mig-card">
          <h3 className="mig-heading" style={{ fontSize: '1.1rem' }}>
            Sarah Naidoo
          </h3>
          <p className="mig-muted">Your dedicated insurance adviser</p>
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            <button type="button" className="mig-btn secondary block">
              Message Sarah
            </button>
            <button type="button" className="mig-btn secondary block">
              Book a call
            </button>
            <button type="button" className="mig-btn secondary block">
              Share documents
            </button>
          </div>
          <p className="mig-section-label">Your Concierge Plan</p>
          <ul style={{ fontSize: 13, margin: 0, paddingLeft: 18 }}>
            <li>Manage all your cover</li>
            <li>Proactive reviews</li>
            <li>Priority claims support</li>
            <li>Annual optimisation</li>
          </ul>
        </div>
      ) : null}

      <div className="mig-card" style={{ marginTop: 16 }}>
        <h3 className="mig-heading" style={{ fontSize: '1rem' }}>
          Continuous journeys
        </h3>
        <p className="mig-muted">Event → process mappings</p>
        <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12 }}>
          {EVENT_PROCESS_MAP.slice(0, 5).map((e) => (
            <li key={e.event} style={{ marginBottom: 6 }}>
              <strong>{e.event}</strong> → {e.process}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function EntityLinks({
  items,
  empty,
}: {
  items: Array<{ id: string; entityType: string; label: string; subtitle?: string }>
  empty: string
}) {
  if (!items?.length) return <div className="mig-card mig-muted">{empty}</div>
  return (
    <div className="mig-list">
      {items.map((i) => (
        <Link
          key={i.id}
          to={`/migration/app/items/${i.entityType}/${i.id}`}
          className="mig-list-row"
          style={{ textDecoration: 'none', gridTemplateColumns: 'minmax(0,1fr)' }}
        >
          <div>
            <div className="title">{i.label}</div>
            {i.subtitle ? <div className="sub">{i.subtitle}</div> : null}
          </div>
        </Link>
      ))}
    </div>
  )
}
