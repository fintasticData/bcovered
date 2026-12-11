import { Link } from 'react-router-dom'
import { DEMO_VEHICLES } from './callMeBack/data'

export default function MyVehiclesPage() {
  return (
    <div>
      <p className="mig-muted">
        <Link to="/migration/app/demos">Demos</Link> / My Vehicles
      </p>
      <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
        My Vehicles
      </h2>
      <p className="mig-muted" style={{ marginBottom: 12 }}>
        {DEMO_VEHICLES.length} vehicles · demo collection
      </p>

      <Link to="/migration/app/demos/call-me-back" className="mig-btn block" style={{ textDecoration: 'none', marginBottom: 14 }}>
        Call me back — get a quote
      </Link>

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
