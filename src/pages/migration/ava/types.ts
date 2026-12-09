import type { DataCategory } from '@/lib/supabase/category'

/** Trusted inline components Ava may render in the migration workspace. */
export type AvaObjectComponent =
  | 'renewal_comparison'
  | 'renewals_call_grid'
  | 'quote_alternatives'
  | 'broker_task_card'
  | 'theme_swatch_strip'
  | 'renewal_call_view'
  | 'offer_receipt'
  | 'offer_approval'
  | 'claims_followup_grid'
  | 'leads_followup_grid'
  | 'my_day_board'
  | 'template_card'
  | 'starter_pack_preview'
  | 'no_matching_offer'
  | 'endorsements_grid'
  | 'documents_grid'
  | 'valuations_grid'
  | 'client_overview'

export type AvaObjectCommand = 'sort' | 'filter' | 'expand' | 'select' | 'resize' | 'apply_theme' | 'archive' | 'restore'

export type ObjectBoardScope = 'queue' | 'case' | 'thread'

export interface ObjectDescriptor {
  instanceId: string
  component: AvaObjectComponent
  dataRef: string
  /** Snapshot or live pointer; reopen rechecks access. */
  freshness: 'snapshot' | 'live'
  columns?: string[]
  rowKey?: string
  expandType?: string
  commands?: AvaObjectCommand[]
  /** Opaque payload for the registered renderer. */
  payload: unknown
  accessOk?: boolean
  unavailableReason?: string
  /** Where this object belongs on the desk. Defaults inferred from component. */
  boardScope?: ObjectBoardScope
  /** Case id when boardScope is case — used for tab filtering. */
  caseId?: string | null
}

export const QUEUE_COMPONENTS: AvaObjectComponent[] = [
  'renewals_call_grid',
  'claims_followup_grid',
  'leads_followup_grid',
  'endorsements_grid',
  'documents_grid',
  'valuations_grid',
]

export function inferBoardScope(o: Pick<ObjectDescriptor, 'component' | 'boardScope'>): ObjectBoardScope {
  if (o.boardScope) return o.boardScope
  if (QUEUE_COMPONENTS.includes(o.component)) return 'queue'
  if (
    o.component === 'theme_swatch_strip' ||
    o.component === 'starter_pack_preview' ||
    o.component === 'template_card' ||
    o.component === 'my_day_board'
  ) {
    return 'thread'
  }
  return 'case'
}

export interface PermittedAction {
  id: string
  label: string
  tool: string
  args?: Record<string, unknown>
}

export interface ActiveRecordRef {
  id: string
  label: string
  kind: 'renewal' | 'theme' | 'task' | 'vehicle' | 'policy' | 'claim' | 'template' | 'lead'
  dataRef: string
}

export type DeskTabKind = 'queue' | 'case' | 'split' | 'my_day'

export interface PendingActivity {
  kind: 'build_view'
  source: 'chip' | 'plus' | 'speech' | 'text'
  startedAt: string
}

export interface DeskTabUiState {
  filters?: Record<string, string>
  sortKey?: string
  scrollTop?: number
  selectedId?: string | null
  layoutSnapshot?: unknown
}

export interface DeskCaseRef {
  id: string
  label: string
  kind: ActiveRecordRef['kind']
  dataRef: string
}

export interface DeskTab {
  id: string
  title: string
  kind: DeskTabKind
  /** Bound case when kind is case or split with focused client. */
  caseRef: DeskCaseRef | null
  pinned: boolean
  uiState: DeskTabUiState
  /** Objects scoped to this tab (case/detail). Queue tabs may share thread objects filtered by component. */
  objectIds: string[]
  createdAt: string
  updatedAt: string
}

export interface PendingResultBind {
  correlationId: string
  caseId: string
  tabId: string | null
  recordId: string | null
  createdAt: string
  objects?: ObjectDescriptor[]
  notified?: boolean
}

export interface LayoutHistoryEntry {
  id: string
  at: string
  layout: unknown
  source: 'chat' | 'drag' | 'keyboard' | 'system'
}

export interface AvaThreadState {
  threadId: string
  objects: ObjectDescriptor[]
  selected: ActiveRecordRef | null
  /** Display order of row keys for the last grid (for “third one”). */
  displayedOrder: string[]
  correlationIds: string[]
  updatedAt: string
  /** Desktop work surface tabs. */
  tabs: DeskTab[]
  activeTabId: string | null
  closedTabs: DeskTab[]
  layoutHistory: LayoutHistoryEntry[]
  pendingBinds: PendingResultBind[]
  /** Session-level arrangement applied for “rest of my calls”. */
  sessionTemplateId: string | null
  environmentLabel: string
}

