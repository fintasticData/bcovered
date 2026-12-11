import {
  Bot,
  Briefcase,
  Car,
  ClipboardList,
  FileText,
  HelpCircle,
  Home,
  Layers,
  Network,
  Phone,
  Route,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import type { SwitchboardMetricKey, SwitchboardMetrics, SwitchboardTile } from './types'

/** Universal Ops destinations for the Fintastic Switchboard Hub in /migration/app. */
export const SWITCHBOARD_TILES: SwitchboardTile[] = [
  { key: 'home', label: 'My Day', to: '/migration/app/my-day', icon: Home, match: '/my-day', group: 'ops' },
  {
    key: 'collections',
    label: 'Collections',
    to: '/migration/app/collections',
    icon: Layers,
    metricKey: 'collections',
    match: '/collections',
    group: 'ops',
  },
  {
    key: 'prospects',
    label: 'Prospects',
    to: '/migration/app/collections',
    icon: Users,
    metricKey: 'prospects',
    match: '/collections',
    group: 'ops',
  },
  {
    key: 'processes',
    label: 'Jobs',
    to: '/migration/app/processes',
    icon: ClipboardList,
    metricKey: 'jobs',
    match: '/processes',
    group: 'work',
  },
  {
    key: 'approvals',
    label: 'Approvals',
    to: '/migration/app/processes',
    icon: FileText,
    metricKey: 'approvals',
    match: '/processes',
    group: 'work',
  },
  {
    key: 'process-board',
    label: 'Process board',
    to: '/migration/app/process-board',
    icon: Route,
    match: '/process-board',
    group: 'work',
  },
  {
    key: 'journeys',
    label: 'Journeys',
    to: '/migration/app/journeys',
    icon: Briefcase,
    match: '/journeys',
    group: 'work',
  },
  {
    key: 'concierge',
    label: 'Concierge',
    to: '/migration/app/concierge',
    icon: UserRound,
    match: '/concierge',
    group: 'ops',
  },
  {
    key: 'vehicles',
    label: 'Vehicles',
    to: '/migration/app/demos/my-vehicles',
    icon: Car,
    metricKey: 'vehicles',
    match: '/my-vehicles',
    group: 'demo',
  },
  {
    key: 'quotes',
    label: 'Quotes',
    to: '/migration/app/demos/call-me-back',
    icon: Phone,
    metricKey: 'quotes',
    match: '/call-me-back',
    group: 'demo',
  },
  {
    key: 'ai-helpers',
    label: 'AI Helpers',
    to: '/migration/app/ai-helpers',
    icon: Users,
    match: '/ai-helpers',
    group: 'demo',
  },
  {
    key: 'ava',
    label: 'Ask Ava',
    to: '/migration/app/ava',
    icon: Bot,
    match: '/ava',
    group: 'ops',
  },
  {
    key: 'demos',
    label: 'Demos',
    to: '/migration/app/demos',
    icon: Sparkles,
    match: '/demos',
    group: 'demo',
  },
  {
    key: 'help',
    label: 'Help',
    to: '/migration/app/help',
    icon: HelpCircle,
    match: '/help',
    group: 'system',
  },
  {
    key: 'mcp',
    label: 'MCP',
    to: '/migration/mcp',
    icon: Network,
    match: '/migration/mcp',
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
  if (tile.match === '/migration/mcp') return pathname.startsWith('/migration/mcp')
  if (!tile.match) return pathname === tile.to
  return pathname.includes(tile.match)
}
