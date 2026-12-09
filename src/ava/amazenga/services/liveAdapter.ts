/**
 * Controlled live source adapter — Phase 7.
 * Never silently falls back to browser_demo when environment is live.
 */
import { findCapability } from '../../surface/data/capabilityRegistry'

export type LiveAdapterResult =
  | { ok: true; source: 'live'; note: string }
  | { ok: false; reason: string; nextStep: string }

export function authorizeLiveCapability(capabilityKey: string, environment: 'demo' | 'live'): LiveAdapterResult {
  const cap = findCapability(capabilityKey)
  if (!cap) {
    return { ok: false, reason: 'not_registered', nextStep: 'Register capability before invocation (fd-mcp rule: never invent handlers).' }
  }
  if (environment === 'live' && cap.execution === 'browser_demo') {
    return {
      ok: false,
      reason: 'demo_only_refused',
      nextStep: 'Promote to observed Edge MCP job / RPC before marking provider connected.',
    }
  }
  if (!cap.available) {
    return { ok: false, reason: 'unavailable', nextStep: cap.gap ?? 'See Inspect gaps' }
  }
  if (cap.execution === 'mcp_job' || cap.execution === 'rpc') {
    return { ok: true, source: 'live', note: `Would invoke ${capabilityKey} via Edge when wired.` }
  }
  return { ok: true, source: 'live', note: 'Demo path only when environment=demo' }
}

/** Promotion checklist keys for Quotes / Policy flagships. */
export const LIVE_PROMOTION_QUEUE = [
  'surface.quotes.list',
  'surface.quotes.compare',
  'surface.quotes.alternatives',
  'surface.policies.manage',
  'surface.policies.for_customer',
  'qe.compare_quotes',
  'policies.get.personal',
] as const
