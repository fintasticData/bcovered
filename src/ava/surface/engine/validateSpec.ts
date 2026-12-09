import { isRegisteredComponent } from '../data/componentRegistry'
import type { SurfaceObjectSpec, SurfaceSpec } from '../types/surfaceSpec'

export type SpecValidation =
  | { ok: true; spec: SurfaceSpec }
  | { ok: false; errors: string[]; sanitized?: SurfaceSpec }

function sanitizeObject(raw: unknown, index: number): { obj?: SurfaceObjectSpec; errors: string[] } {
  const errors: string[] = []
  if (!raw || typeof raw !== 'object') {
    return { errors: [`objects[${index}] must be an object`] }
  }
  const o = raw as Record<string, unknown>
  const component = String(o.component ?? '')
  if (!isRegisteredComponent(component)) {
    errors.push(`Unknown or disabled component "${component}" at objects[${index}]`)
    return {
      obj: {
        instanceId: String(o.instanceId ?? `err-${index}`),
        component: 'error_state',
        dataRef: 'invalid',
        state: 'error',
        payload: { message: `Component "${component}" is not in the Surface registry.` },
        unavailableReason: `Unregistered component: ${component}`,
      },
      errors,
    }
  }
  return {
    obj: {
      instanceId: String(o.instanceId ?? `obj-${index}`),
      component,
      title: o.title != null ? String(o.title) : undefined,
      dataRef: String(o.dataRef ?? `ref-${index}`),
      state: (o.state as SurfaceObjectSpec['state']) ?? 'ready',
      provenance: o.provenance as SurfaceObjectSpec['provenance'],
      layoutHint: o.layoutHint as SurfaceObjectSpec['layoutHint'],
      columns: Array.isArray(o.columns) ? o.columns.map(String) : undefined,
      rowKey: o.rowKey != null ? String(o.rowKey) : undefined,
      expandable: Boolean(o.expandable),
      selectable: Boolean(o.selectable),
      actions: Array.isArray(o.actions) ? (o.actions as SurfaceObjectSpec['actions']) : undefined,
      payload: o.payload ?? {},
      unavailableReason: o.unavailableReason != null ? String(o.unavailableReason) : undefined,
    },
    errors,
  }
}

/** Validate Ava display specs — rejects executable code, unknown components. */
export function validateSurfaceSpec(input: unknown): SpecValidation {
  const errors: string[] = []
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['SurfaceSpec must be an object'] }
  }
  const raw = input as Record<string, unknown>
  if (raw.version !== 1 && raw.version !== '1') {
    errors.push('SurfaceSpec.version must be 1')
  }
  if ('code' in raw || 'jsx' in raw || 'script' in raw || 'executable' in raw) {
    return { ok: false, errors: ['Executable frontend code is not permitted in SurfaceSpec'] }
  }
  if (!Array.isArray(raw.objects)) {
    return { ok: false, errors: ['SurfaceSpec.objects must be an array'] }
  }

  const objects: SurfaceObjectSpec[] = []
  raw.objects.forEach((item, i) => {
    const { obj, errors: e } = sanitizeObject(item, i)
    errors.push(...e)
    if (obj) objects.push(obj)
  })

  const spec: SurfaceSpec = {
    version: 1,
    workspaceId: raw.workspaceId != null ? String(raw.workspaceId) : undefined,
    title: raw.title != null ? String(raw.title) : undefined,
    summary: raw.summary != null ? String(raw.summary) : undefined,
    layoutHint: raw.layoutHint as SurfaceSpec['layoutHint'],
    objects,
    suggestedQuestions: Array.isArray(raw.suggestedQuestions)
      ? raw.suggestedQuestions.map(String)
      : undefined,
    permittedActions: Array.isArray(raw.permittedActions)
      ? (raw.permittedActions as SurfaceSpec['permittedActions'])
      : undefined,
    correlationId: raw.correlationId != null ? String(raw.correlationId) : undefined,
  }

  if (errors.length) return { ok: false, errors, sanitized: spec }
  return { ok: true, spec }
}
