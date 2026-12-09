import { brandContextForAva } from '@/themes/bcovered/brand.config'
import { RELATIONSHIP_REGISTRY } from '../../surface/data/entityRegistry'
import { listAvailableCapabilities } from '../../surface/data/capabilityRegistry'
import type { SurfaceSpec } from '../../surface/types/surfaceSpec'
import type {
  AmazengaChrome,
  AudienceMode,
  EntityRef,
  TrayItem,
  WorkspaceContextPayload,
} from '../types'

export function buildWorkspaceContext(input: {
  role: string
  environment: 'demo' | 'live'
  audienceMode: AudienceMode
  chrome: AmazengaChrome
  workspaceId: string
  conversationId: string
  deskInstanceId?: string
  currentRecords: EntityRef[]
  recentRecords: EntityRef[]
  selectedIds: string[]
  filters: Record<string, string>
  activeSpec: SurfaceSpec | null
  tray: TrayItem[]
  pursuits: Array<{ id: string; title: string; status: string }>
}): WorkspaceContextPayload {
  const currentTypes = new Set(input.currentRecords.map((r) => r.entityType))
  const relationships = RELATIONSHIP_REGISTRY.filter(
    (rel) => currentTypes.has(rel.from) || currentTypes.has(rel.to),
  ).map((rel) => ({
    id: rel.id,
    from: rel.from,
    to: rel.to,
    description: rel.description,
  }))

  const audienceRole = input.audienceMode === 'customer' ? 'customer' : input.role
  const caps = listAvailableCapabilities(audienceRole)
    .filter((c) => c.audiences.includes(input.audienceMode) || c.audiences.includes(audienceRole))
    .map((c) => c.capability_key)

  return {
    application: 'B-Covered',
    framework: 'Fintastic AZ Amazenga',
    environment: input.environment,
    role: input.role,
    audienceMode: input.audienceMode,
    workspaceId: input.workspaceId,
    conversationId: input.conversationId,
    deskInstanceId: input.deskInstanceId,
    currentRecords: input.currentRecords,
    recentRecords: input.recentRecords,
    relationships,
    activeComponents:
      input.activeSpec?.objects.map((o) => ({
        instanceId: o.instanceId,
        component: o.component,
        dataRef: o.dataRef,
      })) ?? [],
    selection: { ids: input.selectedIds, scope: 'visible' },
    filters: input.filters,
    activePresentation: input.activeSpec
      ? {
          title: input.activeSpec.title,
          correlationId: input.activeSpec.correlationId,
          layoutHint: input.activeSpec.layoutHint,
        }
      : undefined,
    activeComparisonRef: input.chrome.activeComparisonRef,
    tray: input.tray.map((t) => ({
      itemId: t.id,
      kind: t.objectKind,
      inclusion: t.inclusion,
      label: t.label,
    })),
    pursuits: input.pursuits,
    authorisedCapabilities: caps,
    rhythmMode: input.chrome.rhythmMode,
    layoutLocked: input.chrome.layoutLocked,
    brandDesign: brandContextForAva(),
  }
}

/** Resolve deixis against active comparison / selection / tray. */
export function resolveDeixis(
  text: string,
  ctx: WorkspaceContextPayload,
): { kind: string; detail: string } | null {
  const t = text.toLowerCase()
  if (
    (t.includes('which is better') || t.includes('better option') || t.includes('the second option')) &&
    ctx.activeComparisonRef
  ) {
    return {
      kind: 'active_comparison',
      detail: `Resolved against active comparison ${ctx.activeComparisonRef}`,
    }
  }
  if ((t.includes('this customer') || t.includes('these records') || t.includes('the selected')) && ctx.selection.ids.length) {
    return {
      kind: 'selection',
      detail: `Resolved against ${ctx.selection.ids.length} selected record(s)`,
    }
  }
  if ((t.includes('documents below') || t.includes('all of these') || t.includes('the tray')) && ctx.tray.length) {
    return {
      kind: 'tray',
      detail: `Resolved against ${ctx.tray.length} tray object(s)`,
    }
  }
  if (t.includes('this customer') && ctx.currentRecords.some((r) => r.entityType === 'person' || r.entityType === 'customer')) {
    const c = ctx.currentRecords.find((r) => r.entityType === 'person' || r.entityType === 'customer')
    return { kind: 'current_customer', detail: c?.label ?? c?.id ?? 'current customer' }
  }
  return null
}
