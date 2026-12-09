import { useSyncExternalStore } from 'react'
import { surfaceStore } from '../engine/surfaceStore'
import {
  AMAZENGA_DENSITIES,
  AMAZENGA_LAYOUTS,
  SURFACE_PALETTES,
  type SurfaceDensity,
  type SurfaceLayoutMode,
  type SurfacePaletteId,
} from '../themes/palettes'

const FEATURED: SurfacePaletteId[] = ['bcovered', 'bcovered_navy', 'amazenga_zen', 'executive']
const REST = (Object.keys(SURFACE_PALETTES) as SurfacePaletteId[]).filter((id) => !FEATURED.includes(id))

/** Live-subscribed appearance widget — same prefs store as Design Studio / header. */
export function WorkspaceControls() {
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const active = SURFACE_PALETTES[snap.prefs.theme] ?? SURFACE_PALETTES.bcovered

  return (
    <div className="sf-panel sf-workspace-controls">
      <div className="sf-panel-head">
        <h3>Layout &amp; theme</h3>
        <span className="sf-badge">Presentation only</span>
      </div>
      <p className="sf-muted" style={{ marginTop: 0 }}>
        Changes apply immediately across the shell. Conversation, selection and business data stay put. Active now:{' '}
        <strong>
          {active.label} · {snap.prefs.layout} · {snap.prefs.density}
        </strong>
      </p>

      <div className="sf-ctrl-block">
        <div className="sf-region-head">
          <h4 className="sf-region-title">Workspace layout</h4>
          <span className="sf-region-meta">How the desktop is arranged</span>
        </div>
        <div className="sf-suggestions">
          {AMAZENGA_LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={snap.prefs.layout === l.id ? 'sf-chip sf-chip-active' : 'sf-chip'}
              title={l.blurb}
              onClick={() => surfaceStore.setLayout(l.id as SurfaceLayoutMode)}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sf-ctrl-block">
        <div className="sf-region-head">
          <h4 className="sf-region-title">Colour theme</h4>
          <span className="sf-region-meta">Official B Covered CI · experiments labelled separately</span>
        </div>
        <div className="sf-sakura-callout">
          <div>
            <strong>B Covered</strong>
            <div className="sf-muted">Cello `#243665` · Vista `#8BD8BD`</div>
          </div>
          <button
            type="button"
            className={snap.prefs.theme === 'bcovered' ? 'sf-btn sf-btn-primary' : 'sf-btn'}
            onClick={() => surfaceStore.setTheme('bcovered')}
          >
            {snap.prefs.theme === 'bcovered' ? 'B Covered active' : 'Apply B Covered'}
          </button>
        </div>
        <div className="sf-suggestions">
          {[...FEATURED, ...REST].map((id) => {
            const t = SURFACE_PALETTES[id].tokens
            return (
              <button
                key={id}
                type="button"
                className={snap.prefs.theme === id ? 'sf-chip sf-chip-active' : 'sf-chip'}
                onClick={() => surfaceStore.setTheme(id)}
                title={SURFACE_PALETTES[id].label}
              >
                <span className="sf-palette-swatch" aria-hidden>
                  <i style={{ background: t.navBg }} />
                  <i style={{ background: t.accent }} />
                  <i style={{ background: t.success }} />
                </span>
                {SURFACE_PALETTES[id].label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="sf-ctrl-block">
        <div className="sf-region-head">
          <h4 className="sf-region-title">Information density</h4>
          <span className="sf-region-meta">Zen → Power user</span>
        </div>
        <div className="sf-suggestions">
          {AMAZENGA_DENSITIES.map((d) => (
            <button
              key={d}
              type="button"
              className={snap.prefs.density === d ? 'sf-chip sf-chip-active' : 'sf-chip'}
              onClick={() => surfaceStore.setDensity(d as SurfaceDensity)}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
