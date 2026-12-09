import type { ChannelAdapter, ChannelRequest } from './types'

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

export type RawEmail = {
  messageId?: string
  from: string
  fromName?: string
  subject?: string
  body: string
  threadId?: string
  attachments?: Array<{ name: string; contentType: string; size: number }>
  receivedAt?: string
}

export const emailAdapter: ChannelAdapter = {
  kind: 'email',
  normalize(raw: unknown): ChannelRequest {
    const e = raw as RawEmail
    const idempotencyKey = e.messageId ?? `email:${e.from}:${e.subject ?? ''}:${(e.body || '').slice(0, 40)}`
    const corr = uid('ch')
    return {
      id: uid('creq'),
      correlationId: corr,
      idempotencyKey,
      channel: 'email',
      receivedAt: e.receivedAt ?? new Date().toISOString(),
      fromAddress: e.from,
      fromDisplayName: e.fromName,
      subject: e.subject,
      bodyText: e.body,
      threadId: e.threadId,
      attachments: e.attachments ?? [],
      authStatus: 'address_only',
      status: 'received',
      audit: [{ at: new Date().toISOString(), event: 'normalized', detail: 'email adapter' }],
      piiRefs: [`email:${e.from}`],
    }
  },
}
