import { describe, expect, it } from 'vitest'
import { liveRowToWorkItem, mergeWorkboardItems, type LiveWorkboardRow } from './workboardApi'
import type { WorkItem } from './workTypes'

describe('workboard quote intake', () => {
  it('maps quote_request rows to quote work items', () => {
    const row: LiveWorkboardRow = {
      source: 'quote_request',
      id: 'qr-1',
      title: 'Motor cover',
      customer_label: 'Thandi',
      customer_category: 'individual',
      status: 'submitted',
      person_id: 'person-1',
      quote_request_id: 'qr-1',
      item_ids: ['item-1'],
      next_action: 'Start quote',
    }
    const item = liveRowToWorkItem(row, null)
    expect(item.type).toBe('quote')
    expect(item.sourceRef.quoteRequestId).toBe('qr-1')
    expect(item.sourceRef.personId).toBe('person-1')
    expect(item.sourceRef.itemIds).toEqual(['item-1'])
  })

  it('does not force-append renewal demos when includeRenewalDemo is false', () => {
    const live: WorkItem[] = []
    const demo: WorkItem[] = [
      {
        id: 'sample-renewal-r1',
        type: 'renewal',
        title: 'Renewal',
        customerLabel: 'Demo',
        customerCategory: 'business',
        ownerId: 'o1',
        ownerLabel: 'Broker',
        amountMeaning: 'premium',
        stages: [],
        currentStop: 0,
        sample: true,
        sourceRef: { renewalId: 'r1' },
        bookScope: 'mine',
      },
    ]
    expect(mergeWorkboardItems(live, demo, { includeRenewalDemo: false })).toHaveLength(0)
    expect(mergeWorkboardItems(live, demo, { includeRenewalDemo: true })).toHaveLength(1)
  })
})
