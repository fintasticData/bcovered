/**
 * Opaque, expiring resume references for Business & Fleet intent across origins.
 * Customer PII never goes in the URL — only the resume token.
 */
import type { BusinessFleetIntent } from './intents'
import { BUSINESS_FLEET_INTENTS, fleetDeepLinkBase } from './intents'

const STORAGE_KEY = 'bcovered.business_fleet.resume_v1'
const TTL_MS = 2 * 60 * 60 * 1000 // 2 hours

export type ResumePayload = {
  token: string
  intent: BusinessFleetIntent
  businessId?: string
  companyLabel?: string
  createdAt: number
  expiresAt: number
  source: 'migration' | 'ava' | 'launcher'
  dataMode: 'sample' | 'live'
}

type ResumeStore = Record<string, ResumePayload>

/** In-memory fallback for SSR / Vitest (no sessionStorage). */
let memoryStore: ResumeStore = {}

function storageAvailable(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage != null
  } catch {
    return false
  }
}

function readStore(): ResumeStore {
  if (!storageAvailable()) return { ...memoryStore }
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as ResumeStore
  } catch {
    return {}
  }
}

function writeStore(store: ResumeStore) {
  memoryStore = store
  if (!storageAvailable()) return
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    /* ignore quota / private mode */
  }
}

function prune(store: ResumeStore): ResumeStore {
  const now = Date.now()
  const next: ResumeStore = {}
  for (const [k, v] of Object.entries(store)) {
    if (v.expiresAt > now) next[k] = v
  }
  return next
}

function newToken(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `rf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

export function createResume(args: {
  intent: BusinessFleetIntent
  businessId?: string
  companyLabel?: string
  source?: ResumePayload['source']
  dataMode?: ResumePayload['dataMode']
}): { token: string; path: string; payload: ResumePayload } {
  const store = prune(readStore())
  const now = Date.now()
  const token = newToken()
  const payload: ResumePayload = {
    token,
    intent: args.intent,
    businessId: args.businessId,
    companyLabel: args.companyLabel,
    createdAt: now,
    expiresAt: now + TTL_MS,
    source: args.source ?? 'migration',
    dataMode: args.dataMode ?? 'sample',
  }
  store[token] = payload
  writeStore(store)
  const base = BUSINESS_FLEET_INTENTS[args.intent].workspacePath.split('?')[0] || fleetDeepLinkBase()
  const path = `${base}?resume=${encodeURIComponent(token)}`
  return { token, path, payload }
}

export function resolveResume(token: string | null | undefined): ResumePayload | null {
  if (!token) return null
  const store = prune(readStore())
  writeStore(store)
  return store[token] ?? null
}

export function consumeResume(token: string | null | undefined): ResumePayload | null {
  if (!token) return null
  const store = prune(readStore())
  const payload = store[token] ?? null
  if (payload) {
    delete store[token]
    writeStore(store)
  }
  return payload
}

export function resumeHref(intent: BusinessFleetIntent, extras?: Partial<ResumePayload>): string {
  return createResume({ intent, ...extras }).path
}
