import type { DataCategory } from '@/lib/supabase/category'
import type { McpRunRecord } from '../types'

const KEY = 'bcovered_migration_mcp_runs_v1'
const memory = new Map<string, string>()

function storeGet(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(key)
  } catch {
    /* memory */
  }
  return memory.get(key) ?? null
}

function storeSet(key: string, value: string) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value)
      return
    }
  } catch {
    /* memory */
  }
  memory.set(key, value)
}

function load(): McpRunRecord[] {
  try {
    const raw = storeGet(KEY)
    if (raw) return JSON.parse(raw) as McpRunRecord[]
  } catch {
    /* empty */
  }
  return []
}

function save(rows: McpRunRecord[]) {
  storeSet(KEY, JSON.stringify(rows.slice(0, 200)))
}

export function resetRunLogForTests() {
  memory.delete(KEY)
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

export function startRun(args: {
  correlation_id: string
  thread_id: string | null
  actor: string
  operation: string
  tenant_scope: string
  category: DataCategory
}): McpRunRecord {
  const row: McpRunRecord = {
    id: crypto.randomUUID(),
    correlation_id: args.correlation_id,
    thread_id: args.thread_id,
    actor: args.actor,
    operation: args.operation,
    status: 'running',
    duration_ms: null,
    started_at: new Date().toISOString(),
    finished_at: null,
    result_count: 0,
    error_safe: null,
    tenant_scope: args.tenant_scope,
    category: args.category,
    steps: [{ label: 'accepted', status: 'running' }],
  }
  const rows = load()
  rows.unshift(row)
  save(rows)
  return row
}

export function finishRun(
  id: string,
  outcome: { status: McpRunRecord['status']; result_count?: number; error_safe?: string | null; steps?: McpRunRecord['steps'] },
): McpRunRecord | null {
  const rows = load()
  const idx = rows.findIndex((r) => r.id === id)
  if (idx < 0) return null
  const started = new Date(rows[idx].started_at).getTime()
  const finished = Date.now()
  rows[idx] = {
    ...rows[idx],
    status: outcome.status,
    result_count: outcome.result_count ?? rows[idx].result_count,
    error_safe: outcome.error_safe ?? null,
    finished_at: new Date(finished).toISOString(),
    duration_ms: finished - started,
    steps: outcome.steps ?? rows[idx].steps,
  }
  save(rows)
  return rows[idx]
}

export function listRuns(filter?: {
  tenant_scope?: string
  actor?: string
  category?: DataCategory
  case_key?: string
  correlation_ids?: string[]
}): McpRunRecord[] {
  let rows = load()
  if (filter?.tenant_scope) rows = rows.filter((r) => r.tenant_scope === filter.tenant_scope)
  if (filter?.actor) rows = rows.filter((r) => r.actor === filter.actor)
  if (filter?.category) rows = rows.filter((r) => r.category === filter.category)
  if (filter?.correlation_ids?.length) {
    const set = new Set(filter.correlation_ids)
    rows = rows.filter((r) => set.has(r.correlation_id))
  }
  if (filter?.case_key) {
    rows = rows.filter((r) => r.thread_id?.includes(filter.case_key!) || r.operation.includes('renewal') || r.operation.includes('offer') || r.operation.includes('polo') || r.operation.startsWith('ava.'))
  }
  return rows
}

export function listRunsForCase(caseKey: string, correlationIds: string[] = []): McpRunRecord[] {
  const byCorr = correlationIds.length ? listRuns({ correlation_ids: correlationIds }) : []
  const byCase = listRuns({ case_key: caseKey })
  const map = new Map<string, McpRunRecord>()
  ;[...byCorr, ...byCase].forEach((r) => map.set(r.id, r))
  return [...map.values()].sort((a, b) => b.started_at.localeCompare(a.started_at))
}

export function getRunByCorrelation(correlation_id: string): McpRunRecord | undefined {
  return load().find((r) => r.correlation_id === correlation_id)
}
