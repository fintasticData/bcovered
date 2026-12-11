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
