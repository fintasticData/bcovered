import { useMemo, useSyncExternalStore } from 'react'
import { SURFACE_CAPABILITY_REGISTRY } from '../../surface/data/capabilityRegistry'
import { SURFACE_COMPONENT_REGISTRY } from '../../surface/data/componentRegistry'
import { ENTITY_REGISTRY } from '../../surface/data/entityRegistry'
import { amazengaStore } from '../engine/amazengaStore'

/** Five fd-mcp dimensions kept separate — never collapse into one status. */
function dimensionsFor(cap: (typeof SURFACE_CAPABILITY_REGISTRY)[number], role: string, audience: string) {
  const entitled = cap.audiences.includes(role) || cap.audiences.includes(audience) || cap.audiences.includes('broker')
  return {
    entitled: entitled ? 'yes' : 'no',
    enabled: cap.available ? 'yes' : 'no',
    implementation_coverage: cap.execution === 'browser_demo' ? 'demo' : cap.execution,
    provider_availability: cap.execution === 'browser_demo' ? 'demo' : cap.execution === 'mcp_job' ? 'unknown' : 'connected',
    mcp_status: cap.gap?.includes('missing') ? 'missing' : cap.execution === 'browser_demo' ? 'demo-only' : 'observed',
  }
}

export function AmazengaInspect() {
  const snap = useSyncExternalStore(amazengaStore.subscribe, amazengaStore.getSnapshot, amazengaStore.getSnapshot)
  const rows = useMemo(
    () =>
      SURFACE_CAPABILITY_REGISTRY.map((cap) => ({
        key: cap.capability_key,
        family: cap.family,
        ...dimensionsFor(cap, snap.surface.role, snap.chrome.audienceMode),
        approval: cap.approval_level,
        example: cap.example_utterance ?? '',
      })),
    [snap.surface.role, snap.chrome.audienceMode],
  )

  return (
    <div>
      <h2 className="sf-section-title">Amazenga Inspect</h2>
      <p className="sf-lede">
        fd-mcp dimensions stay separate: entitled · enabled · implementation_coverage · provider_availability · mcp_status.
        Live + browser_demo refuses. Context payload is task-scoped.
      </p>

      <div className="sf-panel" style={{ marginBottom: 16 }}>
        <div className="sf-panel-head">
          <h3>Workspace context (authorised summary)</h3>
        </div>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, margin: 0 }}>
          {JSON.stringify(
            {
              audienceMode: snap.context.audienceMode,
              currentRecords: snap.context.currentRecords.length,
              recentRecords: snap.context.recentRecords.length,
              selection: snap.context.selection,
              activeComparisonRef: snap.context.activeComparisonRef,
              tray: snap.context.tray.length,
              authorisedCapabilities: snap.context.authorisedCapabilities.slice(0, 12),
              rhythmMode: snap.context.rhythmMode,
            },
            null,
            2,
          )}
        </pre>
      </div>

      <div className="sf-panel" style={{ marginBottom: 16 }}>
        <div className="sf-panel-head">
          <h3>Capabilities · {rows.length}</h3>
        </div>
        <div className="sf-table-wrap">
          <table className="sf-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Entitled</th>
                <th>Enabled</th>
                <th>Coverage</th>
                <th>Provider</th>
                <th>MCP</th>
                <th>L</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>
                    <strong>{r.key}</strong>
                    <div className="sf-muted">{r.family}</div>
                  </td>
                  <td>{r.entitled}</td>
                  <td>{r.enabled}</td>
                  <td>{r.implementation_coverage}</td>
                  <td>{r.provider_availability}</td>
                  <td>{r.mcp_status}</td>
                  <td>{r.approval}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sf-panel" style={{ marginBottom: 16 }}>
        <div className="sf-panel-head">
          <h3>Entities · {ENTITY_REGISTRY.length}</h3>
        </div>
        <ul className="sf-list">
          {ENTITY_REGISTRY.slice(0, 12).map((e) => (
            <li key={e.key}>
              <strong>{e.label}</strong> · {e.table}
            </li>
          ))}
        </ul>
      </div>

      <div className="sf-panel">
        <div className="sf-panel-head">
          <h3>Components · {SURFACE_COMPONENT_REGISTRY.length}</h3>
        </div>
        <div className="sf-suggestions">
          {SURFACE_COMPONENT_REGISTRY.filter((c) => c.enabled).map((c) => (
            <span key={c.key} className="sf-chip">
              {c.key}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
