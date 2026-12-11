import {
  ArrowLeftRight,
  BarChart3,
  Bot,
  Boxes,
  Car,
  Building2,
  CheckSquare,
  ClipboardCheck,
  Database,
  Factory,
  FileStack,
  House,
  Layers,
  Landmark,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Network,
  Palette,
  PiggyBank,
  Route,
  ScrollText,
  Search,
  ServerCog,
  Settings2,
  ShieldCheck,
  Sparkles,
  Store,
  UserCog,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react'
import type { FeatureKey } from '@/lib/features'

/** Insurance term: short-term (personal lines, commercial) or long-term (life, group risk, retirement, investments). */
export type Term = 'short' | 'long'
/** Market: personal and individual lines, or business and group lines. */
export type Market = 'personal' | 'business'

/** Nested destination under a primary nav item (applies a board filter / view). */
export interface NavView {
  to: string
  label: string
}

export interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
  badge?: boolean
  /** Other path prefixes that belong to this item, for the active state and the line chip. */
  match?: string[]
  /** Expandable views for the left Menu (e.g. Claims → Awaiting evidence). */
  views?: NavView[]
  feature?: FeatureKey
  roles?: string[]
}

export interface NavSection {
  id: string
  label?: string
  term?: Term
  market?: Market
  roles?: string[]
  feature?: FeatureKey
  items: NavItem[]
}

export const TERM_LABEL: Record<Term, string> = { short: 'Short-term', long: 'Long-term' }
export const MARKET_LABEL: Record<Market, string> = { personal: 'Personal', business: 'Business' }

export const TERM_STYLE: Record<Term, { rail: string; chip: string; heading: string }> = {
  short: { rail: 'bg-short-400', chip: 'border-short-200 bg-short-50 text-short-700', heading: 'text-short-400' },
  long: { rail: 'bg-long-400', chip: 'border-long-200 bg-long-50 text-long-700', heading: 'text-long-400' },
}
export const MARKET_DOT: Record<Market, string> = { personal: 'bg-personal-500', business: 'bg-business-500' }
export const MARKET_ACTIVE: Record<Market, string> = { personal: 'bg-personal-500/30 text-white', business: 'bg-business-500/40 text-white' }

const MANAGERS = ['manager', 'admin']

export const NAV: NavSection[] = [
  {
    id: 'main',
    items: [
      { to: '/broker/workboard', label: 'Workboard', icon: Layers, match: ['/broker/workboard'] },
      {
        to: '/broker/admin',
        label: 'Administration',
        icon: UserCog,
        match: ['/broker/admin'],
        roles: MANAGERS,
      },
      { to: '/broker/customers', label: 'Customer Area', icon: UserRound, match: ['/broker/customers', '/broker/book'] },
      { to: '/broker/policies', label: 'Policies', icon: ScrollText, match: ['/broker/policies'] },
      { to: '/broker/renewals', label: 'Renewals', icon: ArrowLeftRight, match: ['/broker/renewals'] },
      { to: '/broker/claims', label: 'Claims', icon: ClipboardCheck, match: ['/broker/claims'], badge: true },
      { to: '/broker/concierge', label: 'Concierge', icon: Sparkles, match: ['/broker/concierge'] },
      { to: '/broker/concierge/providers', label: 'Service providers', icon: Wrench, match: ['/broker/concierge/providers'] },
      { to: '/broker/routes', label: 'Routes', icon: Route },
      { to: '/broker/franchise', label: 'Franchise', icon: Store },
      { to: '/broker/overview', label: 'Overview', icon: LayoutDashboard },
      { to: '/broker/workspace', label: 'Ava · records', icon: Bot },
      { to: '/broker/leads', label: 'Leads', icon: Users },
      {
        to: '/broker/lead-intelligence',
        label: 'Lead Intelligence',
        icon: Sparkles,
        match: ['/broker/lead-intelligence'],
      },
      { to: '/broker/approvals', label: 'Approvals', icon: CheckSquare, badge: true },
      { to: '/broker/jobs', label: 'Tasks & Jobs', icon: ListChecks },
      {
        to: '/broker/admin/design-system',
        label: 'Design system',
        icon: Palette,
        match: ['/broker/admin/design-system'],
      },
    ],
  },
  {
    id: 'short-personal',
    label: 'Personal',
    term: 'short',
    market: 'personal',
    items: [
      { to: '/broker/personal', label: 'Personal lines', icon: House },
      { to: '/broker/quotes/sample-motor', label: 'Motor quotes', icon: Car, match: ['/broker/quotes'] },
    ],
  },
  {
    id: 'short-business',
    label: 'Business',
    term: 'short',
    market: 'business',
    items: [
      { to: '/broker/commercial/cover', label: 'Commercial cover', icon: Layers },
      { to: '/broker/commercial/clients', label: 'Business clients', icon: Building2 },
      { to: '/broker/commercial/risk-twins', label: 'Risk Twins', icon: Network, match: ['/broker/commercial/assessments'] },
      { to: '/broker/commercial/submissions', label: 'Submissions', icon: FileStack },
      { to: '/broker/cells', label: 'Cell captives', icon: Boxes, feature: 'specialist' },
    ],
  },
  {
    id: 'long-personal',
    label: 'Personal · individual',
    term: 'long',
    market: 'personal',
    items: [
      { to: '/broker/people', label: 'People', icon: UserRound, feature: 'life' },
      { to: '/broker/life/policies', label: 'Life policies', icon: ScrollText, feature: 'life', match: ['/broker/life/servicing', '/broker/life/advice'] },
      { to: '/broker/investments', label: 'Investments', icon: LineChart, feature: 'funds' },
    ],
  },
  {
    id: 'long-business',
    label: 'Business · group',
    term: 'long',
    market: 'business',
    items: [
      { to: '/broker/benefits/employers', label: 'Employers & schemes', icon: Factory, feature: 'life' },
      { to: '/broker/funds', label: 'Retirement funds', icon: PiggyBank, feature: 'funds' },
      { to: '/broker/transfers', label: 'Transfers', icon: ArrowLeftRight, feature: 'funds' },
      { to: '/broker/governance', label: 'Governance & trustees', icon: Landmark, feature: 'specialist' },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { to: '/broker/controls/imports', label: 'Controls', icon: ShieldCheck, feature: 'controls', match: ['/broker/controls'] },
      { to: '/broker/investigations', label: 'Investigations', icon: Search, feature: 'controls' },
      { to: '/broker/compliance', label: 'Compliance register', icon: ClipboardCheck, feature: 'specialist' },
      { to: '/broker/executive', label: 'Executive dashboard', icon: BarChart3, feature: 'specialist', roles: MANAGERS },
      { to: '/broker/financials', label: 'Broker financials', icon: Landmark, match: ['/broker/financials'] },
      { to: '/broker/settings/profile', label: 'Brokerage settings', icon: Settings2, match: ['/broker/settings', '/broker/imports'] },
    ],
  },
  {
    id: 'systems',
    label: 'Systems',
    roles: MANAGERS,
    items: [
      { to: '/broker/systems', label: 'Systems overview', icon: ServerCog, end: true },
      { to: '/broker/systems/database', label: 'Database & ERD', icon: Database },
      { to: '/broker/systems/agents', label: 'Agents & copilots', icon: Bot },
    ],
  },
]

