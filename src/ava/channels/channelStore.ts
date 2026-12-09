import type { ChannelRequest } from './types'
import { emailAdapter } from './emailAdapter'
import { classifyIntent, matchCapability, routeFlow } from './intentClassifier'
import { applyAutonomyToRequest } from './autonomy'
import { SYNTHETIC_MAILBOX } from './syntheticMailbox'

const KEY = 'bcovered_az_channel_requests_v1'
type Listener = () => void
const listeners = new Set<Listener>()

function load(): ChannelRequest[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as ChannelRequest[]
  } catch {
    /* empty */
  }
  return []
}

let requests = load()
/** Cached snapshot for useSyncExternalStore — must be referentially stable between emits. */
let snapshot: ChannelRequest[] = requests

function persist() {
  snapshot = requests
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(KEY, JSON.stringify(requests.slice(0, 100)))
  } catch {
    /* quota */
  }
  listeners.forEach((l) => l())
}

function ingestOne(raw: unknown): ChannelRequest {
  let req = emailAdapter.normalize(raw)
  const existing = requests.find((r) => r.idempotencyKey === req.idempotencyKey)
  if (existing) return existing

  const intent = classifyIntent(req)
  const flow = routeFlow(intent)
  const matchedCapability = matchCapability(intent, `${req.subject ?? ''} ${req.bodyText}`)
  req = {
    ...req,
    intent,
    flow,
    matchedCapability,
    status: 'classified',
    audit: [...req.audit, { at: new Date().toISOString(), event: 'classified', detail: `${intent} → ${flow}` }],
  }
  req = applyAutonomyToRequest(req, 'customer')
  requests = [req, ...requests]
  persist()
  return req
}

export const channelStore = {
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  /** Stable reference for React external store — do not spread/copy here. */
  getSnapshot(): ChannelRequest[] {
    return snapshot
  },
  list(): ChannelRequest[] {
    return snapshot
  },
  get(id: string) {
    return requests.find((r) => r.id === id)
  },
  ingestEmail(raw: unknown) {
    return ingestOne(raw)
  },
  runSyntheticMailbox() {
    return SYNTHETIC_MAILBOX.map((m) => ingestOne(m))
  },
  claim(id: string, staff: string) {
    requests = requests.map((r) =>
      r.id === id
        ? {
            ...r,
            claimedBy: staff,
            authStatus: 'staff_intervened' as const,
            audit: [...r.audit, { at: new Date().toISOString(), event: 'claimed', detail: staff }],
          }
        : r,
    )
    persist()
  },
  approve(id: string) {
    requests = requests.map((r) =>
      r.id === id
        ? {
            ...r,
            status: 'completed' as const,
            responseSummary: 'Completed after L4 Approve — response sent only after confirmed execution',
            audit: [...r.audit, { at: new Date().toISOString(), event: 'approved_executed' }],
          }
        : r,
    )
    persist()
  },
  markFailed(id: string, reason: string) {
    requests = requests.map((r) =>
      r.id === id
        ? {
            ...r,
            status: 'failed' as const,
            exception: reason,
            audit: [...r.audit, { at: new Date().toISOString(), event: 'failed', detail: reason }],
          }
        : r,
    )
    persist()
  },
}
