import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bot,
  Briefcase,
  ClipboardList,
  HelpCircle,
  Home,
  Layers,
  MoreHorizontal,
  Network,
  Route,
  Sparkles,
  Users,
  UserRound,
} from 'lucide-react'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { cn } from '@/lib/utils'
import { WorkingOnProvider, useWorkingOn } from '../context/WorkingOnContext'
import { AvaRail } from '../components/AvaRail'
import { DemoLockBadge } from '../components/DemoLockBadge'
import { DemoRoleBar } from '../components/DemoRoleBar'
import { useLockDemoCategory } from '../hooks/useLockDemoCategory'
import '../styles/app.css'

const TABS = [
  { to: '/migration/app/my-day', label: 'Home', icon: Home, match: (p: string) => p.includes('/my-day') || p.endsWith('/app') || p.endsWith('/app/') },
  { to: '/migration/app/collections', label: 'Lists', icon: Layers, match: (p: string) => p.includes('/collections') || p.includes('/items') },
  { to: '/migration/app/ava', label: 'Ava', icon: Bot, ava: true, match: (p: string) => p.includes('/ava') },
  { to: '/migration/app/process-board', label: 'Process', icon: Route, match: (p: string) => p.includes('/process-board') || p.includes('/processes') },
] as const

const MORE_LINKS = [
  { to: '/migration/app/ai-helpers', label: 'AI Helpers Club', icon: Users },
  { to: '/migration/app/help', label: 'Help & guide', icon: HelpCircle },
  { to: '/migration/app/process-board', label: 'Process at a glance', icon: Route },
  { to: '/migration/app/demos', label: 'Demo processes', icon: ClipboardList },
  { to: '/migration/app/demos/call-me-back', label: 'Call me back quote', icon: Sparkles },
  { to: '/migration/app/processes', label: 'Job monitor', icon: ClipboardList },
  { to: '/migration/app/concierge', label: 'Concierge', icon: UserRound },
  { to: '/migration/app/journeys', label: 'Journeys', icon: Briefcase },
  { to: '/migration/mcp', label: 'MCP console', icon: Network },
  { to: '/migration/ava', label: 'Legacy Ava desk', icon: Bot },
  { to: '/migration', label: 'Marketing site', icon: Sparkles },
]

function Shell() {
  useLockDemoCategory()
  const working = useWorkingOn()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [moreOpen, setMoreOpen] = useState(false)
  const avaRoute = pathname.includes('/migration/app/ava')
  const moreActive =
    pathname.includes('/concierge') ||
    pathname.includes('/journeys') ||
    pathname.includes('/help') ||
    pathname.includes('/demos') ||
    pathname.includes('/ai-helpers') ||
    moreOpen
  const showRoleBar = !avaRoute

  return (
    <div className={cn('mig-app-shell', avaRoute && 'has-ava-route')}>
      <header className="mig-app-topbar">
        <div className="brand">
          <span
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md"
            style={{ background: 'var(--brand-accent,#8bd8bd)', color: 'var(--brand-primary,#243665)' }}
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <div style={{ minWidth: 0 }}>
            <h1>B-Covered</h1>
            <p>Demo · Universal Ops</p>
          </div>
        </div>
        <span className="working-on">{working.banner}</span>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <DemoLockBadge />
          <Link to="/migration/app/help" className="mig-top-help" aria-label="Help guide" title="Help guide">
            <HelpCircle className="h-4 w-4" />
          </Link>
          <RoleSwitcher dark compact />
        </div>
      </header>

      {showRoleBar ? <DemoRoleBar /> : null}

      <main className={cn('mig-app-canvas', avaRoute && 'ava-route')}>
        {avaRoute ? (
          <div className="mig-ava-full">
            <Outlet />
          </div>
        ) : (
          <Outlet />
        )}
      </main>

      {!avaRoute ? (
        <div className="mig-desktop-rail" aria-label="Ava desktop rail">
          <AvaRail />
        </div>
      ) : null}

      {!avaRoute ? (
        <nav className="mig-tabbar" aria-label="Primary">
          {TABS.map((tab) => {
            const active = tab.match(pathname)
            if ('ava' in tab && tab.ava) {
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  className={cn('mig-tab', 'ava-tab', active && 'active')}
                  aria-label="Ask Ava"
                >
                  <span className="ava-fab">
                    <Bot className="ico" />
                  </span>
                  <span>Ava</span>
                </NavLink>
              )
            }
            return (
              <NavLink key={tab.to} to={tab.to} className={cn('mig-tab', active && 'active')}>
                <tab.icon className="ico" />
                {tab.label}
              </NavLink>
            )
          })}
          <button
            type="button"
            className={cn('mig-tab', moreActive && 'active')}
            onClick={() => setMoreOpen(true)}
            aria-label="More"
          >
            <MoreHorizontal className="ico" />
            More
          </button>
        </nav>
      ) : (
        <nav className="mig-tabbar" aria-label="Ava close bar">
          <button type="button" className="mig-tab" onClick={() => navigate(-1)} style={{ gridColumn: '1 / -1' }}>
            Close Ava · back to work
          </button>
        </nav>
      )}

      {moreOpen ? (
        <div
          className="mig-sheet-backdrop"
          role="presentation"
          onClick={() => setMoreOpen(false)}
          onKeyDown={(e) => e.key === 'Escape' && setMoreOpen(false)}
        >
          <div
            className="mig-sheet"
            role="dialog"
            aria-label="More destinations"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mig-sheet-handle" />
            <p className="mig-muted" style={{ marginBottom: 4 }}>
              More · DEMO area
            </p>
            {MORE_LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="mig-sheet-link"
                onClick={() => setMoreOpen(false)}
              >
                <l.icon className="h-4 w-4" />
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default function MigrationAppLayout() {
  return (
    <WorkingOnProvider>
      <Shell />
    </WorkingOnProvider>
  )
}
