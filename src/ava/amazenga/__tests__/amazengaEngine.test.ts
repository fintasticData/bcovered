import { describe, expect, it } from 'vitest'
import { buildWorkspaceContext, resolveDeixis } from '../engine/buildContext'
import { runAmazengaTurn } from '../services/amazengaTurn'
import { authorizeLiveCapability } from '../services/liveAdapter'
import { AMAZENGA_DESK_TEMPLATES } from '../data/deskTemplates'
import { validateSurfaceSpec } from '../../surface/engine/validateSpec'
import { findCapability } from '../../surface/data/capabilityRegistry'

describe('Amazenga engine', () => {
  it('ships Quotes and Policy Management desk templates', () => {
    expect(AMAZENGA_DESK_TEMPLATES.some((d) => d.id === 'desk-quotes')).toBe(true)
    expect(AMAZENGA_DESK_TEMPLATES.some((d) => d.id === 'desk-policies')).toBe(true)
  })

  it('registers quote capabilities as demo-only', () => {
    const q = findCapability('surface.quotes.list')
    expect(q?.execution).toBe('browser_demo')
    expect(q?.audiences).toContain('broker')
  })

  it('builds task-scoped context and resolves deixis for active comparison', () => {
    const ctx = buildWorkspaceContext({
      role: 'broker',
      environment: 'demo',
      audienceMode: 'broker',
      chrome: {
        railWidthPx: 320,
        railSide: 'left',
        trayCollapsed: true,
        audienceMode: 'broker',
        rhythmMode: 'manual',
        layoutLocked: false,
        autoAdapt: false,
        activeComparisonRef: 'cmp-priya-current-renewal',
        proposedLayout: null,
      },
      workspaceId: 'ws-1',
      conversationId: 'conv-1',
      currentRecords: [{ entityType: 'person', id: 'c-priya', label: 'Priya Naidoo' }],
      recentRecords: [],
      selectedIds: ['c-priya'],
      filters: {},
      activeSpec: null,
      tray: [],
      pursuits: [],
    })
    expect(ctx.currentRecords).toHaveLength(1)
    expect(ctx.authorisedCapabilities.length).toBeGreaterThan(0)
    const d = resolveDeixis('Which is better?', ctx)
    expect(d?.kind).toBe('active_comparison')
  })

  it('refuses live demo-only capabilities', () => {
    const r = authorizeLiveCapability('surface.quotes.list', 'live')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('demo_only_refused')
  })

  it('compares current vs renewal and answers which is better without re-asking', async () => {
    const baseCtx = buildWorkspaceContext({
      role: 'broker',
      environment: 'demo',
      audienceMode: 'broker',
      chrome: {
        railWidthPx: 320,
        railSide: 'left',
        trayCollapsed: true,
        audienceMode: 'broker',
        rhythmMode: 'manual',
        layoutLocked: false,
        autoAdapt: false,
        activeComparisonRef: null,
        proposedLayout: null,
      },
      workspaceId: 'ws-1',
      conversationId: 'conv-1',
      currentRecords: [],
      recentRecords: [],
      selectedIds: [],
      filters: {},
      activeSpec: null,
      tray: [],
      pursuits: [],
    })

    const cmp = await runAmazengaTurn({
      text: 'Compare the current policy with the renewal',
      context: baseCtx,
      deixis: null,
    })
    expect(cmp.activeComparisonRef).toBe('cmp-priya-current-renewal')

    const ctx2 = {
      ...baseCtx,
      activeComparisonRef: cmp.activeComparisonRef,
    }
    // patch chrome ref into context shape
    const better = await runAmazengaTurn({
      text: 'Which is better?',
      context: {
        ...ctx2,
        activeComparisonRef: 'cmp-priya-current-renewal',
      },
      deixis: resolveDeixis('Which is better?', {
        ...ctx2,
        activeComparisonRef: 'cmp-priya-current-renewal',
      }),
    })
    await better.apply()
    expect(better.activeComparisonRef).toBe('cmp-priya-current-renewal')
  })

  it('validates workspace_controls component', () => {
    const v = validateSurfaceSpec({
      version: 1,
      objects: [{ instanceId: 'w', component: 'workspace_controls', dataRef: 'x', payload: {} }],
    })
    expect(v.ok).toBe(true)
  })

  it('registers B-Covered Sakura palette tokens', async () => {
    const { SURFACE_PALETTES } = await import('../../surface/themes/palettes')
    expect(SURFACE_PALETTES.bcovered.label).toBe('B Covered')
    expect(SURFACE_PALETTES.bcovered.tokens.navBg).toBe('#243665')
    expect(SURFACE_PALETTES.bcovered.tokens.accent).toBe('#243665')
    expect(SURFACE_PALETTES.bcovered.tokens.accentText).toBe('#FFFFFF')
    expect(SURFACE_PALETTES.bcovered.tokens.success).toBe('#15803D')
  })
})
