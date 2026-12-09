import type { ChannelIntent, ChannelRequest } from './types'

/** Deterministic keyword classifier for PoC — no LLM inventing actions. */
export function classifyIntent(req: ChannelRequest): ChannelIntent {
  const t = `${req.subject ?? ''} ${req.bodyText}`.toLowerCase()
  if (/complaint|unhappy|escalate|ombud/.test(t)) return 'complaint'
  if (/amend|change address|update beneficiary|cancel policy|endorse/.test(t)) return 'action'
  if (/policy (schedule|wording|document)|send (me )?(my )?policy|certificate/.test(t)) return 'document'
  if (/valuation|sum insured|revalue|under.?insured/.test(t)) return 'action'
  if (/renewal date|when (does|is) my|status of|how much|premium/.test(t)) return 'info'
  if (/claim|follow.?up|any update/.test(t)) return 'followup'
  if (/data|export|schedule of/.test(t)) return 'data'
  return 'unsupported'
}

export function routeFlow(intent: ChannelIntent): 'DataFlow' | 'ActionFlow' | null {
  if (intent === 'info' || intent === 'data' || intent === 'document' || intent === 'followup') return 'DataFlow'
  if (intent === 'action' || intent === 'complaint') return 'ActionFlow'
  return null
}

export function matchCapability(intent: ChannelIntent, text: string): string | null {
  const t = text.toLowerCase()
  if (intent === 'document' || /policy (schedule|document)/.test(t)) return 'surface.policies.manage'
  if (/valuation|revalue|sum insured/.test(t)) return 'surface.valuations.prepare_endorsements'
  if (/renewal/.test(t)) return 'surface.renewals.upcoming'
  if (intent === 'info') return 'surface.attention.why'
  if (intent === 'action' && /amend|endorse/.test(t)) return 'surface.valuations.prepare_endorsements'
  return null
}
