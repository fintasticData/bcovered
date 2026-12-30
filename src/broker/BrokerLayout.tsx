import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bot, ChevronsLeft, ChevronsRight, ChevronDown, ChevronUp, CircleHelp, ExternalLink, Filter, FlaskConical, Layers, LifeBuoy, List, Menu, Newspaper, Search, ShieldAlert, X } from 'lucide-react'
import { useApprovals, useMe } from '@/api/hooks'
import { DataSourceBadge } from '@/components/DataSourceBadge'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { WorkspaceSwitcher } from '@/components/WorkspaceSwitcher'
import { CATEGORY_LABEL, useDataCategory } from '@/lib/supabase/category'
import { ensureBrokerStore } from '@/lib/supabase/sync'
import { fetchOrganisationMedia } from '@/lib/supabase/organisations'
import { isFeatureOn } from '@/lib/features'
import { cn } from '@/lib/utils'
import { LoadingState } from './PageHeader'
import { MARKET_ACTIVE, MARKET_DOT, MARKET_LABEL, MORE_NAV, PRIMARY_NAV, TERM_LABEL, TERM_STYLE, itemMatches, viewMatches, type NavItem, type NavSection, type Term } from './navConfig'
import { WorkspaceContextPanel } from './WorkspaceContextPanel'
import { CategorySwitch } from './copilot/CategorySwitch'
import { FintasticDemoHost } from '@/fintastic-ux'
import { BrokerSpecialAlertsBar } from '@/broker/alerts/BrokerSpecialAlertsBar'
import { useBrokerClaimAlerts } from '@/copilot/policyClaimsApi'
import { FiltersTab, ShellAvaPanel, useWorkspaceShell, type ShellTab } from './shell'

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  const { data: me } = useMe()
  const category = useDataCategory()
  const org = me?.organisation
  const mode = CATEGORY_LABEL[category]
  const [logoUrl, setLogoUrl] = useState<string | null>(org?.logo_url ?? null)

  useEffect(() => {
    setLogoUrl(org?.logo_url ?? null)
    if (!org?.id) return
    let cancelled = false
    void fetchOrganisationMedia(org.id).then((media) => {
      if (!cancelled && media?.logo_url) setLogoUrl(media.logo_url)
    })
    return () => {
      cancelled = true
    }
  }, [org?.id, org?.logo_url])

  return (
    <span className="flex min-w-0 items-center gap-2">
      {logoUrl ? (
        <img src={logoUrl} alt="" className="h-8 w-8 shrink-0 rounded-md object-cover ring-1 ring-white/20" />
      ) : (
        <img
          src="/brand/bcovered/logo-symbol.png"
          alt=""
          className="h-8 w-8 shrink-0 rounded-md object-contain ring-1 ring-white/20 bg-white/5 p-0.5"
        />
      )}
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-semibold text-white">{org?.name ?? 'BCovered'}</span>
          <span className="block truncate text-[11px] text-navy-300">
            {org ? `${org.is_demo ? 'Demo org · ' : ''}B-Covered` : 'Workspace'} · {mode}
          </span>
        </span>
      )}
    </span>
  )
}

function useVisibleMoreSections(): NavSection[] {
  const { data: me } = useMe()
  const allowed = (roles?: string[]) => !roles || Boolean(me?.role && roles.includes(me.role))
  return MORE_NAV.filter((s) => allowed(s.roles) && (!s.feature || isFeatureOn(s.feature)))
    .map((s) => ({ ...s, items: s.items.filter((i) => allowed(i.roles) && (!i.feature || isFeatureOn(i.feature))) }))
    .filter((s) => s.items.length > 0)
}

function useVisiblePrimaryNav(): NavItem[] {
  const { data: me } = useMe()
  const allowed = (roles?: string[]) => !roles || Boolean(me?.role && roles.includes(me.role))
  return PRIMARY_NAV.filter((i) => allowed(i.roles) && (!i.feature || isFeatureOn(i.feature)))
}

