import { describe, expect, it } from 'vitest'
import { buildAudienceMyDay, buildBrokerGrowthMyDay, buildCustomerMyDay } from './growthMyDay'

describe('Amazenga Growth My Day', () => {
  it('broker day includes Growth KPIs and inbound customer grid', () => {
    const spec = buildBrokerGrowthMyDay('broker')
    const myDay = spec.objects.find((o) => o.component === 'my_day')
    const kpis = (myDay?.payload as { kpis: Array<{ id: string }> }).kpis.map((k) => k.id)
    expect(kpis).toContain('ge')
    expect(kpis).toContain('gc')
    expect(spec.objects.some((o) => o.instanceId === 'grid-growth-inbound')).toBe(true)
    expect(spec.objects.some((o) => o.instanceId === 'growth-kpi')).toBe(true)
  })

  it('customer day hides Growth acquisition objects', () => {
    const spec = buildCustomerMyDay('customer')
    expect(spec.objects.some((o) => o.instanceId === 'growth-kpi')).toBe(false)
    expect(spec.objects.some((o) => o.instanceId === 'grid-growth-inbound')).toBe(false)
  })

  it('audience helper switches correctly', () => {
    expect(buildAudienceMyDay('broker', 'broker').objects.some((o) => o.instanceId === 'growth-kpi')).toBe(true)
    expect(buildAudienceMyDay('customer', 'customer').objects.some((o) => o.instanceId === 'growth-kpi')).toBe(false)
  })
})
