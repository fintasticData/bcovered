import { useSyncExternalStore } from 'react'
import { channelStore } from '../../channels/channelStore'
import { amazengaStore } from '../engine/amazengaStore'

export function ChannelOps() {
  const requests = useSyncExternalStore(channelStore.subscribe, channelStore.getSnapshot, channelStore.getSnapshot)

  return (
    <div className="az-channels" aria-label="Channel Inbox">
      <header className="sf-region-head">
        <div>
          <h2 className="sf-region-title">Channel Inbox</h2>
          <p className="sf-region-sub">
            Email gateway · DataFlow / ActionFlow · autonomy gates · audit without raw PII dumps
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="az-btn az-btn-primary"
            onClick={() => {
              channelStore.runSyntheticMailbox()
              amazengaStore.pushHistory('Synthetic mailbox ingested')
            }}
          >
            Run synthetic mailbox
          </button>
        </div>
      </header>

      {!requests.length && (
        <p className="sf-muted">No channel requests yet — run the synthetic B-Covered mailbox PoC.</p>
      )}

      <div className="az-channel-table-wrap">
        <table className="sf-table az-channel-table">
          <thead>
            <tr>
              <th>Received</th>
              <th>Subject</th>
              <th>Intent</th>
              <th>Flow</th>
              <th>Capability</th>
              <th>Auth</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.receivedAt).toLocaleString()}</td>
                <td>
                  <strong>{r.subject ?? '(no subject)'}</strong>
                  <div className="sf-muted">{r.fromDisplayName ?? r.fromAddress}</div>
                </td>
                <td>{r.intent ?? '—'}</td>
                <td>{r.flow ?? '—'}</td>
                <td className="sf-muted">{r.matchedCapability ?? '—'}</td>
                <td>{r.authStatus}</td>
                <td>
                  <span className={`az-status az-status-${r.status}`}>{r.status}</span>
                  {r.exception && <div className="sf-muted">{r.exception}</div>}
                  {r.responseSummary && <div className="sf-muted">{r.responseSummary}</div>}
                </td>
                <td>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    <button type="button" className="az-chip" onClick={() => channelStore.claim(r.id, 'broker-staff')}>
                      Claim
                    </button>
                    {(r.status === 'needs_approval' || r.status === 'proposed' || r.status === 'pending') && (
                      <button type="button" className="az-chip active" onClick={() => channelStore.approve(r.id)}>
                        Approve L4
                      </button>
                    )}
                  </div>
                  <details style={{ marginTop: 6 }}>
                    <summary className="sf-muted">Audit</summary>
                    <ul className="sf-list">
                      {r.audit.map((a, i) => (
                        <li key={i}>
                          {a.event}
                          {a.detail ? ` · ${a.detail}` : ''}
                        </li>
                      ))}
                    </ul>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