function NavItemLink({
  item,
  pathname,
  collapsed,
  pending,
  claimAlerts,
  market,
  term,
}: {
  item: NavItem
  pathname: string
  collapsed: boolean
  pending: number
  claimAlerts: number
  market?: NavSection['market']
  term?: Term
}) {
  const active = itemMatches(item, pathname)
  const line = term && market ? ` · ${TERM_LABEL[term]} · ${MARKET_LABEL[market]}` : ''
  const badgeCount = item.to.includes('/claims') ? claimAlerts : item.to.includes('/approvals') ? pending : 0
  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? `${item.label}${line}` : line ? line.slice(3) : undefined}
      className={cn(
        'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition lg:py-2',
        collapsed && 'justify-center px-0',
        active ? (market ? MARKET_ACTIVE[market] : 'bg-white/10 text-white') : 'text-navy-200 hover:bg-white/5 hover:text-white',
      )}
    >
      <span className="relative">
        <item.icon className="h-4 w-4 shrink-0" />
        {collapsed && market && (
          <span className={cn('absolute -top-1 -right-1.5 h-1.5 w-1.5 rounded-full ring-2 ring-navy-900', MARKET_DOT[market])} aria-hidden />
        )}
      </span>
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {item.badge && badgeCount > 0 && (
        <span
          className={cn(
            'rounded-full px-1.5 text-[11px] font-bold text-navy-900',
            item.to.includes('/claims') ? 'bg-rose-400' : 'bg-amber-400',
            collapsed && 'absolute top-0.5 right-1',
          )}
        >
          {badgeCount}
        </span>
      )}
    </Link>
  )
}

