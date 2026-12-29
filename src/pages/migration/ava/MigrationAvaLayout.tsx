import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { AppWindow, Bot, ChevronsLeft, ChevronsRight, Code2, FileSpreadsheet, Home, Inbox, LayoutGrid, Network, Sparkles, X } from 'lucide-react'
import { useSiteAccess } from '@/lib/access'
import { APP_BASE, AVA_BASE, avaPath, DEV_BASE, isUnder, MCP_PATH, SITE_HOME } from '@/lib/routes'
import { DataSourceBadge } from '@/components/DataSourceBadge'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useMigrationSession } from '../lib/useMigrationSession'
import { AvaPopupHost } from './components/AvaPopupHost'
import { AvaSideChat } from './components/AvaSideChat'
import { AvaModeSwitch } from './components/AvaModeSwitch'
import { AvaAccountSheet } from './components/AvaAccountSheet'
import { avaWorkspaceStore } from './avaWorkspaceStore'
import './ava.css'

const TABS = [
  { to: SITE_HOME, label: 'Home', icon: Home, end: true },
  { to: AVA_BASE, label: 'Chat', icon: Bot, end: true },
  { to: avaPath('quotes'), label: 'Quotes', icon: FileSpreadsheet, end: false },
  { to: avaPath('desk'), label: 'Work', icon: LayoutGrid, end: false },
  { to: avaPath('mail'), label: 'Mail', icon: Inbox, end: false },
] as const

