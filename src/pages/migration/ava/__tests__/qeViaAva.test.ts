import { describe, expect, it } from 'vitest'
import { isQeIntent, qeViaAva } from '../services/qeViaAva'

describe('qeViaAva', () => {
  it('recognises quote, status, and QE246927 intents', () => {
    expect(isQeIntent('Run sample motor quotes')).toBe(true)
    expect(isQeIntent('Is QE connected?')).toBe(true)
    expect(isQeIntent('Preview QE246927')).toBe(true)
    expect(isQeIntent('What is basic excess?')).toBe(false)
  })

  it('returns the decision-first QE246927 pack with inline comparison payload', async () => {
    const turn = await qeViaAva({
      text: 'Preview QE246927',
      category: 'sample',
      context: { working_on: null },
      threadId: 'test-thread',
      actorName: 'Test',
      tenantScope: 'demo',
    })

    expect(turn).not.toBeNull()
    expect(turn?.quoteInline?.mode).toBe('qe_reference')
    expect(turn?.quoteInline?.result.requestID).toBe(246927)
    expect(turn?.quoteInline?.request).toBeTruthy()
    expect(turn?.objects[0]?.component).toBe('quote_alternatives')
    const payload = turn?.objects[0]?.payload as { result?: { requestID: number }; request?: unknown }
    expect(payload.result?.requestID).toBe(246927)
    expect(payload.request).toBeTruthy()
  })
})
