import { useSyncExternalStore } from 'react'
import { formatFilters } from '../formatFilters'
import { surfaceStore } from '../engine/surfaceStore'
import { SURFACE_PALETTES } from '../themes/palettes'

/** Always-labelled working context — fills the empty right space the Conversation layout used to leave blank. */
export function WorkingContextPanel() {
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const palette = SURFACE_PALETTES[snap.prefs.theme] ?? SURFACE_PALETTES.bcovered
  const boardTitle = snap.activeSpec?.title ?? (snap.nav === 'my_day' ? 'My Day' : 'Workspace')
  const activePursuits = snap.pursuits.filter((p) => p.status === 'active')

  return (
    <aside className="sf-rail" aria-label="Working context">
      <div className="sf-rail-label-row">
        <h3>Working context</h3>
        <span className="sf-eyebrow-inline">What Ava is using</span>
      </div>

      <div className="sf-rail-meta">
        <div className="sf-rail-block">
          <strong>On screen now</strong>
          <div>{boardTitle}</div>
          {snap.activeSpec?.summary && <div className="sf-muted">{snap.activeSpec.summary}</div>}
        </div>

        <div className="sf-rail-block">
          <strong>Working on</strong>
          {snap.selectedIds.length ? (
            <>
              <div>
                {snap.selectedIds.length} selected record{snap.selectedIds.length === 1 ? '' : 's'}
              </div>
              <button type="button" className="sf-btn" style={{ marginTop: 6 }} onClick={() => surfaceStore.clearSelection()}>
                Clear selection
              </button>
            </>
          ) : (
            <div className="sf-muted">Nothing selected — tick rows to act in bulk</div>
          )}
        </div>

        <div className="sf-rail-block">
          <strong>Filters</strong>
          <div>{formatFilters(snap.filters)}</div>
        </div>

        <div className="sf-rail-block">
          <strong>Layout & look</strong>
          <div>
            {palette.label} · {snap.prefs.layout} · {snap.prefs.density}
          </div>
          <div className="sf-muted">Change via layout chips or Design studio — data stays put</div>
        </div>

        <div className="sf-rail-block">
          <strong>History</strong>
          <div>
            {snap.historyPast.length} back · {snap.historyFuture.length} forward
          </div>
          <div className="sf-muted">Back/Forward restores views only — not business transactions</div>
        </div>

        <div className="sf-rail-block">
          <strong>Data mode</strong>
          <div style={{ textTransform: 'capitalize' }}>
            {snap.environment} book · role {snap.role}
          </div>
          <div className="sf-muted">
            {snap.environment === 'demo' ? 'Synthetic records only' : 'Live · demo tools refuse'}
          </div>
        </div>

        {!!activePursuits.length && (
          <div className="sf-rail-block">
            <strong>Active pursuits</strong>
            <div>{activePursuits.map((p) => p.title).join(' · ')}</div>
          </div>
        )}
      </div>
    </aside>
  )
}
