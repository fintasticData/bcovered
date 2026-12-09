import { describe, expect, it } from 'vitest'
import { runDescriptive, runJoinValidate, runVarianceCompare } from './runners'
import type { AzDataset } from '../data/datasetTypes'

const sample: AzDataset = {
  id: 'ds-1',
  workspaceId: 'ws-1',
  name: 'test.csv',
  source: 'synthetic',
  dataCategory: 'sample',
  createdAt: new Date().toISOString(),
  rowCount: 2,
  fields: [],
  profile: {
    rowCount: 2,
    columnCount: 3,
    nullRate: 0,
    duplicateRowEstimate: 0,
    keyCandidates: ['item_ref'],
    dateRange: null,
    qualityScore: 95,
    joinHints: [],
    suggestedQueries: [],
  },
  rows: [
    { item_ref: 'i-a', declared_value: '100', valuation_amount: '120' },
    { item_ref: 'i-b', declared_value: '200', valuation_amount: '180' },
  ],
  linkedEntity: null,
  linkConfirmed: false,
}

describe('analytical runners', () => {
  it('descriptive returns profile maths', () => {
    const r = runDescriptive(sample)
    expect(r.rowCount).toBe(2)
    expect(r.qualityScore).toBe(95)
  })

  it('variance_compare is deterministic', () => {
    const r = runVarianceCompare(sample, 'declared_value', 'valuation_amount', 'item_ref')
    expect(r.totalLeft).toBe(300)
    expect(r.totalRight).toBe(300)
    expect(r.totalDelta).toBe(0)
    expect(r.overCount).toBe(1)
    expect(r.underCount).toBe(1)
  })

  it('join_validate reports match rate', () => {
    const r = runJoinValidate(sample, 'item_ref', ['i-a', 'i-c'])
    expect(r.matched).toBe(1)
    expect(r.unmatched).toBe(1)
    expect(r.matchRate).toBe(50)
  })
})
