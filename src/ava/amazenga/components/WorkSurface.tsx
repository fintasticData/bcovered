import { useState, useSyncExternalStore } from 'react'
import { DesignStudio } from '../../surface/components/DesignStudio'
import { SurfaceRenderer } from '../../surface/components/SurfaceRenderer'
import { AMAZENGA_DESK_TEMPLATES } from '../data/deskTemplates'
import { amazengaStore } from '../engine/amazengaStore'
import { AmazengaInspect } from './AmazengaInspect'
import { DesktopContextMenu } from './DesktopContextMenu'
import { DiscoverPanel } from './DiscoverPanel'
import { ChannelOps } from './ChannelOps'

export function WorkSurface() {
  const snap = useSyncExternalStore(amazengaStore.subscribe, amazengaStore.getSnapshot, amazengaStore.getSnapshot)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const surface = snap.surface
  const isExecutive = surface.prefs.layout === 'executive'

  return (
    <div
      className="az-work"
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest('button, a, input, textarea, table')) return
        e.preventDefault()
        setMenu({ x: e.clientX, y: e.clientY })
      }}
      onClick={() => setMenu(null)}
    >
      {surface.notice && (
        <div className={`sf-notice sf-notice-${surface.notice.tone}`} role="status">
          {surface.notice.message}
        </div>
      )}

      {snap.chrome.proposedLayout && (
        <div className="sf-notice sf-notice-info" role="status">
          Ava proposes layout · {snap.chrome.proposedLayout}{' '}
          <button type="button" className="sf-btn sf-btn-primary" onClick={() => amazengaStore.confirmProposedLayout()}>
            Apply
          </button>
        </div>
      )}

      {snap.nav === 'inspect' && <AmazengaInspect />}
      {snap.nav === 'studio' && <DesignStudio />}
      {snap.nav === 'discover' && (
        <>
          <DiscoverPanel />
          {/* Results only after a discovery action — avoid duplicating the catalogue above */}
          {surface.activeSpec &&
            surface.activeSpec.title &&
            !/^discover$/i.test(surface.activeSpec.title) && (
              <section className="sf-board-region az-discover-results" aria-label="Discovery results">
                <div className="sf-region-head">
                  <div>
                    <h2 className="sf-region-title">{surface.activeSpec.title}</h2>
                    <p className="sf-region-sub">Deterministic skill output</p>
                  </div>
                </div>
                <SurfaceRenderer spec={surface.activeSpec} />
              </section>
            )}
        </>
      )}
      {snap.nav === 'channels' && <ChannelOps />}

      {snap.nav === 'desks' && (
        <div>
          <h2 className="sf-section-title">
            AZ Desks · {snap.chrome.audienceMode === 'broker' ? 'Broker' : 'Customer'} sub-role
          </h2>
          <p className="sf-lede">
            One developer login. Broker and Customer each keep their own Current list, working tray, conversation and
            saved desks. Switching the toggle auto-saves and restores. Templates never carry confidential client data.
          </p>
          <button
            type="button"
            className="az-btn az-btn-primary"
            style={{ marginBottom: 12 }}
            onClick={() => amazengaStore.saveActiveSubRoleProfile()}
          >
            Save {snap.chrome.audienceMode === 'broker' ? 'Broker' : 'Customer'} profile now
          </button>
          <div className="sf-suggestions" style={{ marginBottom: 16 }}>
            {AMAZENGA_DESK_TEMPLATES.filter((d) => d.audience.includes(snap.chrome.audienceMode)).map((d) => (
              <button key={d.id} type="button" className="sf-chip" onClick={() => amazengaStore.applyDeskTemplate(d.id)}>
                {d.title}
              </button>
            ))}
          </div>
          <h3 className="sf-section-title">Saved instances</h3>
          <ul className="sf-list">
            {!snap.deskInstances.length && <li className="sf-muted">No desk instances yet</li>}
            {snap.deskInstances.map((d) => (
              <li key={d.id}>
                <button type="button" className="sf-list-item" onClick={() => amazengaStore.reopenDeskInstance(d.id)}>
                  <strong>{d.title}</strong>
                  <span className="sf-muted">
                    {d.prefs.layout} · {d.currentRecords.length} records
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {snap.nav === 'pursuits' && (
        <div>
          <h2 className="sf-section-title">Pursuits</h2>
          <ul className="sf-list">
            {!surface.pursuits.length && <li className="sf-muted">No pursuits yet</li>}
            {surface.pursuits.map((p) => (
              <li key={p.id}>
                <strong>{p.title}</strong>
                <div className="sf-muted">
                  {p.status} · {p.context.selectedIds.length} selected
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(snap.nav === 'my_day' ||
        snap.nav === 'growth' ||
        snap.nav === 'workspace' ||
        snap.nav === 'quotes' ||
        snap.nav === 'policies') && (
        <>
          {!isExecutive && (
            <section className="sf-chat-log" style={{ display: 'flex', flexDirection: 'column', gap: 6 }} aria-label="Conversation">
              <div className="sf-region-head">
                <div>
                  <h2 className="sf-region-title">Conversation</h2>
                  <p className="sf-region-sub">
                    {snap.chrome.audienceMode === 'customer' ? 'Customer view' : 'Broker view'} · recent asks with Ava
                  </p>
                </div>
                <span className="sf-region-meta">{snap.chrome.rhythmMode}</span>
              </div>
              {surface.messages.slice(-4).length === 0 ? (
                <div className="sf-chat-empty">No asks yet — use Quotes, Policy Management, Discover, or type below.</div>
              ) : (
                surface.messages.slice(-4).map((m) => (
                  <div key={m.id} className={`sf-msg sf-msg-${m.role}`}>
                    <div className="sf-muted" style={{ fontSize: '0.65rem', marginBottom: 2 }}>
                      {m.role === 'user' ? 'You' : 'Ava'}
                    </div>
                    <div>{m.text}</div>
                  </div>
                ))
              )}
            </section>
          )}

          <section className={`sf-board-region${isExecutive ? ' az-executive-compose' : ''}`} aria-label="Work surface">
            <div className="sf-region-head">
              <div>
                <h2 className="sf-region-title">Work surface</h2>
                <p className="sf-region-sub">
                  {surface.activeSpec?.title ??
                    (snap.nav === 'quotes'
                      ? 'Quotes'
                      : snap.nav === 'policies'
                        ? 'Policy management'
                        : 'My Day')}
                  {' · '}
                  {snap.currentRecords.length
                    ? `${snap.currentRecords.length} current record(s)`
                    : 'composed from your last ask'}
                  {isExecutive ? ' · Executive desk (KPIs + grid; comparison on surface)' : ''}
                </p>
              </div>
              <span className="sf-region-meta" style={{ textTransform: 'capitalize' }}>
                {surface.prefs.layout} · {snap.tray.length} in tray
              </span>
            </div>
            <SurfaceRenderer spec={surface.activeSpec} />
          </section>
        </>
      )}

      {menu && <DesktopContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)} />}
    </div>
  )
}
