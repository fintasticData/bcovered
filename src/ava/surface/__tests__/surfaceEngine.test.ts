import { describe, expect, it, beforeEach } from 'vitest'
import { validateSurfaceSpec } from '../engine/validateSpec'
import { runSurfaceTurn, buildStartupMyDay } from '../services/surfaceTurn'
import {
  __resetBulkJobsForTests,
  createBulkPreview,
  executeBulkJob,
  requestBulkApproval,
} from '../services/bulkFramework'
import { SURFACE_COMPONENT_REGISTRY } from '../data/componentRegistry'
import { ENTITY_REGISTRY, RELATIONSHIP_REGISTRY } from '../data/entityRegistry'
import { SURFACE_PALETTES } from '../themes/palettes'
import { surfaceStore } from '../engine/surfaceStore'

const prefs = {
  layout: 'conversation' as const,
  theme: 'executive' as const,
  density: 'compact' as const,
  width: 'focused' as const,
}

describe('Ava Surface engine', () => {
  beforeEach(() => {
    __resetBulkJobsForTests()
    surfaceStore.resetDemo()
  })

  it('registers palettes and core components', () => {
    expect(Object.keys(SURFACE_PALETTES).length).toBeGreaterThanOrEqual(6)
    expect(SURFACE_COMPONENT_REGISTRY.some((c) => c.key === 'flexible_grid')).toBe(true)
    expect(SURFACE_COMPONENT_REGISTRY.some((c) => c.key === 'workspace_controls')).toBe(true)
    expect(ENTITY_REGISTRY.length).toBeGreaterThan(5)
    expect(RELATIONSHIP_REGISTRY.length).toBeGreaterThan(3)
  })

  it('rejects executable code and unknown components in SurfaceSpec', () => {
    const bad = validateSurfaceSpec({ version: 1, code: 'alert(1)', objects: [] })
    expect(bad.ok).toBe(false)

    const unknown = validateSurfaceSpec({
      version: 1,
      objects: [{ instanceId: 'x', component: 'evil_widget', dataRef: 'x', payload: {} }],
    })
    expect(unknown.ok).toBe(false)
    if (!unknown.ok) {
      expect(unknown.sanitized?.objects[0]?.component).toBe('error_state')
    }
  })

  it('bootstraps My Day', () => {
    const day = buildStartupMyDay('broker')
    expect(day.spec.objects.some((o) => o.component === 'my_day')).toBe(true)
    expect(day.spec.objects.some((o) => o.component === 'recommendation')).toBe(true)
  })

  it('walks test ladder levels 1–4', () => {
    const l1 = runSurfaceTurn({ text: 'Show my customers', role: 'broker', prefs, selectedIds: [], filters: {}, environment: 'demo' })
    expect(l1.spec.objects.some((o) => o.component === 'flexible_grid')).toBe(true)

    const l2 = runSurfaceTurn({
      text: 'Show customers with multiple policies',
      role: 'broker',
      prefs,
      selectedIds: [],
      filters: {},
      environment: 'demo',
    })
    expect(l2.filters?.minPolicies).toBe('2')

    const l3 = runSurfaceTurn({
      text: 'Add their monthly premiums',
      role: 'broker',
      prefs,
      selectedIds: [],
      filters: {},
      environment: 'demo',
    })
    expect(l3.spec.objects.some((o) => o.component === 'kpi_strip')).toBe(true)

    const l4 = runSurfaceTurn({
      text: 'Show this as a chart instead',
      role: 'broker',
      prefs,
      selectedIds: [],
      filters: {},
      environment: 'demo',
    })
    expect(l4.spec.objects.some((o) => o.component === 'chart_bar')).toBe(true)
  })

  it('refuses demo capability silently falling back in live mode', () => {
    const live = runSurfaceTurn({
      text: 'Show my customers',
      role: 'broker',
      prefs,
      selectedIds: [],
      filters: {},
      environment: 'live',
    })
    expect(live.unavailable).toMatch(/demo-only|Live connectivity/i)
    expect(live.spec.objects[0]?.component).toBe('error_state')
  })

  it('runs governed bulk preview → approve → execute with per-row outcomes', () => {
    const prep = runSurfaceTurn({
      text: 'Prepare endorsements for the selected vehicles',
      role: 'broker',
      prefs,
      selectedIds: [],
      filters: {},
      environment: 'demo',
    })
    expect(prep.bulkJob?.status).toBe('awaiting_approval')
    expect(prep.spec.objects.some((o) => o.component === 'approval_card')).toBe(true)

    const done = runSurfaceTurn({
      text: 'Apply these to the selected customers',
      role: 'broker',
      prefs,
      selectedIds: [],
      filters: {},
      environment: 'demo',
      lastBulkJobId: prep.bulkJob!.id,
    })
    expect(done.bulkJob?.status).toBe('completed')
    expect(done.spec.objects.some((o) => o.component === 'progress_status')).toBe(true)
    expect(done.bulkJob!.records.some((r) => r.status === 'failed')).toBe(true)
  })

  it('blocks duplicate bulk execution via idempotency key', () => {
    const job = createBulkPreview({
      capabilityKey: 'surface.valuations.prepare_endorsements',
      title: 't',
      idempotencyKey: 'same-key',
      records: [{ id: '1', label: 'a' }],
    })
    expect('id' in job).toBe(true)
    if ('id' in job) {
      requestBulkApproval(job.id)
      executeBulkJob(job.id, true)
    }
    const dup = createBulkPreview({
      capabilityKey: 'surface.valuations.prepare_endorsements',
      title: 't',
      idempotencyKey: 'same-key',
      records: [{ id: '1', label: 'a' }],
    })
    expect('error' in dup).toBe(true)
  })

  it('saves and composes adaptive workspaces', () => {
    const save = runSurfaceTurn({
      text: 'Save this as my Monday workspace',
      role: 'broker',
      prefs,
      selectedIds: ['c-priya'],
      filters: {},
      environment: 'demo',
    })
    expect(save.saveWorkspaceTitle).toMatch(/Monday/i)

    const team = runSurfaceTurn({
      text: 'Create a new workspace for my renewal team',
      role: 'broker',
      prefs,
      selectedIds: [],
      filters: {},
      environment: 'demo',
    })
    expect(team.spec.layoutHint).toBe('canvas')
    expect(team.openPursuitTitle).toBeTruthy()
  })

  it('supports presentation back and forward without inventing data', () => {
    surfaceStore.setLayout('executive')
    expect(surfaceStore.canGoBack()).toBe(true)
    const before = surfaceStore.getSnapshot().prefs.layout
    surfaceStore.setLayout('zen')
    expect(surfaceStore.getSnapshot().prefs.layout).toBe('zen')
    surfaceStore.goBack()
    expect(surfaceStore.getSnapshot().prefs.layout).toBe(before)
    expect(surfaceStore.canGoForward()).toBe(true)
    surfaceStore.goForward()
    expect(surfaceStore.getSnapshot().prefs.layout).toBe('zen')
  })
})
