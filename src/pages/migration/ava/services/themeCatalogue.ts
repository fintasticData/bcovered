import { THEME_STARTERS } from '../fixtures/themeStarters'
import type { AppearanceTheme, ThemeRoles, ThemeScope } from '../types'

const STORAGE_KEY = 'bcovered_migration_themes_v1'
const IDEMPOTENCY_KEY = 'bcovered_migration_theme_batches_v1'

const HEX = /^#([0-9A-Fa-f]{6})$/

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

function now() {
  return new Date().toISOString()
}

function loadAll(): AppearanceTheme[] {
  try {
    const raw = storeGet(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as AppearanceTheme[]
  } catch {
    /* fresh */
  }
  return seedStarters()
}

function saveAll(rows: AppearanceTheme[]) {
  storeSet(STORAGE_KEY, JSON.stringify(rows))
}

function loadBatches(): Record<string, { count: number; ids: string[]; payloadHash: string }> {
  try {
    const raw = storeGet(IDEMPOTENCY_KEY)
    if (raw) return JSON.parse(raw) as Record<string, { count: number; ids: string[]; payloadHash: string }>
  } catch {
    /* empty */
  }
  return {}
}

function saveBatches(m: Record<string, { count: number; ids: string[]; payloadHash: string }>) {
  storeSet(IDEMPOTENCY_KEY, JSON.stringify(m))
}

/** Test helper: clear catalogue memory/local store. */
export function resetThemeCatalogueForTests() {
  memory.delete(STORAGE_KEY)
  memory.delete(IDEMPOTENCY_KEY)
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY)
      localStorage.removeItem(IDEMPOTENCY_KEY)
    }
  } catch {
    /* ignore */
  }
}

/** Rerunning seeds preserves existing starter rows and personal/brokerage variants. */
export function seedStarters(): AppearanceTheme[] {
  const existing = (() => {
    try {
      const raw = storeGet(STORAGE_KEY)
      if (raw) return JSON.parse(raw) as AppearanceTheme[]
    } catch {
      return [] as AppearanceTheme[]
    }
    return [] as AppearanceTheme[]
  })()
  const byStarter = new Map(existing.filter((t) => t.starter_key).map((t) => [t.starter_key!, t]))
  const starters: AppearanceTheme[] = THEME_STARTERS.map((s) => {
    const prev = byStarter.get(s.starter_key)
    if (prev) return prev
    return {
      ...s,
      id: `theme-starter-${s.starter_key}`,
      owner_user_id: null,
      revision: 1,
      archived_at: null,
      created_at: now(),
      updated_at: now(),
    }
  })
  const nonStarters = existing.filter((t) => !t.starter_key || !THEME_STARTERS.some((s) => s.starter_key === t.starter_key))
  const merged = [...starters, ...nonStarters]
  saveAll(merged)
  return merged
}

export function listThemes(opts?: { includeArchived?: boolean; scope?: ThemeScope }): AppearanceTheme[] {
  seedStarters()
  let rows = loadAll()
  if (!opts?.includeArchived) rows = rows.filter((t) => !t.archived_at)
  if (opts?.scope) rows = rows.filter((t) => t.scope === opts.scope)
  return rows
}

export function getTheme(id: string): AppearanceTheme | null {
  return loadAll().find((t) => t.id === id) ?? null
}

export type ThemeItemInput = {
  name: string
  swatches: string[]
  roles: ThemeRoles
  styleTags?: string[]
  bestFor?: string[]
}

export type FieldError = { path: string; message: string }

