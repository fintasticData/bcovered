import { Link, Outlet } from 'react-router-dom'
import { documentTitleFor } from '@/lib/routes'
import { useEffect, useMemo, useSyncExternalStore, type CSSProperties } from 'react'
import {
  ChevronsLeft,
  ChevronsRight,
  FlaskConical,
  Home,
  LayoutTemplate,
  Network,
  Save,
  Sparkles,
  Target,
} from 'lucide-react'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { DataSourceBadge } from '@/components/DataSourceBadge'
import { useMe } from '@/api/hooks'
import { WorkspaceHistoryNav } from './components/WorkspaceHistoryNav'
import { AMAZENGA_LAYOUTS, SURFACE_PALETTES, tokensToCssVars } from './themes/palettes'
import { surfaceStore, type SurfaceNavSection } from './engine/surfaceStore'
import './surface.css'

const NAV_PRIMARY: Array<{ id: SurfaceNavSection; label: string; icon: typeof Home }> = [
  { id: 'my_day', label: 'My Day', icon: Sparkles },
  { id: 'workspace', label: 'Workspace', icon: LayoutTemplate },
  { id: 'pursuits', label: 'Pursuits', icon: Target },
  { id: 'saved', label: 'Saved views', icon: Save },
]

const NAV_LAB: Array<{ id: SurfaceNavSection; label: string; icon: typeof Home }> = [
  { id: 'inspect', label: 'Inspect', icon: Network },
  { id: 'studio', label: 'Design studio', icon: FlaskConical },
]

const LAYOUTS = AMAZENGA_LAYOUTS.map((l) => ({ id: l.id, label: l.label }))