function PrimaryNavItem({
  item,
  pathname,
  search,
  collapsed,
  pending,
  claimAlerts,
}: {
  item: NavItem
  pathname: string
  search: string
  collapsed: boolean
  pending: number
  claimAlerts: number
}) {
  const active = itemMatches(item, pathname)
  const [open, setOpen] = useState(active && Boolean(item.views?.length))
  useEffect(() => {
    if (active && item.views?.length) setOpen(true)
  }, [active, item.views?.length])

  if (!item.views?.length || collapsed) {
    return (
      <NavItemLink
        item={item}
        pathname={pathname}
        collapsed={collapsed}
        pending={pending}
        claimAlerts={claimAlerts}
      />
    )
  }

  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-0.5">
        <div className="min-w-0 flex-1">
          <NavItemLink item={item} pathname={pathname} collapsed={false} pending={pending} claimAlerts={claimAlerts} />
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? 'Collapse' : 'Expand'} ${item.label} views`}
          onClick={() => setOpen((o) => !o)}
          className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-navy-300 hover:bg-white/5 hover:text-white"
        >
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>
      {open && (
        <div className="ml-3 space-y-0.5 border-l border-white/10 pl-2">
          {item.views.map((view) => {
            const viewActive = viewMatches(view, pathname, search)
            return (
              <Link
                key={view.to}
                to={view.to}
                aria-current={viewActive ? 'page' : undefined}
                className={cn(
                  'block rounded-lg px-3 py-1.5 text-xs font-medium transition',
                  viewActive ? 'bg-brand-500/25 text-brand-100' : 'text-navy-300 hover:bg-white/5 hover:text-white',
                )}
              >
                {view.label}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

function NavLinks({ collapsed, pending, claimAlerts }: { collapsed: boolean; pending: number; claimAlerts: number }) {
  const { pathname, search } = useLocation()
  const primaryNav = useVisiblePrimaryNav()
  const moreSections = useVisibleMoreSections()
  const moreActive = moreSections.some((s) => s.items.some((i) => itemMatches(i, pathname)))
  const [moreOpen, setMoreOpen] = useState(moreActive)
  const activeSectionId = moreSections.find((s) => s.items.some((i) => itemMatches(i, pathname)))?.id
  const [openSectionId, setOpenSectionId] = useState<string | null>(activeSectionId ?? null)

  useEffect(() => {
    if (moreActive) {
      setMoreOpen(true)
      if (activeSectionId) setOpenSectionId(activeSectionId)
    } else {
      setMoreOpen(false)
    }
  }, [moreActive, activeSectionId])

  const blocks: Array<{ term?: Term; sections: NavSection[] }> = []
  for (const s of moreSections) {
    const last = blocks[blocks.length - 1]
    if (s.term && last?.term === s.term) last.sections.push(s)
    else blocks.push({ term: s.term, sections: [s] })
  }

  return (
    <nav className="scroll-area flex-1 px-2 py-3" aria-label="Broker sections">
      <div className="space-y-1">
        {primaryNav.map((item) => (
          <PrimaryNavItem
            key={item.to}
            item={item}
            pathname={pathname}
            search={search}
            collapsed={collapsed}
            pending={pending}
            claimAlerts={claimAlerts}
          />
        ))}
      </div>

      <div className="mt-3 border-t border-white/10 pt-2">
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          aria-label={collapsed ? 'More' : undefined}
          title={collapsed ? 'More' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-navy-200 transition hover:bg-white/5 hover:text-white lg:py-2',
            collapsed && 'justify-center px-0',
            moreActive && 'bg-white/5 text-white',
          )}
        >
          <Layers className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="flex-1 text-left">More</span>}
          {!collapsed && (moreOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />)}
        </button>

        {moreOpen &&
          blocks.map((block, bi) => (
            <div key={block.term ?? block.sections[0].id} className={cn('mt-2', bi > 0 && 'mt-3')}>
              {block.term &&
                (collapsed ? (
                  <div className={cn('mx-auto mb-1.5 h-0.5 w-7 rounded-full', TERM_STYLE[block.term].rail)} title={TERM_LABEL[block.term]} aria-hidden />
                ) : (
                  <p className={cn('px-3 pb-0.5 text-[10px] font-bold tracking-[0.18em] uppercase', TERM_STYLE[block.term].heading)}>{TERM_LABEL[block.term]}</p>
                ))}
              <div className={cn('relative space-y-1', block.term && 'pl-1.5')}>
                {block.term && <span className={cn('absolute top-0 bottom-0 left-0 w-0.5 rounded-full opacity-70', TERM_STYLE[block.term].rail)} aria-hidden />}
                {block.sections.map((section) => {
                  const sectionOpen = collapsed || openSectionId === section.id || (!section.term && !section.market)
                  const canToggle = Boolean(section.term || section.market)
                  return (
                    <div key={section.id} className="space-y-1">
                      {section.label &&
                        !collapsed &&
                        (section.market || section.term ? (
                          <button
                            type="button"
                            onClick={() => setOpenSectionId((id) => (id === section.id ? null : section.id))}
                            aria-expanded={sectionOpen}
                            className="flex w-full items-center gap-1.5 px-3 pt-1 text-left text-[10px] font-semibold text-navy-300 hover:text-white"
                          >
                            {section.market && <span className={cn('h-1.5 w-1.5 rounded-full', MARKET_DOT[section.market])} aria-hidden />}
                            <span className="flex-1 truncate">{section.label}</span>
                            {canToggle && (sectionOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                          </button>
                        ) : (
                          <p className="px-3 pb-0.5 text-[10px] font-bold tracking-[0.18em] text-navy-300 uppercase">{section.label}</p>
                        ))}
                      {section.label && !section.term && collapsed && <div className="mx-3 mb-1.5 border-t border-white/10" aria-hidden />}
                      {sectionOpen &&
                        section.items.map((n) => (
                          <NavItemLink
                            key={n.to}
                            item={n}
                            pathname={pathname}
                            collapsed={collapsed}
                            pending={pending}
                            claimAlerts={claimAlerts}
                            market={section.market}
                            term={section.term}
                          />
                        ))}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
      </div>
    </nav>
  )
}

const HELP_LINKS = [
  { to: '/demo', label: 'Demo Studio', icon: FlaskConical },
  { to: '/help', label: 'Help and capabilities', icon: CircleHelp },
  { to: '/updates', label: 'System updates', icon: Newspaper },
  { to: '/dev', label: 'Development home', icon: ExternalLink },
  { to: '/', label: 'Live BCovered site', icon: ExternalLink },
]

function HelpMenu({ collapsed }: { collapsed: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={collapsed ? 'Help and demo' : undefined}
        title={collapsed ? 'Help and demo' : undefined}
        className={cn('flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-navy-200 hover:bg-white/5 hover:text-white', collapsed && 'justify-center px-0')}
      >
        <LifeBuoy className="h-4 w-4 shrink-0" />
        {!collapsed && <span className="flex-1 text-left">Help &amp; demo</span>}
        {!collapsed && <ChevronUp className={cn('h-4 w-4 transition', !open && 'rotate-180')} />}
      </button>
      {open && (
        <div role="menu" className={cn('absolute z-50 w-56 rounded-xl border border-white/10 bg-navy-800 p-1.5 shadow-2xl', collapsed ? 'bottom-0 left-full ml-2' : 'bottom-full left-0 mb-2')}>
          {HELP_LINKS.map((l) => (
            <Link key={l.to} to={l.to} role="menuitem" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-navy-100 hover:bg-white/10 hover:text-white">
              <l.icon className="h-4 w-4 shrink-0" /> {l.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

/** Shown instead of the workspace while a brokerage is onboarding, suspended or closed. The service layer refuses the data too. */
function NotActive({ status, reason }: { status: string; reason: string | null }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-mist p-6">
      <div className="panel max-w-md p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-4 text-xl font-semibold text-navy-900">{status === 'onboarding' ? 'Your brokerage is not active yet' : status === 'suspended' ? 'This brokerage is suspended' : 'This brokerage is closed'}</h1>
        <p className="mt-2 text-sm text-navy-600">
          {status === 'onboarding'
            ? 'Finish onboarding and wait for B-Covered to approve and activate your workspace. Submitting an application does not give production access.'
            : `Operational records, quoting and imports are unavailable. Your records are kept. ${reason ? `Reason: ${reason}` : ''}`}
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          {status === 'onboarding' && (
            <>
              <Link to="/broker/customers" className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white">
                Open Customer Area (Demo)
              </Link>
              <Link to="/onboarding" className="text-sm font-semibold text-brand-600 underline">
                Continue onboarding
              </Link>
            </>
          )}
          <WorkspaceSwitcher />
          <RoleSwitcher align="left" />
        </div>
      </div>
    </div>
  )
}

/** Before activation a brokerage still works in Demo: its sales book and the copilots read only Sample records. */
const SAMPLE_BEFORE_ACTIVATION = ['/broker/customers', '/broker/workspace', '/broker/routes']

export default function BrokerLayout() {
  const { data: me } = useMe()
  const { pathname } = useLocation()
  useEffect(() => {
    ensureBrokerStore()
  }, [])
  const org = me?.organisation
  const sampleOnly = org?.lifecycle_status === 'onboarding' && SAMPLE_BEFORE_ACTIVATION.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  if (me?.member_role && org && org.lifecycle_status !== 'active' && !sampleOnly) return <NotActive status={org.lifecycle_status} reason={org.status_reason} />
  return <ActiveBrokerLayout />
}

const SHELL_TABS: Array<{ id: ShellTab; label: string; icon: typeof List }> = [
  { id: 'menu', label: 'Menu', icon: List },
  { id: 'filters', label: 'Filters', icon: Filter },
  { id: 'ava', label: 'Ava', icon: Bot },
]

function ShellTabBar({
  tab,
  onTab,
  filterCount,
  collapsed,
}: {
  tab: ShellTab
  onTab: (t: ShellTab) => void
  filterCount: number
  collapsed?: boolean
}) {
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1 px-1 py-2" role="tablist" aria-label="Left panel">
        {SHELL_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-label={label}
            title={label}
            onClick={() => onTab(id)}
            className={cn(
              'relative grid h-9 w-9 cursor-pointer place-items-center rounded-lg',
              tab === id ? 'bg-white/15 text-white' : 'text-navy-300 hover:bg-white/5 hover:text-white',
            )}
          >
            <Icon className="h-4 w-4" />
            {id === 'filters' && filterCount > 0 && (
              <span className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden />
            )}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="mx-3 flex gap-1 rounded-xl bg-white/5 p-1" role="tablist" aria-label="Left panel">
      {SHELL_TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => onTab(id)}
          className={cn(
            'relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition',
            tab === id ? 'bg-white/15 text-white shadow-sm' : 'text-navy-300 hover:text-white',
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
          {id === 'filters' && filterCount > 0 && (
            <span className="rounded-full bg-brand-500 px-1.5 text-[10px] font-bold text-white">{filterCount}</span>
          )}
        </button>
      ))}
    </div>
  )
}

function ActiveBrokerLayout() {
  const { tab, width, collapsed, filters, setTab, setCollapsed, setWidth } = useWorkspaceShell()
  const [drawer, setDrawer] = useState(false)
  const [drawerTab, setDrawerTab] = useState<ShellTab>('menu')
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const { data: pending = [] } = useApprovals(['pending'])
  const claimAlertsQ = useBrokerClaimAlerts()
  const claimAlertCount = claimAlertsQ.data?.count ?? 0
  const { data: me } = useMe()
  const category = useDataCategory()
  const mode = CATEGORY_LABEL[category]
  const orgName = me?.organisation?.name ?? 'Brokerage'
  const business = pathname.startsWith('/broker/commercial') || (pathname === '/broker/workspace' && new URLSearchParams(search).get('lens') === 'commercial')
  const filterCount = filters?.activeCount ?? 0
  const dragRef = useRef<{ startX: number; startW: number } | null>(null)

  useEffect(() => setDrawer(false), [pathname])
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawer])

  const onResizeStart = useCallback(
    (e: { preventDefault: () => void; clientX: number }) => {
      e.preventDefault()
      dragRef.current = { startX: e.clientX, startW: width }
      const onMove = (ev: MouseEvent) => {
        if (!dragRef.current) return
        setWidth(dragRef.current.startW + (ev.clientX - dragRef.current.startX))
      }
      const onUp = () => {
        dragRef.current = null
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
      }
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
    },
    [width, setWidth],
  )

  const openDrawer = (t: ShellTab = 'menu') => {
    setDrawerTab(t)
    setDrawer(true)
  }

  const shellBody = (activeTab: ShellTab, rail: boolean, mountAva: boolean) => (
    <>
      {!rail && activeTab === 'menu' && (
        <NavLinks collapsed={false} pending={pending.length} claimAlerts={claimAlertCount} />
      )}
      {!rail && activeTab === 'filters' && <FiltersTab />}
      {/* Ava stays mounted across Menu/Filters so conversation survives; unmount only for mobile drawer swap */}
      {mountAva ? <ShellAvaPanel hidden={rail || activeTab !== 'ava'} /> : null}
      {rail && (
        <div className="flex flex-1 flex-col items-center gap-2 px-1 pt-2">
          <span className="sr-only">Collapsed rail — choose Menu, Filters or Ava above</span>
        </div>
      )}
    </>
  )

  return (
    <div className="flex h-dvh bg-mist text-navy-900">
      <aside
        className={cn(
          'relative hidden shrink-0 flex-col border-r border-navy-800/10 bg-navy-900 text-navy-100 lg:flex',
          collapsed ? 'w-16' : '',
        )}
        style={collapsed ? undefined : { width }}
        aria-label="Broker left panel"
      >
        <div className={cn('flex h-14 items-center', collapsed ? 'justify-center px-2' : 'px-4')}>
          <Brand collapsed={collapsed} />
        </div>
        <ShellTabBar
          tab={tab}
          onTab={(t) => {
            setTab(t)
            if (collapsed) setCollapsed(false)
          }}
          filterCount={filterCount}
          collapsed={collapsed}
        />
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {shellBody(tab, collapsed, !(drawer && drawerTab === 'ava'))}
        </div>
        <WorkspaceContextPanel collapsed={collapsed} />
        <div className="space-y-1 border-t border-white/10 px-2 py-3">
          <HelpMenu collapsed={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className={cn(
              'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-navy-300 hover:bg-white/5 hover:text-white',
              collapsed && 'justify-center px-0',
            )}
            aria-label={collapsed ? 'Expand left panel' : 'Collapse left panel'}
            title={collapsed ? 'Expand left panel' : undefined}
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!collapsed && 'Collapse'}
          </button>
        </div>
        {!collapsed && (
          <button
            type="button"
            aria-label="Resize left panel"
            title="Drag to resize"
            onMouseDown={onResizeStart}
            className="absolute top-0 right-0 z-10 h-full w-1.5 cursor-col-resize border-0 bg-transparent hover:bg-brand-500/40"
          />
        )}
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Broker left panel">
          {/* pointer-events split so the dimmed backdrop cannot steal taps on Production (right half of the rail). */}
          <button
            type="button"
            className="absolute inset-0 z-0 cursor-pointer bg-navy-900/50"
            onClick={() => setDrawer(false)}
            aria-label="Close panel"
          />
          <aside className="relative z-10 flex h-full w-[min(22rem,90vw)] max-w-[90vw] flex-col bg-navy-900 text-navy-100 shadow-2xl animate-rise">
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
              <Brand />
              <button
                type="button"
                onClick={() => setDrawer(false)}
                className="grid h-11 w-11 cursor-pointer place-items-center rounded-lg text-navy-200 hover:bg-white/10"
                aria-label="Close panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ShellTabBar tab={drawerTab} onTab={setDrawerTab} filterCount={filterCount} />
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {drawerTab === 'menu' && (
                <NavLinks collapsed={false} pending={pending.length} claimAlerts={claimAlertCount} />
              )}
              {drawerTab === 'filters' && <FiltersTab />}
              {drawerTab === 'ava' && <ShellAvaPanel />}
              {drawerTab !== 'ava' && <span className="sr-only">Ava conversation resumes when you open the Ava tab</span>}
            </div>
            <div className="scroll-area max-h-[45dvh] shrink-0 border-t border-white/10">
              <WorkspaceContextPanel collapsed={false} />
            </div>
            <div className="shrink-0 space-y-1 border-t border-white/10 px-2 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <HelpMenu collapsed={false} />
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-navy-800/10 bg-white px-3 py-2 sm:gap-3 sm:px-5 sm:py-0">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => openDrawer('menu')}
              className="relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-navy-800/10 text-navy-800"
              aria-label="Open menu"
              aria-expanded={drawer}
            >
              <Menu className="h-5 w-5" />
              {pending.length > 0 && <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-amber-400 ring-2 ring-white" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={() => openDrawer('filters')}
              className="relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-navy-800/10 text-navy-800"
              aria-label="Open filters"
            >
              <Filter className="h-5 w-5" />
              {filterCount > 0 && <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-brand-500 ring-2 ring-white" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={() => openDrawer('ava')}
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-navy-800/10 text-navy-800"
              aria-label="Open Ava"
            >
              <Bot className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-navy-900">{orgName}</p>
              <CategorySwitch variant="light" className="mt-1 max-w-[13.5rem]" />
            </div>
          </div>
          <label className="relative hidden min-w-0 flex-1 md:block lg:max-w-md">
            <span className="sr-only">Search customers, items, policies</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-navy-400" />
            <input
              className="w-full rounded-full border border-navy-800/10 bg-mist/80 py-2 pr-3 pl-9 text-xs text-navy-900 placeholder:text-navy-400 focus:border-brand-500 focus:outline-none"
              placeholder="Search customers, items, policies…"
              defaultValue=""
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  navigate('/broker/customers')
                  setDrawer(false)
                }
              }}
            />
          </label>
          <div className="ml-auto flex items-center gap-2">
            <DataSourceBadge />
            <span
              className={cn(
                'hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 sm:inline-flex',
                category === 'live' ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-amber-200',
              )}
            >
              {mode} · {orgName}
            </span>
          </div>
        </header>
        <FintasticDemoHost />
        <BrokerSpecialAlertsBar />
        {category === 'sample' && (
          <div
            className="flex flex-wrap items-center justify-center gap-2 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-900 sm:px-5"
            role="status"
          >
            <span>Demo view — sample records only.</span>
            <CategorySwitch variant="light" className="max-w-[14rem]" />
          </div>
        )}
        <main className="scroll-area flex-1" data-identity={business ? 'business' : undefined}>
          <Suspense fallback={<div className="p-6"><LoadingState /></div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
