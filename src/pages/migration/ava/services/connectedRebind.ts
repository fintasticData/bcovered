import type { WorkspaceTemplate } from '../types'
import { applyWorkspaceTemplate, getTemplate } from './viewTemplates'
import { getRenewalClient } from './multiClientRenewals'
import { resolveCapabilities } from './availability'

export type PathLabel = 'simulated' | 'test' | 'live'

export interface RebindReport {
  ok: boolean
  templateId: string
  clientId: string
  path: PathLabel
  accessOk: boolean
  unavailableActions: string[]
  bindings: ReturnType<typeof applyWorkspaceTemplate> | null
  error?: string
}

/** Recheck scopes and provider availability before restoring a published template against connected data. */
export function rebindPublishedTemplate(args: {
  templateId: string
  clientId: string
  role: string
  category: 'sample' | 'live'
  tenantId: string
}): RebindReport {
  const template = getTemplate(args.templateId)
  if (!template) {
    return {
      ok: false,
      templateId: args.templateId,
      clientId: args.clientId,
      path: args.category === 'live' ? 'live' : 'simulated',
      accessOk: false,
      unavailableActions: [],
      bindings: null,
      error: 'Template not found or not in scope',
    }
  }
  if (template.tenantId !== args.tenantId && template.ownerScope === 'brokerage') {
    return {
      ok: false,
      templateId: template.id,
      clientId: args.clientId,
      path: 'live',
      accessOk: false,
      unavailableActions: template.definition.allowedActions,
      bindings: null,
      error: 'Brokerage template is not visible to this organisation',
    }
  }
  const client = getRenewalClient(args.clientId)
  if (!client) {
    return {
      ok: false,
      templateId: template.id,
      clientId: args.clientId,
      path: args.category === 'live' ? 'test' : 'simulated',
      accessOk: false,
      unavailableActions: [],
      bindings: null,
      error: 'Client not authorised or missing',
    }
  }
  const caps = resolveCapabilities({ role: args.role, category: args.category })
  const unavailableActions = template.definition.allowedActions.filter((action) => {
    const cap = caps.find((c) => c.handler_name === action || c.capability_key === action)
    return !cap || !cap.entitled || !cap.enabled
  })
  const path: PathLabel =
    args.category === 'live' && unavailableActions.length === 0
      ? 'live'
      : args.category === 'live'
        ? 'test'
        : 'simulated'
  return {
    ok: true,
    templateId: template.id,
    clientId: client.id,
    path,
    accessOk: true,
    unavailableActions,
    bindings: applyWorkspaceTemplate(template, client.id),
  }
}

export function summariseExercisedPaths(reports: RebindReport[]) {
  const counts = { simulated: 0, test: 0, live: 0 }
  for (const r of reports) {
    if (r.ok) counts[r.path] += 1
  }
  return counts
}

export function assertNoCaseLeakage(template: WorkspaceTemplate): string[] {
  const blob = JSON.stringify(template.definition)
  const needles = ['renewal-polo-naidoo', 'client-priya', 'option-a', 'POL-MOT', 'CL-S1001', 'Keep my basic']
  return needles.filter((n) => blob.includes(n))
}
