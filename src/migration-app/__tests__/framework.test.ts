import { describe, expect, it } from 'vitest'
import { ACTION_MATRIX, actionsForScope } from '../config/actionMatrix'
import { ENTITY_CONFIGS, getEntityConfig } from '../config/entityConfig'
import { JOURNEY_REGISTRY } from '../config/journeys'
import { EVENT_PROCESS_MAP } from '../config/eventProcessMap'
import { authorizeCapabilityLocal, capabilityForHandler } from '@/copilot/capabilities'

describe('Universal Operations framework config', () => {
  it('exposes a full item/bulk action matrix', () => {
    expect(ACTION_MATRIX.length).toBeGreaterThanOrEqual(12)
    expect(actionsForScope('item').every((a) => a.item)).toBe(true)
    expect(actionsForScope('bulk').every((a) => a.bulk)).toBe(true)
  })

  it('configures core entities without forking pages', () => {
    for (const key of ['person', 'insured_item', 'policy', 'lead_prospect', 'lead', 'concierge_request']) {
      const cfg = getEntityConfig(key)
      expect(cfg.entityType).toBe(key)
      expect(cfg.listColumns.length).toBeGreaterThan(0)
      expect(ENTITY_CONFIGS[key]).toBeTruthy()
    }
  })

  it('registers validation journeys with honest coverage', () => {
    expect(JOURNEY_REGISTRY.length).toBeGreaterThanOrEqual(6)
    const lead = JOURNEY_REGISTRY.find((j) => j.key === 'lead_discovery')
    expect(lead?.coverage).toBe('implemented')
    expect(lead?.steps.some((s) => s.capabilityKeys.includes('ava.leads.discover_businesses'))).toBe(true)
    const cmb = JOURNEY_REGISTRY.find((j) => j.key === 'call_me_back')
    expect(cmb?.coverage).toBe('implemented')
  })

  it('exposes runnable demo process routes', async () => {
    const { DEMO_PROCESSES } = await import('../demos/registry')
    expect(DEMO_PROCESSES.some((p) => p.key === 'call_me_back')).toBe(true)
    expect(DEMO_PROCESSES.find((p) => p.key === 'call_me_back')?.to).toContain('call-me-back')
  })

  it('keeps Call me back as demo-only in Migration inventory', async () => {
    const { MIGRATION_INVENTORY } = await import('@/pages/migration/ava/services/availability')
    const row = MIGRATION_INVENTORY.find((r) => r.capability_key === 'demo.call_me_back.request')
    expect(row?.mcp_status).toBe('demo-only')
    expect(row?.provider_availability).toBe('demo')
    expect(row?.implementation_coverage).toBe('browser_demo')
  })

  it('packages one or more insurers in a Call me back request', async () => {
    const { buildInsurerPayload, loadDraft, saveDraft, clearDraft } = await import('../demos/callMeBack/data')
    const draft = { ...loadDraft(), insurerIds: ['santam', 'outsurance'] }
    const payload = buildInsurerPayload(draft)
    expect(payload.insurers).toEqual(['Santam', 'OUTsurance'])
    expect(payload.insurer).toBe('Santam and OUTsurance')
    expect(buildInsurerPayload({ ...draft, insurerIds: ['miway'] }).insurer).toBe('MiWay')
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        'mig-app-demo-call-me-back',
        JSON.stringify({ ...draft, insurerIds: undefined, insurerId: 'budget' }),
      )
      expect(loadDraft().insurerIds).toEqual(['budget'])
      saveDraft(draft)
      expect(loadDraft().insurerIds).toEqual(['santam', 'outsurance'])
      clearDraft()
    }
  })

  it('tags demo records as sample only', async () => {
    const { demoRecordStore } = await import('../services/demoRecordStore')
    const row = demoRecordStore.upsert({
      id: 'TEST-DEMO-1',
      kind: 'quote_request',
      title: 'Test',
      summary: 'unit',
      created_at: new Date().toISOString(),
      role_at_save: 'customer',
      payload: {},
      reusable: true,
    })
    expect(row.data_category).toBe('sample')
    expect(row.demo_label).toBe('DEMO')
    demoRecordStore.remove('TEST-DEMO-1')
  })

  it('exposes demo role presets for easy switch', async () => {
    const { DEMO_ROLE_PRESETS } = await import('../config/demoRoles')
    expect(DEMO_ROLE_PRESETS.map((p) => p.key)).toEqual(['customer', 'broker', 'concierge', 'manager'])
  })

  it('parses add-vehicle utterances into a thin form draft', async () => {
    const { runAppTurn } = await import('../services/appTurn')
    const { parseVehicleFields } = await import('../services/crudIntents')
    const parsed = parseVehicleFields('i want to add a new vehcile , ercede benz, c180')
    expect(parsed.makeModel?.toLowerCase()).toContain('mercedes')
    expect(parsed.makeModel?.toLowerCase()).toContain('c180')
    const turn = await runAppTurn({
      text: 'i want to add a new vehicle, ercede benz, c180',
      category: 'sample',
    })
    expect(turn.status).toBe('needs_input')
    expect(turn.form?.entityType).toBe('vehicle')
    expect(turn.form?.draft.makeModel.toLowerCase()).toContain('mercedes')
  })

  it('counts DEMO quotes by status', async () => {
    const { demoRecordStore, quoteCountsByStatus, saveCallMeBackDemoRecord } = await import(
      '../services/demoRecordStore'
    )
    saveCallMeBackDemoRecord({
      requestId: 'TEST-Q-1',
      title: 'Test quote',
      summary: 'unit',
      roleAtSave: 'customer',
      payload: {},
      status: 'requested',
    })
    const counts = quoteCountsByStatus()
    expect(counts.total).toBeGreaterThanOrEqual(1)
    expect(counts.requested).toBeGreaterThanOrEqual(1)
    demoRecordStore.remove('TEST-Q-1')
  })

  it('maps continuous events to processes', () => {
    expect(EVENT_PROCESS_MAP.length).toBeGreaterThan(5)
  })
})

describe('MCP process metadata on Ava Leads', () => {
  it('seeds discover_businesses as bulk parallel', () => {
    const cap = capabilityForHandler('ava.leads.discover_businesses')
    expect(cap?.bulk_support).toBe(true)
    expect(cap?.processing_mode).toBe('parallel')
    expect(cap?.initiation_channels).toContain('ava')
  })

  it('gates unregistered handlers', () => {
    const gate = authorizeCapabilityLocal('migration.app.invented.handler', 'sample', 'ava', false)
    expect(gate.ok).toBe(false)
    expect(gate.code).toBe('not_registered')
  })

  it('allows registered Ava Leads list_prospects', () => {
    const gate = authorizeCapabilityLocal('ava.leads.list_prospects', 'sample', 'ava', false)
    expect(gate.ok).toBe(true)
  })
})
