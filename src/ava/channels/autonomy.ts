import type { AutonomyPolicy, ChannelAuthStatus, ChannelRequest } from './types'

export const DEFAULT_AUTONOMY: AutonomyPolicy[] = [
  {
    id: 'pol-read',
    orgKey: 'bcovered',
    role: 'customer',
    capabilityKey: 'surface.renewals.upcoming',
    maxAutonomy: 'execute_read',
    requiresVerifiedIdentity: false,
  },
  {
    id: 'pol-doc',
    orgKey: 'bcovered',
    role: 'customer',
    capabilityKey: 'surface.policies.manage',
    maxAutonomy: 'propose',
    requiresVerifiedIdentity: true,
  },
  {
    id: 'pol-amend',
    orgKey: 'bcovered',
    role: 'customer',
    capabilityKey: 'surface.valuations.prepare_endorsements',
    maxAutonomy: 'execute_with_approval',
    requiresVerifiedIdentity: true,
  },
  {
    id: 'pol-broker',
    orgKey: 'bcovered',
    role: 'broker',
    capabilityKey: '*',
    maxAutonomy: 'execute_with_approval',
    requiresVerifiedIdentity: false,
  },
]

export function resolveAutonomy(
  capabilityKey: string | null | undefined,
  role: string,
  authStatus: ChannelAuthStatus,
): { allowed: boolean; mode: AutonomyPolicy['maxAutonomy']; reason: string } {
  if (!capabilityKey) {
    return { allowed: false, mode: 'refuse', reason: 'No matched capability' }
  }
  const pol =
    DEFAULT_AUTONOMY.find((p) => p.role === role && p.capabilityKey === capabilityKey) ||
    DEFAULT_AUTONOMY.find((p) => p.role === role && p.capabilityKey === '*') ||
    DEFAULT_AUTONOMY.find((p) => p.capabilityKey === capabilityKey)

  if (!pol) return { allowed: false, mode: 'refuse', reason: 'No autonomy policy' }

  if (pol.requiresVerifiedIdentity && authStatus !== 'verified_session' && authStatus !== 'staff_intervened') {
    return {
      allowed: false,
      mode: 'propose',
      reason: 'Email address alone is never enough for sensitive amendments — verified identity or staff required',
    }
  }

  if (pol.maxAutonomy === 'refuse') return { allowed: false, mode: 'refuse', reason: 'Policy refuses' }
  return { allowed: true, mode: pol.maxAutonomy, reason: 'Policy allows' }
}

export function applyAutonomyToRequest(req: ChannelRequest, role = 'customer'): ChannelRequest {
  const auto = resolveAutonomy(req.matchedCapability, role, req.authStatus)
  const audit = [
    ...req.audit,
    { at: new Date().toISOString(), event: 'autonomy', detail: `${auto.mode}: ${auto.reason}` },
  ]
  if (!auto.allowed && auto.mode === 'refuse') {
    return { ...req, status: 'failed', exception: auto.reason, audit }
  }
  if (auto.mode === 'execute_with_approval' || auto.mode === 'propose' || !auto.allowed) {
    return { ...req, status: 'needs_approval', audit, responseSummary: 'Proposed — awaiting Approve (L4)' }
  }
  if (auto.mode === 'execute_read') {
    return { ...req, status: 'completed', audit, responseSummary: 'Read path completed after verified execution' }
  }
  return { ...req, status: 'pending', audit }
}
