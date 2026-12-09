import { useSyncExternalStore } from 'react'
import { SURFACE_CAPABILITY_REGISTRY } from '../data/capabilityRegistry'
import { SURFACE_COMPONENT_REGISTRY } from '../data/componentRegistry'
import { BUSINESS_GLOSSARY, ENTITY_REGISTRY, RELATIONSHIP_REGISTRY } from '../data/entityRegistry'
import { PROCESS_REGISTRY } from '../data/processRegistry'
import { surfaceStore } from '../engine/surfaceStore'
import { listBulkJobs } from '../services/bulkFramework'

export function InspectionPanel() {
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const tabs = [
    ['capabilities', 'Capabilities'],
    ['entities', 'Entities'],
    ['components', 'Components'],
    ['bulk', 'Bulk jobs'],
    ['gaps', 'Gaps'],
  ] as const

  const available = SURFACE_CAPABILITY_REGISTRY.filter((c) => c.available).length
  const bulkJobs = listBulkJobs().length ? listBulkJobs() : snap.bulkJobs

  return (
    <div className="sf-inspect">
      <h2 className="sf-section-title">Inspection</h2>
      <p className="sf-lede">
        Transparent view of what Ava can accomplish — registered capabilities, entities, display components and execution
        history. This is for brokers, admins and builders validating the Surface contract.
      </p>

      <div className="sf-kpi-row" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="sf-kpi" style={{ cursor: 'default' }}>
          <span className="sf-kpi-label">Capabilities</span>
          <span className="sf-kpi-value">
            {available}/{SURFACE_CAPABILITY_REGISTRY.length}
          </span>
        </div>
        <div className="sf-kpi" style={{ cursor: 'default' }}>
          <span className="sf-kpi-label">Components</span>
          <span className="sf-kpi-value">{SURFACE_COMPONENT_REGISTRY.filter((c) => c.enabled).length}</span>
        </div>
        <div className="sf-kpi" style={{ cursor: 'default' }}>
          <span className="sf-kpi-label">Entities</span>
          <span className="sf-kpi-value">{ENTITY_REGISTRY.length}</span>
        </div>
      </div>

      <div className="sf-suggestions">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={snap.inspectTab === id ? 'sf-chip sf-chip-active' : 'sf-chip'}
            onClick={() => surfaceStore.setInspectTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {snap.inspectTab === 'capabilities' && (
        <div className="sf-panel">
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Capability</th>
                  <th>Purpose</th>
                  <th>Bulk</th>
                  <th>Approval</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {SURFACE_CAPABILITY_REGISTRY.map((c) => (
                  <tr key={c.capability_key}>
                    <td>
                      <code style={{ fontSize: '0.7rem' }}>{c.capability_key}</code>
                    </td>
                    <td>{c.business_purpose}</td>
                    <td>{c.bulk_support ? 'Yes' : '—'}</td>
                    <td>L{c.approval_level}</td>
                    <td>{c.available ? 'Available' : c.gap ?? 'Unavailable'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {snap.inspectTab === 'entities' && (
        <div className="sf-stack">
          <div className="sf-panel">
            <div className="sf-panel-head">
              <h3>Business entities</h3>
            </div>
            <ul className="sf-list">
              {ENTITY_REGISTRY.map((e) => (
                <li key={e.key}>
                  <strong>{e.label}</strong> · <code>{e.table}</code>
                  <div className="sf-muted">{e.glossary}</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="sf-panel">
            <div className="sf-panel-head">
              <h3>Relationships</h3>
            </div>
            <ul className="sf-list">
              {RELATIONSHIP_REGISTRY.map((r) => (
                <li key={r.id}>
                  {r.from} {r.cardinality} {r.to}
                  {r.via ? ` via ${r.via}` : ''} — {r.description}
                </li>
              ))}
            </ul>
          </div>
          <div className="sf-panel">
            <div className="sf-panel-head">
              <h3>Processes</h3>
            </div>
            <ul className="sf-list">
              {PROCESS_REGISTRY.map((p) => (
                <li key={p.key}>
                  <strong>{p.label}</strong>
                  <div className="sf-muted">{p.steps.join(' → ')}</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="sf-panel">
            <div className="sf-panel-head">
              <h3>Glossary</h3>
            </div>
            <ul className="sf-list">
              {Object.entries(BUSINESS_GLOSSARY).map(([k, v]) => (
                <li key={k}>
                  <strong>{k}</strong> — {v}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {snap.inspectTab === 'components' && (
        <div className="sf-panel">
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Category</th>
                  <th>Bulk</th>
                  <th>Expand</th>
                </tr>
              </thead>
              <tbody>
                {SURFACE_COMPONENT_REGISTRY.map((c) => (
                  <tr key={c.key}>
                    <td>
                      <code style={{ fontSize: '0.7rem' }}>{c.key}</code>
                      <div className="sf-muted">{c.description}</div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{c.category}</td>
                    <td>{c.supportsBulk ? 'Yes' : '—'}</td>
                    <td>{c.supportsExpand ? 'Yes' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {snap.inspectTab === 'bulk' && (
        <div className="sf-panel">
          {bulkJobs.length ? (
            <ul className="sf-list">
              {bulkJobs.map((j) => (
                <li key={j.id}>
                  <strong>{j.title}</strong> · <span style={{ textTransform: 'capitalize' }}>{j.status}</span> ·{' '}
                  {j.records.length} rows
                  <div className="sf-muted">{j.summary}</div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="sf-empty">
              <h3>No bulk jobs yet</h3>
              <p className="sf-muted">Prepare endorsements from an over-insured review to see preview, approval and outcomes here.</p>
            </div>
          )}
        </div>
      )}

      {snap.inspectTab === 'gaps' && (
        <div className="sf-panel">
          <ul className="sf-list">
            {SURFACE_CAPABILITY_REGISTRY.filter((c) => !c.available || c.gap).map((c) => (
              <li key={c.capability_key}>
                <code style={{ fontSize: '0.7rem' }}>{c.capability_key}</code> — {c.gap ?? 'unavailable'}
              </li>
            ))}
            <li>Live personal valuations may be empty — demo fixtures are explicit; live mode refuses demo-only tools.</li>
            <li>QE compare_quotes remains gated until the provider key is live.</li>
            <li>Surface turn routing is deterministic for the PoC ladder; Flash interpret can extend open utterances next.</li>
          </ul>
        </div>
      )}
    </div>
  )
}
