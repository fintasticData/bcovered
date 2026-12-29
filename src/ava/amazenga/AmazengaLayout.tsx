import { useEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { documentTitleFor } from '@/lib/routes'
import { DataSourceBadge } from '@/components/DataSourceBadge'
import { useMe } from '@/api/hooks'
import { surfaceStore } from '../surface/engine/surfaceStore'
import { setUtterDispatchOverride } from '../surface/engine/utterDispatch'
import {
  AMAZENGA_LAYOUTS,
  SURFACE_PALETTES,
  tokensToCssVars,
  normalizeDensity,
} from '../surface/themes/palettes'
import { WorkspaceHistoryNav } from '../surface/components/WorkspaceHistoryNav'
import { amazengaStore } from './engine/amazengaStore'
import { AvaRail } from './components/AvaRail'
import { WorkSurface } from './components/WorkSurface'
import { WorkingTray } from './components/WorkingTray'
import './amazenga.css'
import '../surface/surface.css'

const FORCE_BCOVERED_FROM = new Set(['graphite', 'monochrome', 'midnight', 'executive', 'sakura'])

export default function AmazengaLayout() {
  const { data: me } = useMe()
  const snap = useSyncExternalStore(amazengaStore.subscribe, amazengaStore.getSnapshot, amazengaStore.getSnapshot)
  const surface = snap.surface
  const tokens = SURFACE_PALETTES[surface.prefs.theme]?.tokens ?? SURFACE_PALETTES.bcovered.tokens
  const cssVars = useMemo(() => tokensToCssVars(tokens), [tokens])
  const density = normalizeDensity(surface.prefs.density)
  const brandBooted = useRef(false)

  useEffect(() => {
    document.title = 'Amazenga · Fintastic AZ'
    setUtterDispatchOverride((text) => amazengaStore.submit(text))
    return () => {
      setUtterDispatchOverride(null)
      document.title = documentTitleFor(window.location.pathname)
    }
  }, [])

  useEffect(() => {
    surfaceStore.syncIdentity({ role: me?.role, displayName: me?.full_name })
  }, [me?.role, me?.full_name])

  useEffect(() => {
    if (brandBooted.current) return
    brandBooted.current = true
    const theme = surface.prefs.theme
    if (FORCE_BCOVERED_FROM.has(theme) || !SURFACE_PALETTES[theme]) {
      surfaceStore.setTheme('bcovered')
      surfaceStore.pushNotice('info', 'Amazenga · B Covered brand applied')
    }
    if (surface.prefs.layout === 'conversation') {
      surfaceStore.setLayout('executive')
    }
    if (surface.prefs.density === 'compact' || surface.prefs.density === 'comfort') {
      surfaceStore.setDensity('balanced')
    }
  }, [surface.prefs.theme, surface.prefs.layout, surface.prefs.density])

  useEffect(() => {
    // Always compose audience-aware My Day (Growth Radar on broker) when Amazenga opens or audience is unset.
    if (!surface.activeSpec || surface.activeSpec.title === 'My Day') {
      surfaceStore.showMyDay(snap.chrome.audienceMode)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- boot once per Amazenga mount
  }, [])

  const railClass =
    snap.chrome.railSide === 'right'
      ? 'az-rail-right'
      : snap.chrome.railSide === 'collapsed'
        ? 'az-rail-collapsed'
        : snap.chrome.railSide === 'full'
          ? 'az-rail-full'
          : ''

  return (
    <div
      className={[
        'az-shell',
        railClass,
        snap.chrome.trayCollapsed ? '' : 'az-tray-open',
        `az-density-${density}`,
        `sf-layout-${surface.prefs.layout}`,
      ].join(' ')}
      style={
        {
          ...cssVars,
          '--az-rail': snap.chrome.railSide === 'collapsed' ? '56px' : `${snap.chrome.railWidthPx}px`,
        } as CSSProperties
      }
    >
      <AvaRail />

      <div className="az-main">
        <header className="az-topbar">
          <div className="az-topbar-left">
            <div className="az-topbar-title">B-Covered · Amazenga</div>
            <div className="az-topbar-sub">
              {me?.full_name ?? surface.displayName} · {snap.chrome.audienceMode} view ·{' '}
              {SURFACE_PALETTES[surface.prefs.theme]?.label ?? 'B Covered'}
            </div>
          </div>

          <div className="az-topbar-center">
            <WorkspaceHistoryNav />
            <div className="sf-layout-bar-wrap az-layout-scroll-wrap">
              <span className="sf-layout-bar-label" id="az-layout-label">
                Workspace layout
              </span>
              <div className="az-layout-bar az-layout-scroll" role="toolbar" aria-labelledby="az-layout-label">
                {AMAZENGA_LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className={`az-chip${surface.prefs.layout === l.id ? ' active' : ''}`}
                    title={l.blurb}
                    onClick={() => amazengaStore.setLayoutSafe(l.id)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="az-topbar-right">
            <button type="button" className="az-btn" onClick={() => void amazengaStore.submit('Show appearance widget')}>
              Appearance
            </button>
            <button
              type="button"
              className={`az-btn${surface.prefs.theme === 'bcovered' ? ' az-btn-primary' : ''}`}
              title="B Covered official brand"
              onClick={() => amazengaStore.setTheme('bcovered')}
            >
              B Covered
            </button>
            <button
              type="button"
              className="az-btn"
              onClick={() =>
                amazengaStore.setChrome({
                  railSide: snap.chrome.railSide === 'collapsed' ? 'left' : 'collapsed',
                })
              }
            >
              {snap.chrome.railSide === 'collapsed' ? 'Expand Ava' : 'Bloom'}
            </button>
            <button type="button" className="az-btn" onClick={() => amazengaStore.toggleTray()}>
              Tray
            </button>
            <button type="button" className="az-btn" onClick={() => surfaceStore.requestLiveMode()}>
              {surface.environment === 'live' ? 'Use demo' : 'Use live'}
            </button>
            <DataSourceBadge />
            <RoleSwitcher />
            <Link to="/ava/surface" className="az-btn">
              Surface V1
            </Link>
            <Link to="/ava" className="az-btn">
              Live Ava
            </Link>
          </div>
        </header>

        <WorkSurface />
      </div>

      <WorkingTray />

      {surface.liveConfirmOpen && (
        <div className="sf-notice sf-notice-warning" role="dialog" style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 50, maxWidth: 360 }}>
          <p>Switch to live mode? Demo-only capabilities will refuse — no silent fallback.</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="sf-btn sf-btn-primary" onClick={() => surfaceStore.confirmLiveMode(true)}>
              Confirm live
            </button>
            <button type="button" className="sf-btn" onClick={() => surfaceStore.confirmLiveMode(false)}>
              Stay in demo
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
