/**
 * Browser-persisted DEMO records for Migration App.
 * Always tagged sample / DEMO — never promote silently to live (fd-mcp).
 */

import { useSyncExternalStore } from 'react'

export type DemoRecordKind = 'quote_request' | 'saved_quote' | 'process_run' | 'vehicle_pack'

export type DemoRecord = {
  id: string
  kind: DemoRecordKind
  /** Always sample until live cutover. */
  data_category: 'sample'
  demo_label: 'DEMO'
  title: string
  summary: string
  created_at: string
  updated_at: string
  role_at_save: string
  capability_key?: string
  /** Stages for Trix-style process glance (0-based currentStop). */
  process?: {
    stages: Array<{ id: string; label: string }>
    currentStop: number
    outcome?: string | null
  }
  payload: Record<string, unknown>
  reusable: boolean
}

const KEY = 'mig-app-demo-records-v1'
const listeners = new Set<() => void>()
let cache: DemoRecord[] | null = null
const hasStorage = typeof localStorage !== 'undefined'

function readAll(): DemoRecord[] {
  if (cache) return cache
  if (!hasStorage) {
    cache = []
    return cache
  }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      cache = []
      return cache
    }
    const parsed = JSON.parse(raw) as DemoRecord[]
    cache = Array.isArray(parsed) ? parsed.filter((r) => r?.data_category === 'sample') : []
    return cache
  } catch {
    cache = []
    return cache
  }
}

function writeAll(rows: DemoRecord[]) {
  cache = rows.slice(0, 80)
  if (hasStorage) localStorage.setItem(KEY, JSON.stringify(cache))
  listeners.forEach((l) => l())
}

export const demoRecordStore = {
  list(): DemoRecord[] {
    return readAll()
  },
  listByKind(kind: DemoRecordKind): DemoRecord[] {
    return readAll().filter((r) => r.kind === kind)
  },
  get(id: string): DemoRecord | undefined {
    return readAll().find((r) => r.id === id)
  },
  upsert(input: Omit<DemoRecord, 'data_category' | 'demo_label' | 'updated_at'> & { updated_at?: string }): DemoRecord {
    const row: DemoRecord = {
      ...input,
      data_category: 'sample',
      demo_label: 'DEMO',
      updated_at: input.updated_at ?? new Date().toISOString(),
    }
    const all = readAll().filter((r) => r.id !== row.id)
    all.unshift(row)
    writeAll(all)
    return row
  },
  remove(id: string) {
    writeAll(readAll().filter((r) => r.id !== id))
  },
  clear() {
    writeAll([])
  },
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}

const EMPTY: DemoRecord[] = []

export function useDemoRecords(kind?: DemoRecordKind): DemoRecord[] {
  const all = useSyncExternalStore(demoRecordStore.subscribe, demoRecordStore.list, () => EMPTY)
  if (!kind) return all
  return all.filter((r) => r.kind === kind)
}

/** Call Me Back journey stages — shared by wizard + Trix process board. */
export const CALL_ME_BACK_STAGES = [
  { id: 'insurer', label: 'Pick insurer' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'confirm', label: 'Confirm' },
  { id: 'sent', label: 'Sent' },
  { id: 'callback', label: 'Callback' },
] as const

export function saveCallMeBackDemoRecord(args: {
  requestId: string
  title: string
  summary: string
  roleAtSave: string
  payload: Record<string, unknown>
  currentStop?: number
}): DemoRecord {
  const now = new Date().toISOString()
  return demoRecordStore.upsert({
    id: args.requestId,
    kind: 'quote_request',
    title: args.title,
    summary: args.summary,
    created_at: now,
    role_at_save: args.roleAtSave,
    capability_key: 'demo.call_me_back.request',
    process: {
      stages: [...CALL_ME_BACK_STAGES],
      currentStop: args.currentStop ?? 3,
      outcome: null,
    },
    payload: args.payload,
    reusable: true,
  })
}

export function saveReusableQuotePack(args: {
  fromRequestId: string
  roleAtSave: string
  payload: Record<string, unknown>
  title: string
}): DemoRecord {
  const id = `QUOTE-${Date.now().toString(36).toUpperCase()}`
  const now = new Date().toISOString()
  return demoRecordStore.upsert({
    id,
    kind: 'saved_quote',
    title: args.title,
    summary: `Reusable DEMO pack from ${args.fromRequestId}`,
    created_at: now,
    role_at_save: args.roleAtSave,
    capability_key: 'demo.call_me_back.request',
    payload: { ...args.payload, source_request_id: args.fromRequestId },
    reusable: true,
  })
}
