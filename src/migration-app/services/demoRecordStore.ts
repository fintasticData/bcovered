/**
 * Browser-persisted DEMO records for Migration App.
 * Always tagged sample / DEMO — never promote silently to live (fd-mcp).
 */

import { useSyncExternalStore } from 'react'

export type DemoRecordKind = 'quote_request' | 'saved_quote' | 'process_run' | 'vehicle_pack' | 'vehicle'

/** Quote / request lifecycle for counts on Home + Process board. */
export type DemoQuoteStatus = 'draft' | 'requested' | 'packaged' | 'callback' | 'saved' | 'declined'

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
  status?: DemoQuoteStatus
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
  patch(id: string, patch: Partial<Pick<DemoRecord, 'title' | 'summary' | 'status' | 'payload' | 'process' | 'role_at_save'>>): DemoRecord | undefined {
    const cur = readAll().find((r) => r.id === id)
    if (!cur) return undefined
    return demoRecordStore.upsert({
      ...cur,
      ...patch,
      payload: patch.payload ? { ...cur.payload, ...patch.payload } : cur.payload,
      process: patch.process ?? cur.process,
    })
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

export const QUOTE_STATUS_LABEL: Record<DemoQuoteStatus, string> = {
  draft: 'Draft',
  requested: 'Requested',
  packaged: 'Packaged',
  callback: 'Callback',
  saved: 'Saved',
  declined: 'Declined',
}

export function quoteRecords(all = demoRecordStore.list()): DemoRecord[] {
  return all.filter((r) => r.kind === 'quote_request' || r.kind === 'saved_quote')
}

export function quoteCountsByStatus(all = demoRecordStore.list()): Record<DemoQuoteStatus | 'total', number> {
  const counts: Record<DemoQuoteStatus | 'total', number> = {
    draft: 0,
    requested: 0,
    packaged: 0,
    callback: 0,
    saved: 0,
    declined: 0,
    total: 0,
  }
  for (const r of quoteRecords(all)) {
    const status = (r.status ?? (r.kind === 'saved_quote' ? 'saved' : 'requested')) as DemoQuoteStatus
    counts[status] += 1
    counts.total += 1
  }
  return counts
}

/** Call Me Back journey stages — shared by wizard + Trix process board. */
export const CALL_ME_BACK_STAGES = [
  { id: 'insurer', label: 'Pick insurer' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'confirm', label: 'Confirm' },
  { id: 'sent', label: 'Sent' },
  { id: 'callback', label: 'Callback' },
] as const

export type DemoVehicleFields = {
  make: string
  model: string
  year: number
  value: number
  valueLabel: string
  plate: string
  cover: string
  makeModel: string
}

export function formatValueLabel(value: number): string {
  return `R${value.toLocaleString('en-ZA')}`
}

export function saveVehicleDemoRecord(args: {
  id?: string
  fields: DemoVehicleFields
  roleAtSave: string
}): DemoRecord {
  const id = args.id ?? `VEH-${Date.now().toString(36).toUpperCase()}`
  const existing = demoRecordStore.get(id)
  const now = new Date().toISOString()
  return demoRecordStore.upsert({
    id,
    kind: 'vehicle',
    title: args.fields.makeModel,
    summary: `${args.fields.year} · ${args.fields.plate || 'no plate'} · ${args.fields.cover}`,
    created_at: existing?.created_at ?? now,
    role_at_save: args.roleAtSave,
    capability_key: 'demo.vehicle.upsert',
    status: 'saved',
    payload: { ...args.fields, data_category: 'sample', demo_label: 'DEMO' },
    reusable: true,
  })
}

export function saveCallMeBackDemoRecord(args: {
  requestId: string
  title: string
  summary: string
  roleAtSave: string
  payload: Record<string, unknown>
  currentStop?: number
  status?: DemoQuoteStatus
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
    status: args.status ?? 'requested',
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
  summaryPrefix?: string
}): DemoRecord {
  const id = `QUOTE-${Date.now().toString(36).toUpperCase()}`
  const now = new Date().toISOString()
  return demoRecordStore.upsert({
    id,
    kind: 'saved_quote',
    title: args.title,
    summary: `${args.summaryPrefix ? `${args.summaryPrefix} · ` : ''}Reusable DEMO pack from ${args.fromRequestId}`,
    created_at: now,
    role_at_save: args.roleAtSave,
    capability_key: 'demo.call_me_back.request',
    status: 'saved',
    payload: { ...args.payload, source_request_id: args.fromRequestId },
    reusable: true,
  })
}
