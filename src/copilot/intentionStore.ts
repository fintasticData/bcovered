/** Session store for Ava intention Findings / Approvals / Results tabs. */

export type IntentionRunStatus =
  | 'idle'
  | 'running'
  | 'awaiting_approval'
  | 'approved'
  | 'rejected'
  | 'executing'
  | 'completed'
  | 'failed'

export type FindingSection = {
  id: string
  title: string
  summary: string
  items: Array<{ label: string; value: string; note?: string }>
}

export type ProposedAction = {
  id: string
  kind: 'task.create'
  title: string
  detail?: string | null
  due_date?: string | null
  person_id?: string | null
  customer_id?: string | null
  capability_key: string
  approval_level: number
}

export type ExecutionResultItem = {
  id: string
  ok: boolean
  title: string
  summary: string
  reference?: string | null
  open_path?: string | null
}

export type IntentionSession = {
  intention_key: string | null
  title: string | null
  status: IntentionRunStatus
  working_on: string
  findings: FindingSection[]
  recommendations: string[]
  proposed: ProposedAction[]
  results: ExecutionResultItem[]
  error: string | null
  updated_at: number
}

type Listener = () => void

const empty: IntentionSession = {
  intention_key: null,
  title: null,
  status: 'idle',
  working_on: 'Nothing selected',
  findings: [],
  recommendations: [],
  proposed: [],
  results: [],
  error: null,
  updated_at: 0,
}

let session: IntentionSession = { ...empty }
const listeners = new Set<Listener>()

function emit() {
  for (const l of listeners) l()
}

export function getIntentionSession() {
  return session
}

export function subscribeIntention(listener: Listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetIntentionSession() {
  session = { ...empty, updated_at: Date.now() }
  emit()
}

export function patchIntentionSession(patch: Partial<IntentionSession>) {
  session = { ...session, ...patch, updated_at: Date.now() }
  emit()
}