function relativeLuminance(hex: string): number {
  const n = hex.replace('#', '')
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a)
  const l2 = relativeLuminance(b)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function validateThemeItems(items: ThemeItemInput[], existing: AppearanceTheme[]): FieldError[] {
  const errors: FieldError[] = []
  const names = new Set(existing.filter((t) => !t.archived_at).map((t) => t.name.toLowerCase()))
  const batchNames = new Set<string>()
  items.forEach((item, i) => {
    const p = `items[${i}]`
    if (!item.name?.trim()) errors.push({ path: `${p}.name`, message: 'Name is required' })
    const key = item.name.trim().toLowerCase()
    if (names.has(key) || batchNames.has(key)) errors.push({ path: `${p}.name`, message: `Name "${item.name}" is not unique` })
    batchNames.add(key)
    if (!Array.isArray(item.swatches) || item.swatches.length < 3) {
      errors.push({ path: `${p}.swatches`, message: 'At least 3 swatches required' })
    }
    item.swatches?.forEach((s, si) => {
      if (!HEX.test(s)) errors.push({ path: `${p}.swatches[${si}]`, message: `Invalid HEX ${s}` })
    })
    const roles = item.roles
    ;(['background', 'surface', 'text', 'accent', 'textOnAccent'] as const).forEach((r) => {
      if (!roles?.[r] || !HEX.test(roles[r])) errors.push({ path: `${p}.roles.${r}`, message: `Invalid role colour ${r}` })
    })
    if (roles && HEX.test(roles.text) && HEX.test(roles.background) && contrastRatio(roles.text, roles.background) < 4.5) {
      errors.push({ path: `${p}.roles.text`, message: 'Text/background contrast below 4.5:1' })
    }
    if (roles && HEX.test(roles.textOnAccent) && HEX.test(roles.accent) && contrastRatio(roles.textOnAccent, roles.accent) < 4.5) {
      errors.push({ path: `${p}.roles.textOnAccent`, message: 'textOnAccent/accent contrast below 4.5:1' })
    }
  })
  return errors
}

export function createBatch(args: {
  scope: ThemeScope
  expectedCount: number
  items: ThemeItemInput[]
  requestId: string
  ownerUserId: string
}): { ok: true; count: number; ids: string[]; themes: AppearanceTheme[] } | { ok: false; errors: FieldError[]; conflict?: boolean } {
  if (args.scope === 'built_in') {
    return { ok: false, errors: [{ path: 'scope', message: 'Cannot create built-in themes via batch' }] }
  }
  if (args.items.length !== args.expectedCount) {
    return { ok: false, errors: [{ path: 'expectedCount', message: `Expected ${args.expectedCount} items, got ${args.items.length}` }] }
  }
  const payloadHash = JSON.stringify({ scope: args.scope, items: args.items })
  const batches = loadBatches()
  const prior = batches[args.requestId]
  if (prior) {
    if (prior.payloadHash !== payloadHash) {
      return { ok: false, errors: [{ path: 'requestId', message: 'Request ID reused with a different payload' }], conflict: true }
    }
    const themes = prior.ids.map((id) => getTheme(id)!).filter(Boolean)
    return { ok: true, count: prior.count, ids: prior.ids, themes }
  }
  const existing = listThemes({ includeArchived: true })
  const errors = validateThemeItems(args.items, existing)
  if (errors.length) return { ok: false, errors }

  const created: AppearanceTheme[] = args.items.map((item) => ({
    id: crypto.randomUUID(),
    scope: args.scope,
    owner_user_id: args.ownerUserId,
    name: item.name.trim(),
    swatches: item.swatches,
    roles: item.roles,
    styleTags: item.styleTags ?? [],
    bestFor: item.bestFor ?? [],
    revision: 1,
    archived_at: null,
    starter_key: null,
    created_at: now(),
    updated_at: now(),
  }))
  saveAll([...existing, ...created])
  batches[args.requestId] = { count: created.length, ids: created.map((t) => t.id), payloadHash }
  saveBatches(batches)
  return { ok: true, count: created.length, ids: created.map((t) => t.id), themes: created }
}

export function patchTheme(
  id: string,
  patch: Partial<Pick<AppearanceTheme, 'name' | 'swatches' | 'roles' | 'styleTags' | 'bestFor'>>,
  revision: number,
  actorUserId: string,
): { ok: true; theme: AppearanceTheme } | { ok: false; error: string } {
  const rows = loadAll()
  const idx = rows.findIndex((t) => t.id === id)
  if (idx < 0) return { ok: false, error: 'Theme not found' }
  const row = rows[idx]
  if (row.scope === 'built_in') return { ok: false, error: 'Editing a built-in creates a variant — use createBatch with personal scope' }
  if (row.owner_user_id && row.owner_user_id !== actorUserId && row.scope === 'personal') {
    return { ok: false, error: 'Another broker cannot edit a personal theme' }
  }
  if (row.revision !== revision) return { ok: false, error: 'Stale revision — re-read before editing' }
  const next: AppearanceTheme = {
    ...row,
    ...patch,
    revision: row.revision + 1,
    updated_at: now(),
  }
  const errors = validateThemeItems(
    [{ name: next.name, swatches: next.swatches, roles: next.roles, styleTags: next.styleTags, bestFor: next.bestFor }],
    rows.filter((t) => t.id !== id),
  )
  if (errors.length) return { ok: false, error: errors.map((e) => e.message).join('; ') }
  rows[idx] = next
  saveAll(rows)
  return { ok: true, theme: next }
}