/** Phone-only bottom tab bar for the Ava area. */
function AvaTabBar() {
  return (
    <nav className="ava-mig-tabbar" aria-label="Ava sections">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('ava-mig-tab', isActive && to !== SITE_HOME && 'active')}>
          <Icon className="h-5 w-5" aria-hidden />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export default function MigrationAvaLayout() {
  const access = useSiteAccess()
  const { pathname } = useLocation()
  const session = useMigrationSession()
  const snap = useSyncExternalStore(avaWorkspaceStore.subscribe, avaWorkspaceStore.getSnapshot, avaWorkspaceStore.getSnapshot)
  const [mobileChat, setMobileChat] = useState(false)

  useEffect(() => setMobileChat(false), [pathname])
  useEffect(() => {
    if (snap.queuedComposer && window.matchMedia('(max-width: 900px)').matches) setMobileChat(true)
  }, [snap.queuedComposer])

  const chatOnly = pathname === AVA_BASE || pathname === `${AVA_BASE}/`
  const quotesMode = isUnder(pathname, avaPath('quotes'))
  const deskMode = isUnder(pathname, avaPath('desk'))
  const mailMode = isUnder(pathname, avaPath('mail'))
  const mcpMode = isUnder(pathname, MCP_PATH)
  const bareMode = chatOnly || quotesMode

  // Bare Ava Chat / Quotes: logo + messages + composer only (mode switch lives inside the header).
  if (bareMode) {
    return (
      <div className={cn('ava-mig-shell ava-chat-bare', quotesMode && 'ava-quotes-bare')}>
        <main className="ava-chat-bare-main">
          <Outlet />
        </main>
        <AvaPopupHost />
      </div>
    )
  }

  return (
    <div className="ava-mig-shell">
      <aside className="ava-mig-nav" aria-label="Ava navigation">
        <div className="flex items-center gap-2 px-3 py-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-accent-500 text-brand-500">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">B-Covered Ava</p>
            <p className="truncate text-[10px] text-white/70">Workspace</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-2">
          <Link to={SITE_HOME} className="ava-mig-nav-link">
            <Home className="h-4 w-4" />
            Home
          </Link>
          <NavLink to="/ava" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')} end>
            <Bot className="h-4 w-4" />
            Ava Chat
          </NavLink>
          <NavLink to="/ava/quotes" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <FileSpreadsheet className="h-4 w-4" />
            Ava Quotes
          </NavLink>
          <NavLink to="/ava/desk" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <LayoutGrid className="h-4 w-4" />
            Ava Work
          </NavLink>
          <NavLink to="/ava/mail" className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <Inbox className="h-4 w-4" />
            Mail
          </NavLink>
          <NavLink to={APP_BASE} className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
            <AppWindow className="h-4 w-4" />
            My App
          </NavLink>
          {access.can('mcp') && (
            <NavLink to={MCP_PATH} className={({ isActive }) => cn('ava-mig-nav-link', isActive && 'active')}>
              <Network className="h-4 w-4" />
              MCP
            </NavLink>
          )}
          {access.can('development') && (
            <>
              <p className="mt-3 px-3 text-[10px] uppercase tracking-wide text-white/60">Development</p>
              <Link to={DEV_BASE} className="ava-mig-nav-link">
                <Code2 className="h-4 w-4" />
                Development home
              </Link>
              <Link to="/ava/surface" className="ava-mig-nav-link">
                <Sparkles className="h-4 w-4" />
                Surface
              </Link>
              <Link to="/ava/amazenga" className="ava-mig-nav-link">
                <Sparkles className="h-4 w-4" />
                Amazenga
              </Link>
              <Link to="/broker/workspace" className="ava-mig-nav-link">
                <LayoutGrid className="h-4 w-4" />
                Broker desk
              </Link>
            </>
          )}
        </nav>
        <div className="box-border min-w-0 max-w-full shrink-0 space-y-2 overflow-hidden border-t border-white/10 px-3 py-3">
          {session.status === 'signed_in' && (
            <p className="truncate text-[11px] text-white/80" title={session.email ?? undefined}>
              Signed in · {session.roleLabel ?? session.email}
            </p>
          )}
          <DataSourceBadge alwaysShow className="w-full max-w-full" />
          {session.status === 'signed_in' && <p className="text-[10px] uppercase tracking-wide text-white/60">Demo persona</p>}
          <RoleSwitcher align="left" compact fullWidth dark menuPlacement="above" />
        </div>
      </aside>

      <div className="ava-mig-main">
        <header className="ava-mig-top">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-navy-900">
              {deskMode ? 'Ava Work' : mailMode ? 'Mail' : mcpMode ? 'MCP' : 'Ava area'}
            </h1>
            <p className="text-[11px] text-navy-500">
              {mailMode ? 'Member mail · Ava rail (right)' : 'Work board (left) · Ava rail (right)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <AvaModeSwitch className="ava-mig-desktop-only" />
            <Link to={SITE_HOME} className="ava-mig-desktop-only text-xs font-semibold text-brand-700 underline">
              Home
            </Link>
            <Button
              variant="outline"
              size="sm"
              className="ava-mig-desktop-only"
              onClick={() => avaWorkspaceStore.setChatCollapsed(!snap.chatCollapsed)}
              aria-label={snap.chatCollapsed ? 'Show Ava chat' : 'Hide Ava chat'}
            >
              {snap.chatCollapsed ? <ChevronsLeft className="h-4 w-4" /> : <ChevronsRight className="h-4 w-4" />}
              {snap.chatCollapsed ? 'Show Ava' : 'Hide Ava'}
            </Button>
            <button
              type="button"
              className={cn('ava-mig-ask', mobileChat && 'is-open')}
              aria-expanded={mobileChat}
              aria-controls="ava-mig-chat"
              onClick={() => setMobileChat((v) => !v)}
            >
              {mobileChat ? <X className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
              {mobileChat ? 'Close' : 'Ask Ava'}
            </button>
            <AvaAccountSheet />
          </div>
        </header>
        <div className={cn('ava-mig-body', snap.chatCollapsed && 'chat-collapsed', mobileChat && 'mobile-chat-open')}>
          <main className="ava-mig-canvas">
            <Outlet />
          </main>
          <div
            id="ava-mig-chat"
            className={cn('ava-mig-chat', snap.chatCollapsed && 'ava-mig-chat-hidden')}
            aria-hidden={snap.chatCollapsed && !mobileChat}
          >
            <AvaSideChat />
          </div>
        </div>
      </div>
      <AvaTabBar />
      <AvaPopupHost />
    </div>
  )
}
