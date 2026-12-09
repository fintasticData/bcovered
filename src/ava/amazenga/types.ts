import type { SurfaceLayoutMode, SurfacePaletteId, SurfaceDensity } from '../surface/themes/palettes'
import type { SurfaceSpec } from '../surface/types/surfaceSpec'

export type AudienceMode = 'broker' | 'customer'
export type RailSide = 'left' | 'right' | 'full' | 'collapsed'
export type TrayInclusion = 'referenced' | 'analysis' | 'action'
export type RhythmMode =
  | 'manual'
  | 'awakening'
  | 'preparation'
  | 'performance'
  | 'focus'
  | 'reflection'
  | 'custom'

export type AmazengaNav =
  | 'my_day'
  | 'growth'
  | 'quotes'
  | 'policies'
  | 'pursuits'
  | 'desks'
  | 'workspace'
  | 'discover'
  | 'channels'
  | 'inspect'
  | 'studio'

export type EntityRef = {
  entityType: string
  id: string
  label: string
  dataRef?: string
  pinned?: boolean
}

export type TrayItem = {
  id: string
  objectKind:
    | 'attachment'
    | 'record'
    | 'collection'
    | 'dataset'
    | 'image'
    | 'document'
    | 'output'
    | 'analysis'
    | 'communication'
    | 'quote'
    | 'process'
    | 'approval'
    | 'view'
  inclusion: TrayInclusion
  label: string
  entityType?: string
  entityId?: string
  payload?: Record<string, unknown>
  pinned?: boolean
  pursuitId?: string
}

export type DeskTemplate = {
  id: string
  title: string
  audience: AudienceMode[]
  layout: SurfaceLayoutMode
  theme: SurfacePaletteId
  density: SurfaceDensity
  defaultNav: AmazengaNav
  filters?: Record<string, string>
  preferredUtterance?: string
  isTemplate: true
}

export type DeskInstance = {
  id: string
  templateId?: string
  title: string
  createdAt: string
  prefs: {
    layout: SurfaceLayoutMode
    theme: SurfacePaletteId
    density: SurfaceDensity
  }
  filters: Record<string, string>
  selectedIds: string[]
  currentRecords: EntityRef[]
  trayItemIds: string[]
  conversationSnippet?: string
  pursuitIds: string[]
  isTemplate: false
}

export type WorkspaceContextPayload = {
  application: 'B-Covered'
  framework: 'Fintastic AZ Amazenga'
  environment: 'demo' | 'live'
  tenantId?: string
  userId?: string
  role: string
  audienceMode: AudienceMode
  workspaceId: string
  conversationId: string
  deskInstanceId?: string
  currentRecords: EntityRef[]
  recentRecords: EntityRef[]
  relationships: Array<{ id: string; from: string; to: string; description: string }>
  activeComponents: Array<{ instanceId: string; component: string; dataRef: string }>
  selection: { ids: string[]; scope: 'visible' | 'matching' }
  filters: Record<string, string>
  activePresentation?: { title?: string; correlationId?: string; layoutHint?: string }
  activeComparisonRef?: string | null
  tray: Array<{ itemId: string; kind: string; inclusion: TrayInclusion; label: string }>
  pursuits: Array<{ id: string; title: string; status: string }>
  authorisedCapabilities: string[]
  rhythmMode: RhythmMode
  layoutLocked: boolean
  /** Official CI slice — Ava must not invent colours or recreate logos. */
  brandDesign?: ReturnType<typeof import('@/themes/bcovered/brand.config').brandContextForAva>
}

export type AmazengaChrome = {
  railWidthPx: number
  railSide: RailSide
  trayCollapsed: boolean
  audienceMode: AudienceMode
  rhythmMode: RhythmMode
  layoutLocked: boolean
  autoAdapt: boolean
  activeComparisonRef: string | null
  proposedLayout: SurfaceLayoutMode | null
}

export type AmazengaSnapshotExtras = {
  chrome: AmazengaChrome
  nav: AmazengaNav
  currentRecords: EntityRef[]
  recentRecords: EntityRef[]
  tray: TrayItem[]
  deskTemplates: DeskTemplate[]
  deskInstances: DeskInstance[]
  history: Array<{ id: string; title: string; at: string; spec: SurfaceSpec | null; chrome: AmazengaChrome }>
  workspaceId: string
  conversationId: string
}