/** Slim daily shell: Workboard → Customer Area → policies/claims/renewals → Concierge. Ava lives in the shell Ava tab. */
export const PRIMARY_NAV: NavItem[] = [
  { to: '/broker/workboard', label: 'Workboard', icon: Layers, match: ['/broker/workboard'] },
  {
    to: '/broker/admin',
    label: 'Administration',
    icon: UserCog,
    match: ['/broker/admin'],
    roles: MANAGERS,
  },
  { to: '/broker/customers', label: 'Customer Area', icon: UserRound, match: ['/broker/customers', '/broker/book'] },
  { to: '/broker/policies', label: 'Policies', icon: ScrollText, match: ['/broker/policies'] },
  {
    to: '/broker/claims',
    label: 'Claims',
    icon: ClipboardCheck,
    match: ['/broker/claims'],
    badge: true,
    views: [
      { to: '/broker/claims', label: 'All claims' },
      { to: '/broker/claims?filter=missing_evidence', label: 'Awaiting evidence' },
      { to: '/broker/claims?filter=new', label: 'New incidents' },
      { to: '/broker/claims?filter=awaiting_insurer', label: 'Awaiting insurer' },
      { to: '/broker/claims?filter=overdue', label: 'Overdue follow-ups' },
    ],
  },
  { to: '/broker/renewals', label: 'Renewals', icon: ArrowLeftRight, match: ['/broker/renewals'] },
  { to: '/broker/concierge', label: 'Concierge', icon: Sparkles, match: ['/broker/concierge'] },
]

/** Full product nav under More (Routes, Franchise, lines, Team/Settings, systems, etc.). */
export const MORE_NAV: NavSection[] = NAV.map((section) => {
  if (section.id !== 'main') return section
  const primaryTos = new Set(PRIMARY_NAV.map((i) => i.to))
  return {
    ...section,
    items: section.items.filter((i) => !primaryTos.has(i.to)),
  }
})

const startsWith = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`)

/** Whether a nav item owns the current path, including its extra `match` prefixes. */
export function itemMatches(item: NavItem, pathname: string): boolean {
  if (item.end) return pathname === item.to
  return [item.to, ...(item.match ?? [])].some((p) => startsWith(pathname, p))
}

/** Whether a nested Menu view matches the current location (path + search). */
export function viewMatches(view: NavView, pathname: string, search: string): boolean {
  const url = new URL(view.to, 'http://local')
  if (!startsWith(pathname, url.pathname) && pathname !== url.pathname) return false
  const want = url.searchParams
  if ([...want.keys()].length === 0) {
    // "All …" view: active when no filter/query chips are set for that board
    const cur = new URLSearchParams(search)
    return !cur.get('filter') && !cur.get('qfilter') && !cur.get('kpi')
  }
  const cur = new URLSearchParams(search)
  for (const [k, v] of want.entries()) {
    if (cur.get(k) !== v) return false
  }
  return true
}

/** The insurance line a broker screen belongs to, or null for cross-line screens such as Overview or Controls. */
export function lineForPath(pathname: string): { term: Term; market: Market } | null {
  for (const s of MORE_NAV) if (s.term && s.market && s.items.some((i) => itemMatches(i, pathname))) return { term: s.term, market: s.market }
  return null
}

export const lineLabel = (line: { term: Term; market: Market }) => `${TERM_LABEL[line.term]} · ${MARKET_LABEL[line.market]}`