export function archiveTheme(id: string, actorUserId: string): { ok: true; theme: AppearanceTheme } | { ok: false; error: string } {
  const rows = loadAll()
  const idx = rows.findIndex((t) => t.id === id)
  if (idx < 0) return { ok: false, error: 'Theme not found' }
  const row = rows[idx]
  if (row.scope === 'built_in') return { ok: false, error: 'Cannot archive a built-in starter' }
  if (row.owner_user_id && row.owner_user_id !== actorUserId && row.scope === 'personal') {
    return { ok: false, error: 'Unauthorised' }
  }
  const next = { ...row, archived_at: now(), updated_at: now(), revision: row.revision + 1 }
  rows[idx] = next
  saveAll(rows)
  return { ok: true, theme: next }
}

export function restoreTheme(id: string, actorUserId: string): { ok: true; theme: AppearanceTheme } | { ok: false; error: string } {
  const rows = loadAll()
  const idx = rows.findIndex((t) => t.id === id)
  if (idx < 0) return { ok: false, error: 'Theme not found' }
  const row = rows[idx]
  if (row.owner_user_id && row.owner_user_id !== actorUserId && row.scope === 'personal') {
    return { ok: false, error: 'Unauthorised' }
  }
  const next = { ...row, archived_at: null, updated_at: now(), revision: row.revision + 1 }
  rows[idx] = next
  saveAll(rows)
  return { ok: true, theme: next }
}

/** Generate draft candidates (suggest) — no persistence. */
export function suggestThemes(count: number): ThemeItemInput[] {
  const adjectives = ['Marula', 'Karoo', 'Fynbos', 'Baobab', 'Indigo', 'Copper', 'Mist', 'Cedar', 'Saffron', 'Lagoon', 'Amber', 'Slate']
  const nouns = ['Grove', 'Dusk', 'Harbor', 'Ledger', 'Studio', 'Quill', 'Terrace', 'Atelier', 'Brief', 'Canvas']
  const out: ThemeItemInput[] = []
  for (let i = 0; i < count; i++) {
    const name = `${adjectives[i % adjectives.length]} ${nouns[(i * 3) % nouns.length]} ${i + 1}`
    const bg = ['#FAF8F0', '#F4F7FB', '#F8F5F2', '#F3FAF7', '#FBF5F8'][i % 5]
    // Accents chosen for ≥4.5:1 against white textOnAccent
    const accent = ['#346045', '#25585A', '#7A2E22', '#4A2A8A', '#5C4520'][i % 5]
    const text = '#242927'
    out.push({
      name,
      swatches: [bg, '#FFFFFF', text, accent],
      roles: { background: bg, surface: '#FFFFFF', text, accent, textOnAccent: '#FFFFFF' },
      styleTags: ['generated', i % 2 ? 'muted' : 'clear'],
      bestFor: [i % 2 ? 'renewal review' : 'daily work'],
    })
  }
  return out
}

export function warmerVariant(theme: AppearanceTheme | ThemeItemInput): ThemeItemInput {
  const base = 'swatches' in theme ? theme : theme
  const swatches = [...base.swatches]
  if (swatches[0]) swatches[0] = shiftWarm(swatches[0])
  const roles = { ...base.roles, background: shiftWarm(base.roles.background), accent: shiftWarm(base.roles.accent) }
  return {
    name: 'name' in base && typeof (base as AppearanceTheme).name === 'string' ? `${(base as AppearanceTheme).name} Warm` : 'Warmer draft',
    swatches,
    roles,
    styleTags: [...(('styleTags' in base && base.styleTags) || []), 'warmer'],
    bestFor: ('bestFor' in base && base.bestFor) || [],
  }
}

function shiftWarm(hex: string): string {
  const n = hex.replace('#', '')
  const r = Math.min(255, parseInt(n.slice(0, 2), 16) + 12)
  const g = Math.min(255, parseInt(n.slice(2, 4), 16) + 4)
  const b = Math.max(0, parseInt(n.slice(4, 6), 16) - 8)
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`
}
