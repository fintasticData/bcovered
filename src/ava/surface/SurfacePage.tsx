import { useEffect, useRef, useSyncExternalStore } from 'react'
import { DesignStudio } from './components/DesignStudio'
import { InspectionPanel } from './components/InspectionPanel'
import { SurfaceRenderer } from './components/SurfaceRenderer'
import { WorkingContextPanel } from './components/WorkingContextPanel'
import { formatFilters } from './formatFilters'
import { surfaceStore } from './engine/surfaceStore'

export default function SurfacePage() {
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const inputRef = useRef<HTMLInputElement>(null)
  const liveRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    liveRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [snap.messages.length, snap.activeSpec?.correlationId])

  const lastAva = [...snap.messages].reverse().find((m) => m.role === 'ava')
  const showWork = snap.nav === 'my_day' || snap.nav === 'workspace'
  const boardTitle = snap.activeSpec?.title ?? (snap.nav === 'my_day' ? 'My Day' : 'Workspace')
  const showContextRail = true

  return (
    <div className="sf-body">
      {snap.notice && (
        <div className={`sf-notice sf-notice-${snap.notice.tone}`} role="status">
          <div className="flex items-start justify-between gap-3">
            <p style={{ margin: 0 }}>{snap.notice.message}</p>
            <button type="button" className="sf-btn sf-btn-ghost" onClick={() => surfaceStore.dismissNotice()} aria-label="Dismiss">
              ×
            </button>
          </div>
        </div>
      )}

      <div className={`sf-workspace sf-width-${snap.prefs.width}`}>
        {snap.nav === 'studio' && <DesignStudio />}
        {snap.nav === 'inspect' && <InspectionPanel />}

        {snap.nav === 'pursuits' && (
          <div>
            <h2 className="sf-section-title">Pursuits</h2>
            <p className="sf-lede">Long-running work keeps filters, selection and conversation context so you can resume without rebuilding the board.</p>
            {snap.pursuits.length ? (
              <ul className="sf-list">
                {snap.pursuits.map((p) => (
                  <li key={p.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <strong>{p.title}</strong>
                        <div className="sf-muted" style={{ textTransform: 'capitalize' }}>
                          {p.status} · {p.context.selectedIds.length} selected · {formatFilters(p.context.filters)}
                        </div>
                        {p.context.conversationSnippet && (
                          <div className="sf-muted" style={{ marginTop: 4 }}>
                            “{p.context.conversationSnippet}”
                          </div>
                        )}
                      </div>
                      {p.status !== 'archived' && (
                        <button type="button" className="sf-btn" onClick={() => surfaceStore.archivePursuit(p.id)}>
                          Archive
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="sf-empty">
                <h3>No pursuits yet</h3>
                <p className="sf-muted">Ask Ava to prepare bulk endorsements or create a renewal-team workspace — lasting work lands here.</p>
                <div className="sf-actions">
                  <button type="button" className="sf-btn sf-btn-primary" onClick={() => surfaceStore.submit('Prepare endorsements for the selected vehicles')}>
                    Start a bulk revalue
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {snap.nav === 'saved' && (
          <div>
            <h2 className="sf-section-title">Saved views</h2>
            <p className="sf-lede">Reopen a composed workspace with layout, filters and selection intact.</p>
            {snap.saved.length ? (
              <ul className="sf-list">
                {snap.saved.map((s) => (
                  <li key={s.id}>
                    <div className="flex items-start justify-between gap-3">
                      <button type="button" className="sf-list-item" onClick={() => surfaceStore.reopenSaved(s.id)}>
                        <strong>{s.title}</strong>
                        <span className="sf-muted">
                          {new Date(s.createdAt).toLocaleString()} · {s.prefs.layout} · {s.selectedIds.length} selected
                        </span>
                      </button>
                      <button type="button" className="sf-btn sf-btn-danger" onClick={() => surfaceStore.deleteSaved(s.id)}>
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="sf-empty">
                <h3>Nothing saved yet</h3>
                <p className="sf-muted">When a workspace is useful, tell Ava: “Save this as my Monday workspace.”</p>
              </div>
            )}
          </div>
        )}

        {showWork && (
          <div className="sf-workspace-inner">
            <div>
              {!snap.onboardingDismissed && snap.nav === 'my_day' && (
                <div className="sf-onboarding">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3>Welcome to Ava Surface</h3>
                      <p className="sf-muted" style={{ margin: 0 }}>
                        Tell Ava what you want to accomplish. She composes a workspace from registered capabilities — no new page for each question.
                        Switch layouts anytime; your conversation and selection stay put.
                      </p>
                    </div>
                    <button type="button" className="sf-btn" onClick={() => surfaceStore.dismissOnboarding()}>
                      Got it
                    </button>
                  </div>
                </div>
              )}

              <section className="sf-chat-log" aria-label="Conversation">
                <div className="sf-region-head">
                  <div>
                    <h2 className="sf-region-title">Conversation</h2>
                    <p className="sf-region-sub">Recent asks with Ava · kept when you change layout</p>
                  </div>
                  {snap.messages.length > 0 && (
                    <span className="sf-region-meta">{Math.min(snap.messages.length, 6)} shown</span>
                  )}
                </div>
                {snap.messages.length === 0 ? (
                  <div className="sf-chat-empty">
                    No asks yet. Use a suggestion below or type what you want to accomplish.
                  </div>
                ) : (
                  snap.messages.slice(-6).map((m) => (
                    <div key={m.id} className={`sf-msg sf-msg-${m.role}`}>
                      <div className="sf-muted" style={{ fontSize: '0.65rem', marginBottom: 2, textTransform: 'capitalize' }}>
                        {m.role === 'ava' ? 'Ava' : 'You'} · {new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div>{m.text}</div>
                    </div>
                  ))
                )}
              </section>

              {snap.prefs.layout !== 'conversation' && lastAva && (
                <p className="sf-ava-voice" aria-live="polite">
                  <strong>Ava · </strong>
                  {lastAva.text}
                </p>
              )}

              <section className="sf-board-region" aria-label="Work surface" ref={liveRef}>
                <div className="sf-region-head">
                  <div>
                    <h2 className="sf-region-title">Work surface</h2>
                    <p className="sf-region-sub">
                      {boardTitle}
                      {snap.nav === 'my_day' ? ' · morning attention board' : ' · composed from your last ask'}
                    </p>
                  </div>
                  <span className="sf-region-meta" style={{ textTransform: 'capitalize' }}>
                    {snap.prefs.layout} layout
                  </span>
                </div>
                <SurfaceRenderer spec={snap.activeSpec} />
              </section>
            </div>

            {showContextRail && <WorkingContextPanel />}
          </div>
        )}
      </div>

      <div className="sf-composer-wrap">
        <div className="sf-composer-label-row">
          <span className="sf-region-title" style={{ fontSize: '0.78rem' }}>
            Ask Ava
          </span>
          <span className="sf-region-sub">Natural language · registered capabilities only</span>
        </div>
        <form
          className="sf-composer"
          onSubmit={(e) => {
            e.preventDefault()
            surfaceStore.submit()
            inputRef.current?.focus()
          }}
        >
          <input
            ref={inputRef}
            value={snap.composer}
            onChange={(e) => surfaceStore.setComposer(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault()
                surfaceStore.submit()
              }
            }}
            placeholder="Ask Ava what you want to accomplish…"
            aria-label="Ask Ava"
            disabled={snap.busy}
            autoComplete="off"
          />
          <button type="submit" className="sf-btn sf-btn-primary" disabled={snap.busy || !snap.composer.trim()}>
            {snap.busy ? 'Working…' : 'Send'}
          </button>
        </form>
        <div className="sf-trust-bar">
          <span>
            {snap.environment === 'demo'
              ? 'Demo book · synthetic records · no live policy writes'
              : 'Live mode · demo-only tools refuse instead of falling back'}
            {snap.busy && (
              <span className="sf-busy" style={{ marginLeft: 10 }}>
                <span className="sf-busy-dot" /> Ava is composing
              </span>
            )}
          </span>
          <span>
            {snap.selectedIds.length ? `${snap.selectedIds.length} selected · ` : ''}
            ⌘/Ctrl+Enter to send
          </span>
        </div>
      </div>
    </div>
  )
}
