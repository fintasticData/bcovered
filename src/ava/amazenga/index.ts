/** Fintastic AZ — Amazenga public boundary (framework extract seed). */
export { default as AmazengaLayout } from './AmazengaLayout'
export { amazengaStore } from './engine/amazengaStore'
export { buildWorkspaceContext, resolveDeixis } from './engine/buildContext'
export { runAmazengaTurn } from './services/amazengaTurn'
export { AMAZENGA_DESK_TEMPLATES } from './data/deskTemplates'
export type {
  AudienceMode,
  WorkspaceContextPayload,
  TrayItem,
  EntityRef,
  DeskTemplate,
  AmazengaNav,
  RhythmMode,
} from './types'

/** Re-export Surface engine pieces Amazenga depends on — shared Fintastic AZ package seam. */
export {
  surfaceStore,
  validateSurfaceSpec,
  SURFACE_COMPONENT_REGISTRY,
  SURFACE_CAPABILITY_REGISTRY,
  ENTITY_REGISTRY,
  RELATIONSHIP_REGISTRY,
} from '../surface'
