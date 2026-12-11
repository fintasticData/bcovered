import { describe, expect, it } from 'vitest'
import { badgeForTile, SWITCHBOARD_TILES, tileIsActive } from '../registry'
import type { SwitchboardMetrics } from '../types'

describe('migration-app Switchboard registry', () => {
  it('includes Hub destinations for Universal Ops', () => {
    expect(SWITCHBOARD_TILES.some((t) => t.to === '/migration/app/collections')).toBe(true)
    expect(SWITCHBOARD_TILES.some((t) => t.to === '/migration/app/ava')).toBe(true)
    expect(SWITCHBOARD_TILES.some((t) => t.metricKey === 'jobs')).toBe(true)
  })

  it('only badges honest positive metrics', () => {
    const jobs = SWITCHBOARD_TILES.find((t) => t.metricKey === 'jobs')!
    const home = SWITCHBOARD_TILES.find((t) => t.key === 'home')!
    const metrics: SwitchboardMetrics = {
      collections: 2,
      jobs: 3,
      prospects: null,
      quotes: 0,
      vehicles: null,
      approvals: null,
    }
    expect(badgeForTile(jobs, metrics)).toBe(3)
    expect(badgeForTile(home, metrics)).toBeNull()
  })

  it('marks active tile from pathname', () => {
    const hub = SWITCHBOARD_TILES.find((t) => t.key === 'home')!
    expect(tileIsActive(hub, '/migration/app/my-day')).toBe(true)
    expect(tileIsActive(hub, '/migration/app/collections')).toBe(false)
  })
})
