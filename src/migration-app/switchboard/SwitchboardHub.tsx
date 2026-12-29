import { Link, useLocation } from 'react-router-dom'
import { useSiteAccess } from '@/lib/access'
import { cn } from '@/lib/utils'
import { badgeForTile, SWITCHBOARD_TILES, tileIsActive } from './registry'
import { useSwitchboardMetrics } from './useSwitchboardMetrics'

type Props = {
  /** When embedded in a sheet, close on navigate. */
  onNavigate?: () => void
  compact?: boolean
}

/**
 * Fintastic Switchboard Hub for /app — dense icon grid over Universal Ops destinations.
 * Compact Adaptive Surfaces = layout modes of this Switchboard (Hub shipped; others follow-on).
 */
export function SwitchboardHub({ onNavigate, compact }: Props) {
  const { pathname } = useLocation()
  const metrics = useSwitchboardMetrics()
  const access = useSiteAccess()
  const tiles = SWITCHBOARD_TILES.filter(
    (t) => (t.key !== 'mcp' || access.can('mcp')) && (t.key !== 'development' || access.can('development')),
  )

  return (
    <nav className={cn('mig-switchboard', compact && 'compact')} aria-label="Fintastic Switchboard">
      <header className="mig-switchboard-head">
        <p className="eyebrow">Fintastic Switchboard</p>
        <h2>Hub</h2>
        <p className="mig-muted">See · select · initiate · DEMO</p>
      </header>

      <div className="mig-switchboard-grid" role="list">
        {tiles.map((tile) => {
          const active = tileIsActive(tile, pathname)
          const badge = badgeForTile(tile, metrics)
          const Icon = tile.icon
          return (
            <Link
              key={tile.key}
              to={tile.to}
              role="listitem"
              aria-current={active ? 'page' : undefined}
              className={cn('mig-switchboard-tile', active && 'active')}
              onClick={() => onNavigate?.()}
            >
              <span className="tile-top">
                <span className="ico-wrap">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                {badge != null ? <span className="tile-badge">{badge}</span> : null}
              </span>
              <span className="tile-label">{tile.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
