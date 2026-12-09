import type { SurfaceComponentKey } from '../types/surfaceSpec'

export type ComponentCategory =
  | 'data'
  | 'information'
  | 'analytics'
  | 'relationships'
  | 'operations'
  | 'decisions'
  | 'processes'
  | 'governance'
  | 'documents'
  | 'intelligence'

export interface SurfaceComponentDef {
  key: SurfaceComponentKey
  category: ComponentCategory
  label: string
  description: string
  schemaVersion: number
  enabled: boolean
  supportsBulk?: boolean
  supportsExpand?: boolean
}

export const SURFACE_COMPONENT_REGISTRY: SurfaceComponentDef[] = [
  { key: 'kpi_strip', category: 'information', label: 'KPI strip', description: 'Attention counts and metrics', schemaVersion: 1, enabled: true },
  { key: 'flexible_grid', category: 'data', label: 'Flexible grid', description: 'Filterable expandable rows', schemaVersion: 1, enabled: true, supportsBulk: true, supportsExpand: true },
  { key: 'record_list', category: 'data', label: 'Record list', description: 'Compact selectable list', schemaVersion: 1, enabled: true, supportsBulk: true },
  { key: 'explanation', category: 'intelligence', label: 'Explanation', description: 'Verified narrative of findings', schemaVersion: 1, enabled: true },
  { key: 'recommendation', category: 'intelligence', label: 'Recommendation', description: 'Suggested next actions', schemaVersion: 1, enabled: true },
  { key: 'comparison_table', category: 'decisions', label: 'Comparison table', description: 'Side-by-side value comparison', schemaVersion: 1, enabled: true },
  { key: 'approval_card', category: 'governance', label: 'Approval card', description: 'Gate before consequential writes', schemaVersion: 1, enabled: true },
  { key: 'bulk_selection_bar', category: 'operations', label: 'Bulk selection bar', description: 'Select and act on many rows', schemaVersion: 1, enabled: true, supportsBulk: true },
  { key: 'progress_status', category: 'governance', label: 'Progress status', description: 'Per-record bulk execution outcomes', schemaVersion: 1, enabled: true },
  { key: 'chart_bar', category: 'analytics', label: 'Bar chart', description: 'Simple distribution / comparison chart', schemaVersion: 1, enabled: true },
  { key: 'timeline', category: 'processes', label: 'Timeline', description: 'Process / event timeline', schemaVersion: 1, enabled: true },
  { key: 'relationship_map', category: 'relationships', label: 'Relationship map', description: 'Entity relationship sketch', schemaVersion: 1, enabled: true },
  { key: 'form_fields', category: 'operations', label: 'Form fields', description: 'Inline editable fields', schemaVersion: 1, enabled: true },
  { key: 'document_list', category: 'documents', label: 'Document list', description: 'Quotes, policies, attachments', schemaVersion: 1, enabled: true },
  { key: 'my_day', category: 'information', label: 'My Day', description: 'Role-aware morning workspace', schemaVersion: 1, enabled: true },
  { key: 'empty_state', category: 'information', label: 'Empty state', description: 'No matching records', schemaVersion: 1, enabled: true },
  { key: 'error_state', category: 'information', label: 'Error state', description: 'Capability or data failure', schemaVersion: 1, enabled: true },
  { key: 'permission_denied', category: 'governance', label: 'Permission denied', description: 'Authorisation failure', schemaVersion: 1, enabled: true },
  { key: 'workspace_controls', category: 'intelligence', label: 'Workspace controls', description: 'Layout, theme and density widget', schemaVersion: 1, enabled: true },
  { key: 'insight_briefing', category: 'intelligence', label: 'Insight briefing', description: 'Progressive matters Ava thinks you should know', schemaVersion: 1, enabled: true },
  { key: 'rhythm_timeline', category: 'information', label: 'Rhythm timeline', description: 'Manual working-day rhythm stages', schemaVersion: 1, enabled: true },
  { key: 'quote_board', category: 'decisions', label: 'Quote board', description: 'Flagship quotes presentation', schemaVersion: 1, enabled: true, supportsBulk: true, supportsExpand: true },
  { key: 'policy_hub', category: 'data', label: 'Policy hub', description: 'Policy management presentation', schemaVersion: 1, enabled: true, supportsBulk: true, supportsExpand: true },
]

export function getComponentDef(key: string): SurfaceComponentDef | undefined {
  return SURFACE_COMPONENT_REGISTRY.find((c) => c.key === key)
}

export function isRegisteredComponent(key: string): key is SurfaceComponentKey {
  return SURFACE_COMPONENT_REGISTRY.some((c) => c.key === key && c.enabled)
}
