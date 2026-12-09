export type ChannelKind = 'email' | 'whatsapp' | 'voice'

export type ChannelAuthStatus = 'unverified' | 'address_only' | 'verified_session' | 'staff_intervened'

export type ChannelIntent =
  | 'info'
  | 'action'
  | 'data'
  | 'document'
  | 'complaint'
  | 'followup'
  | 'unsupported'

export type ChannelRequestStatus = 'received' | 'classified' | 'proposed' | 'pending' | 'completed' | 'failed' | 'needs_approval'

export type ChannelRequest = {
  id: string
  correlationId: string
  idempotencyKey: string
  channel: ChannelKind
  receivedAt: string
  fromAddress: string
  fromDisplayName?: string
  subject?: string
  bodyText: string
  threadId?: string
  attachments: Array<{ name: string; contentType: string; size: number }>
  authStatus: ChannelAuthStatus
  intent?: ChannelIntent
  flow?: 'DataFlow' | 'ActionFlow' | null
  matchedCapability?: string | null
  status: ChannelRequestStatus
  responseSummary?: string
  exception?: string | null
  claimedBy?: string | null
  audit: Array<{ at: string; event: string; detail?: string }>
  /** Never log raw PII into MCP activity — keep structured refs only */
  piiRefs?: string[]
}

export type AutonomyPolicy = {
  id: string
  orgKey: string
  role: string
  capabilityKey: string
  maxAutonomy: 'refuse' | 'propose' | 'execute_read' | 'execute_with_approval'
  requiresVerifiedIdentity: boolean
}

export type ChannelAdapter = {
  kind: ChannelKind
  normalize(raw: unknown): ChannelRequest
}
