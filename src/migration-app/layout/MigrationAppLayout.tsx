import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bot,
  Grid2X2,
  HelpCircle,
  Home,
  Layers,
  Route,
  Sparkles,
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
  {
    to: '/migration/app/my-day',
    label: 'Home',
    icon: Home,
    match: (p: string) => p.includes('/my-day') || p.endsWith('/app') || p.endsWith('/app/'),
  },
  {
    to: '/migration/app/switchboard',
    label: 'Hub',
    icon: Grid2X2,
    match: (p: string) => p.includes('/switchboard'),
  },
  { to: '/migration/app/ava', label: 'Ava', icon: Bot, ava: true, match: (p: string) => p.includes('/ava') },
  {
    to: '/migration/app/collections',
    label: 'Lists',
    icon: Layers,
    match: (p: string) => p.includes('/collections') || p.includes('/items'),
  },
  {
    to: '/migration/app/process-board',
    label: 'Process',
    icon: Route,
    match: (p: string) => p.includes('/process-board') || p.includes('/processes'),
  },
] as const

function Shell() {
  useLockDemoCategory()
  const working = useWorkingOn()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const avaRoute = pathname.includes('/migration/app/ava')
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
        </nav>
      ) : (
        <nav className="mig-tabbar" aria-label="Ava close bar">
          <button type="button" className="mig-tab" onClick={() => navigate(-1)} style={{ gridColumn: '1 / -1' }}>
            Close Ava · back to work
          </button>
        </nav>
      )}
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
