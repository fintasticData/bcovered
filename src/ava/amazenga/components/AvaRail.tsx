import { useSyncExternalStore } from 'react'
import {
  Compass,
  FileText,
  FlaskConical,
  Inbox,
  LayoutTemplate,
  Network,
  Radar,
  Save,
  Shield,
  Sparkles,
  Target,
} from 'lucide-react'
import { surfaceStore } from '../../surface/engine/surfaceStore'
import { amazengaStore } from '../engine/amazengaStore'
import type { AmazengaNav } from '../types'

const WORK: Array<{ id: AmazengaNav; label: string; icon: typeof Sparkles; flagship?: boolean; brokerOnly?: boolean }> = [
  { id: 'my_day', label: 'My Day', icon: Sparkles },
  { id: 'growth', label: 'Growth Radar', icon: Radar, flagship: true, brokerOnly: true },
  { id: 'discover', label: 'Discover', icon: Compass, flagship: true },
  { id: 'quotes', label: 'Quotes', icon: FileText, flagship: true },
  { id: 'policies', label: 'Policy Management', icon: Shield, flagship: true },
  { id: 'workspace', label: 'Workspace', icon: LayoutTemplate },
  { id: 'pursuits', label: 'Pursuits', icon: Target },
  { id: 'desks', label: 'Saved desks', icon: Save },
  { id: 'channels', label: 'Channel Inbox', icon: Inbox },
]

const LAB: Array<{ id: AmazengaNav; label: string; icon: typeof Network }> = [
  { id: 'inspect', label: 'Inspect', icon: Network },
  { id: 'studio', label: 'Design studio', icon: FlaskConical },
]

export function AvaRail() {
  const snap = useSyncExternalStore(amazengaStore.subscribe, amazengaStore.getSnapshot, amazengaStore.getSnapshot)
  const surface = snap.surface
  const collapsed = snap.chrome.railSide === 'collapsed'
  const recentMsgs = surface.messages.slice(-4)
  const focusNav = snap.nav === 'discover' || snap.nav === 'channels'

  return (
    <aside className="az-rail" aria-label="Ava intelligence rail">
      <div className="az-rail-brand">
        <strong>{collapsed ? 'AZ' : 'Amazenga'}</strong>
        {!collapsed && <span>Ava · Online</span>}
      </div>

      {!collapsed && (
        <div className="az-audience" role="group" aria-label="Sub-role profiles">
          <button
            type="button"
            className={snap.chrome.audienceMode === 'broker' ? 'active' : ''}
            onClick={() => amazengaStore.setAudience('broker')}
          >
            Broker
          </button>
          <button
            type="button"
            className={snap.chrome.audienceMode === 'customer' ? 'active' : ''}
            onClick={() => amazengaStore.setAudience('customer')}
          >
            Customer
          </button>
          <p className="az-muted" style={{ fontSize: 11, margin: '6px 0 0', lineHeight: 1.35 }}>
            Auto-saves tray &amp; desks per sub-role
          </p>
        </div>
      )}

      <div className="az-rail-scroll">
        {WORK.filter((item) => !(item.brokerOnly && snap.chrome.audienceMode === 'customer')).map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`az-nav-btn${snap.nav === item.id ? ' active' : ''}`}
              title={item.label}
              onClick={() => {
                amazengaStore.setNav(item.id)
                if (item.id === 'my_day') surfaceStore.showMyDay(snap.chrome.audienceMode)
                if (item.id === 'growth') void amazengaStore.submit('Open Growth Radar')
                if (item.id === 'quotes') void amazengaStore.submit('Show my quotes')
                if (item.id === 'policies') void amazengaStore.submit('Open policy management')
                // Discover: open calm entry — do not auto-dump catalogue surface
              }}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && <span>{item.label}</span>}
            </button>
          )
        })}

        {!collapsed && (
          <>
            <div className="az-section-label">Ava</div>
            <div className="az-rail-chat" aria-live="polite">
              {recentMsgs.length === 0 && <div className="az-muted">Ask below.</div>}
              {recentMsgs.map((m) => (
                <div key={m.id} className={`az-rail-msg az-rail-msg-${m.role}`}>
                  <strong>{m.role === 'user' ? 'You' : 'Ava'}</strong>
                  <span>{m.text.length > 120 ? `${m.text.slice(0, 120)}…` : m.text}</span>
                </div>
              ))}
            </div>

            {!focusNav && (
              <>
                <div className="az-section-label">Lab</div>
                {LAB.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`az-nav-btn${snap.nav === item.id ? ' active' : ''}`}
                      onClick={() => amazengaStore.setNav(item.id)}
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                      {item.label}
                    </button>
                  )
                })}
              </>
            )}
          </>
        )}
      </div>

      <div className="az-composer">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void amazengaStore.submit()
          }}
        >
          {!collapsed && (
            <input
              value={surface.composer}
              onChange={(e) => surfaceStore.setComposer(e.target.value)}
              placeholder="Ask Ava…"
              aria-label="Ask Ava"
            />
          )}
          <button type="submit" className="az-btn az-btn-primary" disabled={surface.busy}>
            {collapsed ? '→' : 'Send'}
          </button>
        </form>
      </div>
    </aside>
  )
}