export default function SurfaceLayout() {
  const { data: me } = useMe()
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const safeTheme = SURFACE_PALETTES[snap.prefs.theme] ? snap.prefs.theme : 'bcovered'
  const tokens = SURFACE_PALETTES[safeTheme].tokens
  const cssVars = useMemo(() => tokensToCssVars(tokens), [tokens])

  useEffect(() => {
    document.title = 'Ava Surface · B-Covered'
    return () => {
      document.title = documentTitleFor(window.location.pathname)
    }
  }, [])

  /** Official CI is default on branded chrome — migrate persisted Sakura / unknown themes. */
  useEffect(() => {
    const theme = snap.prefs.theme
    if (theme === 'sakura' || !SURFACE_PALETTES[theme]) {
      surfaceStore.setTheme('bcovered')
      surfaceStore.pushNotice('info', 'Ava Surface · B Covered brand applied')
    }
    // Boot once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    surfaceStore.syncIdentity({
      role: me?.role,
      displayName: me?.full_name,
    })
  }, [me?.role, me?.full_name])

  const name = me?.full_name ?? snap.displayName

  return (
    <div
      className={[
        'sf-shell',
        snap.navCollapsed ? 'sf-nav-collapsed' : '',
        `sf-density-${snap.prefs.density}`,
        `sf-layout-${snap.prefs.layout}`,
      ].join(' ')}
      style={cssVars as CSSProperties}
    >
      <aside className="sf-nav" aria-label="Ava Surface navigation">
        <div className="sf-nav-brand">
          <strong>{snap.navCollapsed ? 'AS' : 'Ava Surface'}</strong>
          {!snap.navCollapsed && <span>B-Covered · Broker workspace</span>}
        </div>

        {!snap.navCollapsed && <div className="sf-nav-section">Work</div>}
        <nav className="flex flex-1 flex-col gap-0.5 px-1 py-1" aria-label="Primary">
          {NAV_PRIMARY.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`sf-nav-link${snap.nav === item.id ? ' active' : ''}`}
                onClick={() => {
                  if (item.id === 'my_day') surfaceStore.showMyDay()
                  else surfaceStore.setNav(item.id)
                }}
                title={item.label}
                aria-current={snap.nav === item.id ? 'page' : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {!snap.navCollapsed && item.label}
              </button>
            )
          })}
        </nav>

        {!snap.navCollapsed && <div className="sf-nav-section">Lab</div>}
        <nav className="flex flex-col gap-0.5 px-1" aria-label="Lab">
          {NAV_LAB.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`sf-nav-link${snap.nav === item.id ? ' active' : ''}`}
                onClick={() => surfaceStore.setNav(item.id)}
                title={item.label}
                aria-current={snap.nav === item.id ? 'page' : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {!snap.navCollapsed && item.label}
              </button>
            )
          })}
          <Link to="/ava/amazenga" className="sf-nav-link" title="Amazenga">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
            {!snap.navCollapsed && 'Amazenga'}
          </Link>
          <Link to="/ava" className="sf-nav-link" title="Live Ava">
            <Home className="h-4 w-4 shrink-0" aria-hidden />
            {!snap.navCollapsed && 'Live Ava'}
          </Link>
        </nav>

        <div className="sf-nav-footer">
          {!snap.navCollapsed && (
            <>
              <DataSourceBadge alwaysShow className="sf-nav-badge" />
              <RoleSwitcher align="left" compact fullWidth dark menuPlacement="above" />
            </>
          )}
          <button
            type="button"
            className="sf-nav-link"
            onClick={() => surfaceStore.setNavCollapsed(!snap.navCollapsed)}
            aria-label={snap.navCollapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            {snap.navCollapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!snap.navCollapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      <div className="sf-main">
        <header className="sf-top">
          <div>
            <div className="sf-eyebrow">B-Covered · {snap.role} · {snap.environment} book</div>
            <div className="sf-top-title">Ava Surface</div>
            <div className="sf-region-sub" style={{ marginTop: 2 }}>
              {snap.nav === 'my_day'
                ? 'My Day — attention board'
                : snap.nav === 'workspace'
                  ? 'Workspace — composed views'
                  : snap.nav === 'pursuits'
                    ? 'Pursuits — lasting work'
                    : snap.nav === 'saved'
                      ? 'Saved views'
                      : snap.nav === 'inspect'
                        ? 'Inspect — capabilities & gaps'
                        : snap.nav === 'studio'
                          ? 'Design studio — layout & theme'
                          : 'Adaptive workspace'}
            </div>
          </div>

          <div className="sf-layout-bar-wrap">
            <span className="sf-layout-bar-label" id="sf-layout-label">
              Workspace layout
            </span>
            <div className="sf-layout-bar" role="toolbar" aria-labelledby="sf-layout-label">
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={snap.prefs.layout === l.id ? 'sf-chip sf-chip-active' : 'sf-chip'}
                  title={AMAZENGA_LAYOUTS.find((x) => x.id === l.id)?.blurb ?? l.label}
                  onClick={() => surfaceStore.setLayout(l.id)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <WorkspaceHistoryNav />
            <button
              type="button"
              className={snap.prefs.theme === 'bcovered' ? 'sf-btn sf-btn-primary' : 'sf-btn'}
              title="B Covered official brand"
              onClick={() => surfaceStore.setTheme('bcovered')}
            >
              B Covered
            </button>
            <button type="button" className="sf-btn" onClick={() => surfaceStore.requestLiveMode()}>
              {snap.environment === 'demo' ? 'Use live' : 'Back to demo'}
            </button>
            <button
              type="button"
              className="sf-btn"
              onClick={() => surfaceStore.setWidth(snap.prefs.width === 'focused' ? 'full' : 'focused')}
            >
              {snap.prefs.width === 'focused' ? 'Wide' : 'Focused'}
            </button>
            {name && (
              <span
                className="grid h-8 w-8 place-items-center rounded-full text-[11px] font-semibold"
                style={{ background: 'var(--sf-nav-bg)', color: 'var(--sf-nav-text)' }}
                title={name}
                aria-label={name}
              >
                {name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('')}
              </span>
            )}
          </div>
        </header>
        <Outlet />
      </div>

      {snap.liveConfirmOpen && (
        <div className="sf-modal-backdrop" role="presentation" onClick={() => surfaceStore.confirmLiveMode(false)}>
          <div
            className="sf-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sf-live-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="sf-live-title">Switch to live mode?</h3>
            <p className="sf-muted">
              Live mode uses authorised server capabilities only. Demo tools will refuse rather than silently substitute
              synthetic data. Production records are never written from this experimental surface without registered
              approvals.
            </p>
            <div className="sf-actions" style={{ marginTop: '0.85rem' }}>
              <button type="button" className="sf-btn sf-btn-primary" onClick={() => surfaceStore.confirmLiveMode(true)}>
                Enable live
              </button>
              <button type="button" className="sf-btn" onClick={() => surfaceStore.confirmLiveMode(false)}>
                Stay in demo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
