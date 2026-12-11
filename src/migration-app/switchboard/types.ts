import type { LucideIcon } from 'lucide-react'

/** Phase 1 ships Hub only; Overview / Matrix / Select are follow-on. */
export type SwitchboardMode = 'hub'

export type SwitchboardMetricKey =
  | 'collections'
  | 'jobs'
  | 'prospects'
  | 'quotes'
  | 'vehicles'
  | 'approvals'

export type SwitchboardTile = {
  key: string
  label: string
  to: string
  icon: LucideIcon
  /** Honest metric only — omit when no trusted source. */
  metricKey?: SwitchboardMetricKey
  /** Match path fragment for active state. */
  match?: string
  group?: 'ops' | 'work' | 'demo' | 'system'
}

export type SwitchboardMetrics = {
  collections: number | null
  jobs: number | null
  prospects: number | null
  quotes: number | null
  vehicles: number | null
  approvals: number | null
}
