import type { SurfaceDensity, SurfaceLayoutMode, SurfacePaletteId, SurfaceWidth } from '../themes/palettes'

/** Provenance — Ava must distinguish verified data from estimates/recommendations. */
export type SurfaceProvenance = 'verified' | 'calculated' | 'estimate' | 'recommendation'

export type SurfaceComponentKey =
  | 'kpi_strip'
  | 'flexible_grid'
  | 'explanation'
  | 'recommendation'
  | 'comparison_table'
  | 'approval_card'
  | 'bulk_selection_bar'
  | 'progress_status'
  | 'record_list'
  | 'chart_bar'
  | 'timeline'
  | 'relationship_map'
  | 'form_fields'
  | 'document_list'
  | 'my_day'
  | 'empty_state'
  | 'error_state'
  | 'permission_denied'
  | 'workspace_controls'
  | 'insight_briefing'
  | 'rhythm_timeline'
  | 'quote_board'
  | 'policy_hub'

export type SurfaceObjectState = 'ready' | 'loading' | 'empty' | 'partial' | 'error' | 'permission_denied'

export interface SurfaceActionRef {
  id: string
  label: string
  /** Registered capability key or local surface action. */
  capabilityKey?: string
  tool?: string
  args?: Record<string, unknown>
  requiresApproval?: boolean
  bulk?: boolean
  primary?: boolean
}

export interface SurfaceObjectSpec {
  instanceId: string
  component: SurfaceComponentKey
  title?: string
  dataRef: string
  state?: SurfaceObjectState
  provenance?: SurfaceProvenance
  layoutHint?: 'full' | 'half' | 'third' | 'rail' | 'inline'
  columns?: string[]
  rowKey?: string
  expandable?: boolean
  selectable?: boolean
  actions?: SurfaceActionRef[]
  /** Opaque payload validated against component registry schema. */
  payload: unknown
  unavailableReason?: string
}

/** Validated structured display specification — never executable frontend code. */
export interface SurfaceSpec {
  version: 1
  workspaceId?: string
  title?: string
  summary?: string
  layoutHint?: SurfaceLayoutMode
  objects: SurfaceObjectSpec[]
  suggestedQuestions?: string[]
  permittedActions?: SurfaceActionRef[]
  correlationId?: string
}

export interface SurfacePrefs {
  layout: SurfaceLayoutMode
  theme: SurfacePaletteId
  density: SurfaceDensity
  width: SurfaceWidth
}

export interface AvaStartupContext {
  application: 'B-Covered'
  environment: 'demo' | 'live'
  user_context: {
    role: string
    permissions_source: 'server'
    displayName?: string
  }
  registries: {
    entities: 'entity_registry'
    relationships: 'relationship_registry'
    capabilities: 'capability_registry'
    processes: 'process_registry'
    components: 'surface_component_registry'
    business_rules: 'business_rule_registry'
  }
  surface: SurfacePrefs & { default_view: string }
}

export interface ChatMessage {
  id: string
  role: 'user' | 'ava' | 'system'
  text: string
  at: string
  spec?: SurfaceSpec
  provenanceNotes?: string[]
}

export interface SelectedRecord {
  id: string
  label: string
  entity: string
  dataRef: string
}

export interface BulkJobRecord {
  id: string
  label: string
  status: 'pending' | 'validated' | 'approved' | 'running' | 'succeeded' | 'failed' | 'skipped'
  message?: string
  preview?: Record<string, unknown>
}

export interface BulkJob {
  id: string
  capabilityKey: string
  title: string
  status: 'preview' | 'awaiting_approval' | 'running' | 'completed' | 'cancelled' | 'failed'
  createdAt: string
  updatedAt: string
  idempotencyKey: string
  records: BulkJobRecord[]
  dryRun: boolean
  pursuitId?: string
  summary?: string
}

export interface Pursuit {
  id: string
  title: string
  status: 'active' | 'paused' | 'completed' | 'archived'
  createdAt: string
  updatedAt: string
  context: {
    filters: Record<string, string>
    selectedIds: string[]
    conversationSnippet?: string
    workspaceSnapshotId?: string
  }
  bulkJobIds: string[]
}

export interface SavedWorkspace {
  id: string
  title: string
  createdAt: string
  prefs: SurfacePrefs
  filters: Record<string, string>
  selectedIds: string[]
  objects: SurfaceObjectSpec[]
  messages: ChatMessage[]
  pursuitIds: string[]
}
