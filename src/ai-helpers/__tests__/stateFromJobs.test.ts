import { describe, expect, it } from 'vitest'
import { buildTeamActivity, resolveHelperForJobType } from '../index'

describe('AI helpers activity mapping', () => {
  it('maps lead jobs to JBhai and bulk to Dino', () => {
    expect(resolveHelperForJobType('ava.leads.discover_businesses')).toBe('jbhai')
    expect(resolveHelperForJobType('collection.qualify_bulk')).toBe('dino')
    expect(resolveHelperForJobType('research.market_scan')).toBe('russ')
  })

  it('does not invent work when idle', () => {
    const rows = buildTeamActivity({ jobs: [], approvals: [] })
    expect(rows.every((r) => r.state === 'idle' || r.characterKey === 'ava')).toBe(true)
    expect(rows.find((r) => r.characterKey === 'jbhai')?.state).toBe('idle')
  })

  it('shows JBhai working on lead discovery with progress', () => {
    const rows = buildTeamActivity({
      jobs: [
        {
          id: 'j1',
          title: 'Fleet prospects Cape Town',
          jobType: 'ava.leads.discover_businesses',
          status: 'running',
          complete: 7,
          total: 10,
        },
      ],
    })
    const jb = rows.find((r) => r.characterKey === 'jbhai')
    expect(jb?.state).toBe('researching')
    expect(jb?.progressLabel).toBe('7/10')
  })

  it('surfaces approvals without fake busy states on specialists', () => {
    const rows = buildTeamActivity({
      jobs: [],
      approvals: [{ id: 'a1', title: 'Approve lead import', status: 'pending' }],
    })
    const ava = rows.find((r) => r.characterKey === 'ava')
    const dino = rows.find((r) => r.characterKey === 'dino')
    expect(ava?.state === 'waiting_approval' || dino?.state === 'waiting_approval').toBe(true)
    expect(rows.find((r) => r.characterKey === 'tino')?.state).toBe('idle')
  })
})
