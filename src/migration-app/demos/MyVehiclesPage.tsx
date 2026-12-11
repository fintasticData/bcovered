import { Link } from 'react-router-dom'
import { DEMO_VEHICLES } from './callMeBack/data'
import { useDemoRecords } from '../services/demoRecordStore'

export default function MyVehiclesPage() {
  const saved = useDemoRecords('vehicle')

  return (
    <div>
      <p className="mig-muted">
        <Link to="/migration/app/demos">Demos</Link> / My Vehicles
      </p>
      <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
        My Vehicles
      </h2>
      <p className="mig-muted" style={{ marginBottom: 12 }}>
        {DEMO_VEHICLES.length} seed + {saved.length} DEMO saved · ask Ava “add a vehicle…” to create more
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <Link to="/migration/app/ava" className="mig-chip">
          Ask Ava · add vehicle
        </Link>
        <Link to="/migration/app/demos/call-me-back" className="mig-chip">
          Call me back quote
        </Link>
      </div>

      {saved.length > 0 ? (
        <>
          <p className="mig-section-label">Saved via Ava (DEMO)</p>
          <div className="mig-list" style={{ marginBottom: 14 }}>
            {saved.map((r) => (
              <Link
                key={r.id}
                to="/migration/app/ava"
                className="mig-list-row"
                style={{ textDecoration: 'none', gridTemplateColumns: 'minmax(0,1fr) auto' }}
              >
                <div>
                  <div className="title">{r.title}</div>
                  <div className="sub">{r.summary}</div>
                </div>
                <span className="mig-demo-pill">DEMO</span>
              </Link>
            ))}
          </div>
        </>
      ) : null}

      <p className="mig-section-label">Seed demo vehicles</p>
      <div className="mig-list">
        {DEMO_VEHICLES.map((v) => (
          <Link
            key={v.id}
            to={`/migration/app/items/insured_item/${v.id === 'veh-hilux' ? 'demo-hilux' : v.id}`}
            className="mig-list-row"
            style={{ textDecoration: 'none', gridTemplateColumns: 'minmax(0,1fr) auto' }}
          >
            <div>
              <div className="title">{v.makeModel}</div>
              <div className="sub">
                {v.year} · {v.plate} · {v.cover}
              </div>
            </div>
            <span className="mig-badge">{v.valueLabel}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
