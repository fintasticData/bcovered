import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useSyncExternalStore } from 'react'
import { Bot, ChevronsLeft, ChevronsRight, Home, LayoutGrid, Network, Sparkles } from 'lucide-react'
import { DataSourceBadge } from '@/components/DataSourceBadge'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { Button } from '@/components/ui/button'
import { useMe } from '@/api/hooks'
import { cn } from '@/lib/utils'
import { MIGRATION_BASE } from '../content/site'
import { AvaPopupHost } from './components/AvaPopupHost'
import { AvaSideChat } from './components/AvaSideChat'
import { avaWorkspaceStore } from './avaWorkspaceStore'
import './ava.css'

/** Open sample workspace — no identity gate while testing / in dev. */
export default function MigrationAvaLayout() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const snap = useSyncExternalStore(avaWorkspaceStore.subscribe, avaWorkspaceStore.getSnapshot, avaWorkspaceStore.getSnapshot)

  const chatOnly = pathname === '/migration/ava' || pathname === '/migration/ava/'
  const deskMode = pathname.startsWith('/migration/ava/desk')

  return (
    <div className={cn('ava-mig-shell', chatOnly && 'ava-chat-only')}>
      <aside className="ava-mig-nav" aria-label="Migration Ava navigation">
        <div className="flex items-center gap-2 px-3 py-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-accent-500 text-brand-500">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">B-Covered Ava</p>
            <p className="truncate text-[10px] text-white/70">Migration workspace</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-2">
          <Link to={MIGRATION_BASE} className="ava-mig-nav-link">
            <Home className="h-4 w-4" />
            Home
          </Link>
          <NavLink to="/migration/ava" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')} end>
            <Bot className="h-4 w-4" />
            Ava
          </NavLink>
          <NavLink to="/migration/ava/desk" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <LayoutGrid className="h-4 w-4" />
            Work desk
          </NavLink>
          <NavLink to="/migration/mcp" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <Network className="h-4 w-4" />
            MCP
          </NavLink>
          <NavLink to="/ava/surface" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <Sparkles className="h-4 w-4" />
            Surface
          </NavLink>
          <NavLink to="/ava/amazenga" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <Sparkles className="h-4 w-4" />
            Amazenga
          </NavLink>
          <button type="button" className="ava-mig-nav-link" onClick={() => navigate('/broker/workspace')}>
            <LayoutGrid className="h-4 w-4" />
            Broker desk
          </button>
        </nav>
        <div className="box-border min-w-0 max-w-full shrink-0 space-y-2 overflow-hidden border-t border-white/10 px-3 py-3">
          <DataSourceBadge alwaysShow className="w-full max-w-full" />
          <RoleSwitcher align="left" compact fullWidth dark menuPlacement="above" />
        </div>
      </aside>

      <div className="ava-mig-main">
        <header className="ava-mig-top">
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-navy-900">
              {chatOnly ? 'Ava chat' : deskMode ? 'Ava area · Work + Chat' : 'Ava area'}
            </h1>
            <p className="text-[11px] text-navy-500">
              {chatOnly
                ? 'Simple chat first · open Work desk for the board'
                : 'Work board (left) · Ava rail (right)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={MIGRATION_BASE} className="text-xs font-semibold text-brand-700 underline">
              <span className="sm:hidden">Home</span>
              <span className="hidden sm:inline">Migration home</span>
            </Link>
            {chatOnly ? (
              <Button variant="outline" size="sm" asChild>
                <Link to="/migration/ava/desk">
                  <LayoutGrid className="h-4 w-4" />
                  <span className="sm:hidden">Desk</span>
                  <span className="hidden sm:inline">Work desk</span>
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/migration/ava">
                    <Bot className="h-4 w-4" />
                    <span className="sm:hidden">Chat</span>
                    <span className="hidden sm:inline">Ava chat</span>
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => avaWorkspaceStore.setChatCollapsed(!snap.chatCollapsed)}
                  aria-label={snap.chatCollapsed ? 'Show Ava chat' : 'Hide Ava chat'}
                >
                  {snap.chatCollapsed ? <ChevronsLeft className="h-4 w-4" /> : <ChevronsRight className="h-4 w-4" />}
                  <span className="sm:hidden">{snap.chatCollapsed ? 'Show' : 'Hide'}</span>
                  <span className="hidden sm:inline">{snap.chatCollapsed ? 'Show Ava' : 'Hide Ava'}</span>
                </Button>
              </>
            )}
            {me?.full_name && (
              <span
                className="grid h-8 w-8 place-items-center rounded-full bg-navy-800 text-[11px] font-semibold text-white"
                title={me.full_name}
                aria-label={me.full_name}
              >
                {me.full_name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('')}
              </span>
            )}
          </div>
        </header>
        {chatOnly ? (
          <div className="ava-mig-body ava-mig-body-chat">
            <main className="ava-mig-canvas ava-mig-canvas-chat">
              <Outlet />
            </main>
          </div>
        ) : (
          <div className={cn('ava-mig-body', snap.chatCollapsed && 'chat-collapsed')}>
            <main className="ava-mig-canvas">
              <Outlet />
            </main>
            {/* Keep chat mounted so conversation survives Hide Ava */}
            <div className={cn('ava-mig-chat', snap.chatCollapsed && 'ava-mig-chat-hidden')} aria-hidden={snap.chatCollapsed}>
              <AvaSideChat />
            </div>
          </div>
        )}
      </div>
      <AvaPopupHost />
    </div>
  )
}
