import { useSyncExternalStore } from 'react'
import {
  AMAZENGA_DENSITIES,
  AMAZENGA_LAYOUTS,
  SURFACE_PALETTES,
  type SurfacePaletteId,
  type SurfaceWidth,
} from '../themes/palettes'
import { surfaceStore } from '../engine/surfaceStore'

const LAYOUTS = AMAZENGA_LAYOUTS
const DENSITIES = AMAZENGA_DENSITIES
const WIDTHS: SurfaceWidth[] = ['focused', 'full']

export function DesignStudio() {
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const cfg = `${SURFACE_PALETTES[snap.prefs.theme].label} · ${snap.prefs.layout} · ${snap.prefs.density} · ${snap.prefs.width}`

  return (
    <div className="sf-studio">
      <h2 className="sf-section-title">Surface design studio</h2>
      <p className="sf-lede">
        Presentation preferences stay independent of MCP capabilities and Ava’s decisions. Switching layouts never drops
        conversation, filters or selection.
      </p>

      <div className="sf-panel">
        <div className="sf-panel-head">
          <h3>Workspace layout</h3>
        </div>
        <div className="sf-suggestions">
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={snap.prefs.layout === l.id ? 'sf-chip sf-chip-active' : 'sf-chip'}
              title={l.blurb}
              onClick={() => surfaceStore.setLayout(l.id)}
            >
              {l.id}
            </button>
          ))}
        </div>
        <p className="sf-muted" style={{ marginTop: 8 }}>
          {LAYOUTS.find((l) => l.id === snap.prefs.layout)?.blurb}
        </p>
      </div>

      <div className="sf-panel">
        <div className="sf-panel-head">
          <h3>Colour palette</h3>
        </div>
        <div className="sf-sakura-callout">
          <div>
            <strong>B Covered</strong>
            <div className="sf-muted">Cello Blue · Vista Blue · official CI (approved themes only for branded chrome)</div>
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
          {(Object.keys(SURFACE_PALETTES) as SurfacePaletteId[]).map((id) => {
            const t = SURFACE_PALETTES[id].tokens
            return (
              <button
                key={id}
                type="button"
                className={snap.prefs.theme === id ? 'sf-chip sf-chip-active' : 'sf-chip'}
                onClick={() => surfaceStore.setTheme(id)}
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

      <div className="sf-panel">
        <div className="sf-panel-head">
          <h3>Density & width</h3>
        </div>
        <div className="sf-suggestions">
          {DENSITIES.map((d) => (
            <button
              key={d}
              type="button"
              className={snap.prefs.density === d ? 'sf-chip sf-chip-active' : 'sf-chip'}
              onClick={() => surfaceStore.setDensity(d)}
            >
              {d}
            </button>
          ))}
          {WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              className={snap.prefs.width === w ? 'sf-chip sf-chip-active' : 'sf-chip'}
              onClick={() => surfaceStore.setWidth(w)}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <div className="sf-panel">
        <p style={{ marginTop: 0 }}>
          <strong>{cfg}</strong>
        </p>
        <div className="sf-actions">
          <button
            type="button"
            className="sf-btn sf-btn-primary"
            onClick={async () => {
              await navigator.clipboard?.writeText(JSON.stringify(snap.prefs, null, 2))
              surfaceStore.pushNotice('success', 'Configuration copied')
            }}
          >
            Copy configuration
          </button>
          <button type="button" className="sf-btn" onClick={() => surfaceStore.setNav('workspace')}>
            Back to workspace
          </button>
        </div>
      </div>
    </div>
  )
}
