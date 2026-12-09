import { AMAZENGA_LAYOUTS, SURFACE_PALETTES, type SurfacePaletteId } from '../../surface/themes/palettes'
import { amazengaStore } from '../engine/amazengaStore'
import type { RhythmMode } from '../types'

type Props = {
  x: number
  y: number
  onClose: () => void
}

const RHYTHMS: RhythmMode[] = ['awakening', 'preparation', 'performance', 'focus', 'reflection', 'manual']

export function DesktopContextMenu({ x, y, onClose }: Props) {
  return (
    <div
      className="az-menu"
      style={{ left: x, top: y }}
      role="menu"
      onMouseLeave={onClose}
    >
      <div className="az-muted" style={{ padding: '4px 10px' }}>
        Desktop
      </div>
      {AMAZENGA_LAYOUTS.slice(0, 6).map((l) => (
        <button
          key={l.id}
          type="button"
          role="menuitem"
          onClick={() => {
            amazengaStore.setLayoutSafe(l.id)
            onClose()
          }}
        >
          Layout · {l.label}
        </button>
      ))}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          amazengaStore.toggleTray()
          onClose()
        }}
      >
        Toggle working tray
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          amazengaStore.lockLayout(!amazengaStore.getSnapshot().chrome.layoutLocked)
          onClose()
        }}
      >
        Toggle layout lock
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          amazengaStore.saveDeskInstance(`Desk ${new Date().toLocaleString()}`)
          onClose()
        }}
      >
        Save as desk
      </button>
      <div className="az-muted" style={{ padding: '4px 10px' }}>
        Theme
      </div>
      {(['bcovered', 'bcovered_navy', 'amazenga_zen', 'forest_gold', 'graphite'] as SurfacePaletteId[]).map((id) => (
        <button
          key={id}
          type="button"
          role="menuitem"
          onClick={() => {
            amazengaStore.setTheme(id)
            onClose()
          }}
        >
          {SURFACE_PALETTES[id].label}
        </button>
      ))}
      <div className="az-muted" style={{ padding: '4px 10px' }}>
        Rhythm
      </div>
      {RHYTHMS.map((r) => (
        <button
          key={r}
          type="button"
          role="menuitem"
          onClick={() => {
            amazengaStore.setRhythm(r)
            onClose()
          }}
        >
          {r}
        </button>
      ))}
    </div>
  )
}
