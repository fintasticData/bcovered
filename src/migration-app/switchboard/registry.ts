import {
  Bot,
  Briefcase,
  Car,
  ClipboardList,
  Code2,
  FileText,
  Globe,
  LayoutGrid,
  HelpCircle,
  Home,
  Layers,
  Network,
  PawPrint,
  Phone,
  Route,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import { avaPath, DEV_BASE, isUnder, MCP_PATH, SITE_HOME } from '@/lib/routes'
import type { SwitchboardMetricKey, SwitchboardMetrics, SwitchboardTile } from './types'

/** Universal Ops destinations for the Fintastic Switchboard Hub in /app. */
export const SWITCHBOARD_TILES: SwitchboardTile[] = [
  { key: 'home', label: 'My Day', to: '/app/my-day', icon: Home, match: '/my-day', group: 'ops' },
  {
    key: 'collections',
    label: 'Collections',
    to: '/app/collections',
    icon: Layers,
    metricKey: 'collections',
    match: '/collections',
    group: 'ops',
  },
  {
    key: 'prospects',
    label: 'Prospects',
    to: '/app/collections',
    icon: Users,
    metricKey: 'prospects',
    match: '/collections',
    group: 'ops',
  },
  {
    key: 'processes',
    label: 'Jobs',
    to: '/app/processes',
    icon: ClipboardList,
    metricKey: 'jobs',
    match: '/processes',
    group: 'work',
  },
  {
    key: 'approvals',
    label: 'Approvals',
    to: '/app/processes',
    icon: FileText,
    metricKey: 'approvals',
    match: '/processes',
    group: 'work',
  },
  {
    key: 'process-board',
    label: 'Process board',
    to: '/app/process-board',
    icon: Route,
    match: '/process-board',
    group: 'work',
  },
  {
    key: 'journeys',
    label: 'Journeys',
    to: '/app/journeys',
    icon: Briefcase,
    match: '/journeys',
    group: 'work',
  },
  {
    key: 'concierge',
    label: 'Concierge',
    to: '/app/concierge',
    icon: UserRound,
    match: '/concierge',
    group: 'ops',
  },
  {
    key: 'vehicles',
    label: 'Vehicles',
    to: '/app/demos/my-vehicles',
    icon: Car,
    metricKey: 'vehicles',
    match: '/my-vehicles',
    group: 'demo',
  },
  {
    key: 'pets',
    label: 'Pets',
    to: '/pets/my',
    icon: PawPrint,
    match: '/pets',
    group: 'ops',
  },
  {
    key: 'quotes',
    label: 'Quotes',
    to: '/app/demos/call-me-back',
    icon: Phone,
    metricKey: 'quotes',
    match: '/call-me-back',
    group: 'demo',
  },
  {
    key: 'ai-helpers',
    label: 'AI Helpers',
    to: '/app/ai-helpers',
    icon: Users,
    match: '/ai-helpers',
    group: 'demo',
  },
  {
    key: 'ava',
    label: 'Ask Ava',
    to: '/app/ava',
    icon: Bot,
    match: '/ava',
    group: 'ops',
  },
  {
    key: 'demos',
    label: 'Demos',
    to: '/app/demos',
    icon: Sparkles,
    match: '/demos',
    group: 'demo',
  },
  {
    key: 'help',
    label: 'Help',
    to: '/app/help',
    icon: HelpCircle,
    match: '/help',
    group: 'system',
  },
  {
    key: 'ava-work',
    label: 'Ava Work',
    to: avaPath('desk'),
    icon: LayoutGrid,
    group: 'system',
  },
  {
    key: 'site',
    label: 'BCovered site',
    to: SITE_HOME,
    icon: Globe,
    group: 'system',
  },
  {
    key: 'mcp',
    label: 'MCP',
    to: MCP_PATH,
    icon: Network,
    match: MCP_PATH,
    group: 'system',
  },
  {
    key: 'development',
    label: 'Development',
    to: DEV_BASE,
    icon: Code2,
    group: 'system',
  },
]

export function badgeForTile(tile: SwitchboardTile, metrics: SwitchboardMetrics): number | null {
  if (!tile.metricKey) return null
  const v = metrics[tile.metricKey as SwitchboardMetricKey]
  if (v == null || v <= 0) return null
  return v
}

export function tileIsActive(tile: SwitchboardTile, pathname: string): boolean {
  if (tile.match === MCP_PATH) return isUnder(pathname, MCP_PATH)
  if (!tile.match) return pathname === tile.to
  return pathname.includes(tile.match)
}