/** Desk mutations returned from a turn for the workspace store to apply. */
export type DeskOp =
  | { type: 'ensure_queue_tab'; title?: string; refresh?: boolean; matchTitle?: boolean }
  | { type: 'ensure_my_day_tab' }
  | { type: 'open_or_focus_case'; caseRef: DeskCaseRef; title?: string; forceDuplicate?: boolean }
  | { type: 'split_active' }
  | { type: 'focus_tab'; tabId: string }
  | { type: 'rename_tab'; tabId: string; title: string }
  | { type: 'pin_tab'; tabId: string; pinned?: boolean }
  | { type: 'close_tab'; tabId: string }
  | { type: 'restore_tab'; tabId: string }
  | { type: 'push_layout'; layout: unknown; source?: LayoutHistoryEntry['source'] }
  | { type: 'undo_layout' }
  | { type: 'stamp_request'; correlationId: string; caseId: string; tabId?: string | null; recordId?: string | null }
  | { type: 'attach_pending_result'; correlationId: string; objects: ObjectDescriptor[] }
  | { type: 'set_session_template'; templateId: string | null }
  | { type: 'set_environment'; label: string }
  | { type: 'patch_tab_ui'; tabId?: string | null; uiState: DeskTabUiState }

/** Generic reusable view definition (insurance fields only as bindings). */
export interface ComparisonRule {
  id: string
  /** e.g. highlight_lowest_monthly_among_comparable_meeting_requested_basic_excess */
  ruleKey: string
  fieldBindings: Record<string, string>
  qualifyMissingTerms: boolean
}

export interface WorkspaceTemplateDefinition {
  componentTypes: AvaObjectComponent[]
  parameterisedSources: Array<{ key: string; sourceType: string }>
  layout: {
    panels: Array<{ id: string; width: 'narrow' | 'medium' | 'wide'; order: number }>
    highlightFields: string[]
    requestAboveQuotes?: boolean
  }
  comparisonRules: ComparisonRule[]
  themeRef: string | null
  allowedActions: string[]
  fieldRules?: Record<string, unknown>
}

export interface WorkspaceTemplate {
  id: string
  name: string
  purpose: string
  roleKey: string
  taskKey: string
  ownerScope: 'personal' | 'brokerage'
  ownerUserId: string | null
  tenantId: string
  version: number
  publishedAt: string | null
  definition: WorkspaceTemplateDefinition
  dataCategory: DataCategory
  createdAt: string
  updatedAt: string
}

export interface WorkspaceDefault {
  id: string
  roleKey: string
  taskKey: string
  ownerScope: 'personal' | 'brokerage' | 'built_in'
  ownerUserId: string | null
  tenantId: string
  templateId: string
  templateVersion: number
  createdAt: string
}

export interface PinnedCase {
  id: string
  userId: string
  tenantId: string
  environment: string
  caseRef: DeskCaseRef
  queueRef: string | null
  uiState: DeskTabUiState
  createdAt: string
}

export interface CapabilityAvailability {
  capability_key: string
  business_name: string
  family: string
  handler_name: string
  io_class: 'read' | 'write'
  owned_by_copilot: 'ava' | 'russ' | 'shared'
  /** Role entitlement for current user */
  entitled: boolean
  /** Registry enabled flag */
  enabled: boolean
  /** implemented | in_development | demo | disconnected | awaiting */
  implementation_coverage: string
  /** Provider reachable / sample-only */
  provider_availability: 'connected' | 'demo' | 'disconnected' | 'unknown'
  example_utterance?: string
  source_screen?: string
  audiences: Array<'customer' | 'broker' | 'manager' | 'admin'>
}

export interface McpRunRecord {
  id: string
  correlation_id: string
  thread_id: string | null
  actor: string
  operation: string
  status: 'running' | 'completed' | 'failed' | 'waiting' | 'cancelled'
  duration_ms: number | null
  started_at: string
  finished_at: string | null
  result_count: number
  error_safe: string | null
  tenant_scope: string
  category: DataCategory
  steps?: Array<{ label: string; status: string; detail?: string }>
}

export type ThemeScope = 'built_in' | 'personal' | 'brokerage'

export interface ThemeRoles {
  background: string
  surface: string
  text: string
  accent: string
  textOnAccent: string
}

export interface AppearanceTheme {
  id: string
  scope: ThemeScope
  owner_user_id: string | null
  name: string
  swatches: string[]
  roles: ThemeRoles
  styleTags: string[]
  bestFor: string[]
  revision: number
  archived_at: string | null
  starter_key: string | null
  created_at: string
  updated_at: string
}

export interface RenewalViewPreset {
  id: string
  name: string
  theme_id: string
  layout: {
    panels: Array<{ id: string; width: 'narrow' | 'medium' | 'wide'; order: number }>
    highlightFields: string[]
  }
  owner_user_id: string
  created_at: string
}
