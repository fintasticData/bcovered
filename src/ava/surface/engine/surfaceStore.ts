import {
  SURFACE_PALETTES,
  type SurfaceDensity,
  type SurfaceLayoutMode,
  type SurfacePaletteId,
  type SurfaceWidth,
} from '../themes/palettes'
import type {
  AvaStartupContext,
  BulkJob,
  ChatMessage,
  Pursuit,
  SavedWorkspace,
  SelectedRecord,
  SurfacePrefs,
  SurfaceSpec,
} from '../types/surfaceSpec'
import { buildStartupMyDay, runSurfaceTurn } from '../services/surfaceTurn'
import { listBulkJobs } from '../services/bulkFramework'

const STORAGE_KEY = 'bcovered_ava_surface_v1'

const VALID_LAYOUTS = new Set<string>([
  'conversation',
  'split',
  'grid',
  'executive',
  'focus',
  'canvas',
  'zen',
  'operations',
  'auto',
])
const VALID_DENSITIES = new Set<string>(['zen', 'spacious', 'balanced', 'compact', 'power', 'comfort'])

function sanitizePrefs(raw: Partial<SurfacePrefs> | undefined): SurfacePrefs {
  const base = prefsDefault()
  const merged = { ...base, ...raw }
  if (!SURFACE_PALETTES[merged.theme as SurfacePaletteId]) merged.theme = 'bcovered'
  if (!VALID_LAYOUTS.has(merged.layout)) merged.layout = 'conversation'
  if (!VALID_DENSITIES.has(merged.density)) merged.density = 'compact'
  if (merged.width !== 'focused' && merged.width !== 'full') merged.width = 'focused'
  return merged as SurfacePrefs
}

export type SurfaceNavSection = 'my_day' | 'workspace' | 'pursuits' | 'saved' | 'inspect' | 'studio'

export type SurfaceNotice = {
  id: string
  tone: 'info' | 'success' | 'warning' | 'danger'
  message: string
}

/** Presentation checkpoint — restores UI state only, never reverses business transactions. */
export type WorkspaceHistoryEntry = {
  id: string
  label: string
  at: string
  prefs: SurfacePrefs
  nav: SurfaceNavSection
  activeSpec: SurfaceSpec | null
  selectedIds: string[]
  filters: Record<string, string>
  messages: ChatMessage[]
}

type Snapshot = {
  prefs: SurfacePrefs
  environment: 'demo' | 'live'
  role: string
  displayName: string
  nav: SurfaceNavSection
  navCollapsed: boolean
  messages: ChatMessage[]
  activeSpec: SurfaceSpec | null
  selectedIds: string[]
  selectedRecords: SelectedRecord[]
  filters: Record<string, string>
  pursuits: Pursuit[]
  saved: SavedWorkspace[]
  lastBulkJobId: string | null
  bulkJobs: BulkJob[]
  composer: string
  inspectTab: 'capabilities' | 'entities' | 'components' | 'bulk' | 'gaps'
  busy: boolean
  notice: SurfaceNotice | null
  onboardingDismissed: boolean
  liveConfirmOpen: boolean
  /** Past checkpoints (oldest → newest). Current state is live snapshot, not in stacks. */
  historyPast: WorkspaceHistoryEntry[]
  historyFuture: WorkspaceHistoryEntry[]
}

type Listener = () => void

function prefsDefault(): SurfacePrefs {
  return {
    layout: 'conversation',
    theme: 'bcovered',
    density: 'compact',
    width: 'focused',
  }
}

function load(): Partial<Snapshot> {
  try {
    if (typeof localStorage === 'undefined') return {}
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Partial<Snapshot>
  } catch {
    /* fresh */
  }
  return {}
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

const persisted = load()

let snapshot: Snapshot = {
  prefs: sanitizePrefs(persisted.prefs),
  environment: persisted.environment === 'live' ? 'live' : 'demo',
  role: persisted.role ?? 'broker',
  displayName: persisted.displayName ?? 'Lerato Molefe',
  nav: persisted.nav ?? 'my_day',
  navCollapsed: persisted.navCollapsed ?? false,
  messages: persisted.messages ?? [],
  activeSpec: persisted.activeSpec ?? null,
  selectedIds: persisted.selectedIds ?? [],
  selectedRecords: persisted.selectedRecords ?? [],
  filters: persisted.filters ?? {},
  pursuits: persisted.pursuits ?? [],
  saved: persisted.saved ?? [],
  lastBulkJobId: persisted.lastBulkJobId ?? null,
  bulkJobs: listBulkJobs(),
  composer: '',
  inspectTab: 'capabilities',
  busy: false,
  notice: null,
  onboardingDismissed: persisted.onboardingDismissed ?? false,
  liveConfirmOpen: false,
  historyPast: [],
  historyFuture: [],
}

const listeners = new Set<Listener>()
let noticeTimer: ReturnType<typeof setTimeout> | null = null
let historyMuted = false

function captureEntry(label: string): WorkspaceHistoryEntry {
  return {
    id: uid('hist'),
    label,
    at: new Date().toISOString(),
    prefs: { ...snapshot.prefs },
    nav: snapshot.nav,
    activeSpec: snapshot.activeSpec,
    selectedIds: [...snapshot.selectedIds],
    filters: { ...snapshot.filters },
    messages: snapshot.messages.slice(-24),
  }
}

function applyEntry(entry: WorkspaceHistoryEntry) {
  snapshot = {
    ...snapshot,
    prefs: sanitizePrefs(entry.prefs),
    nav: entry.nav,
    activeSpec: entry.activeSpec,
    selectedIds: [...entry.selectedIds],
    filters: { ...entry.filters },
    messages: [...entry.messages],
  }
}

function emit() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          prefs: snapshot.prefs,
          environment: snapshot.environment,
          role: snapshot.role,
          displayName: snapshot.displayName,
          nav: snapshot.nav,
          navCollapsed: snapshot.navCollapsed,
          messages: snapshot.messages.slice(-40),
          activeSpec: snapshot.activeSpec,
          selectedIds: snapshot.selectedIds,
          selectedRecords: snapshot.selectedRecords,
          filters: snapshot.filters,
          pursuits: snapshot.pursuits,
          saved: snapshot.saved,
          lastBulkJobId: snapshot.lastBulkJobId,
          onboardingDismissed: snapshot.onboardingDismissed,
        }),
      )
    }
  } catch {
    /* quota / no storage */
  }
  listeners.forEach((l) => l())
}

function ensureBootstrapped() {
  if (snapshot.messages.length === 0 && !snapshot.activeSpec) {
    const day = buildStartupMyDay(snapshot.role, 'broker')
    snapshot = {
      ...snapshot,
      activeSpec: day.spec,
      messages: [
        {
          id: uid('m'),
          role: 'ava',
          text: day.reply,
          at: new Date().toISOString(),
          spec: day.spec,
          provenanceNotes: day.provenanceNotes,
        },
      ],
    }
  }
}

ensureBootstrapped()

export const surfaceStore = {
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot(): Snapshot {
    return snapshot
  },
  getStartupContext(): AvaStartupContext {
    return {
      application: 'B-Covered',
      environment: snapshot.environment,
      user_context: {
        role: snapshot.role,
        permissions_source: 'server',
        displayName: snapshot.displayName,
      },
      registries: {
        entities: 'entity_registry',
        relationships: 'relationship_registry',
        capabilities: 'capability_registry',
        processes: 'process_registry',
        components: 'surface_component_registry',
        business_rules: 'business_rule_registry',
      },
      surface: {
        default_view: 'my_day',
        ...snapshot.prefs,
      },
    }
  },
  pushNotice(tone: SurfaceNotice['tone'], message: string) {
    if (noticeTimer) clearTimeout(noticeTimer)
    snapshot = { ...snapshot, notice: { id: uid('n'), tone, message } }
    emit()
    noticeTimer = setTimeout(() => {
      snapshot = { ...snapshot, notice: null }
      emit()
    }, 4200)
  },
  dismissNotice() {
    snapshot = { ...snapshot, notice: null }
    emit()
  },
  dismissOnboarding() {
    snapshot = { ...snapshot, onboardingDismissed: true }
    emit()
  },
  syncIdentity(input: { role?: string; displayName?: string }) {
    const nextRole = input.role && input.role !== 'visitor' ? input.role : snapshot.role
    const nextName = input.displayName?.trim() || snapshot.displayName
    if (nextRole === snapshot.role && nextName === snapshot.displayName) return
    snapshot = { ...snapshot, role: nextRole, displayName: nextName }
    emit()
  },
  setPrefs(patch: Partial<SurfacePrefs>) {
    snapshot = { ...snapshot, prefs: { ...snapshot.prefs, ...patch } }
    emit()
  },
  /** Push current presentation onto the back stack before a meaningful navigation change. */
  checkpoint(label: string) {
    if (historyMuted) return
    const entry = captureEntry(label)
    snapshot = {
      ...snapshot,
      historyPast: [...snapshot.historyPast, entry].slice(-40),
      historyFuture: [],
    }
    // Do not emit alone — callers emit after applying the change.
  },
  canGoBack(): boolean {
    return snapshot.historyPast.length > 0
  },
  canGoForward(): boolean {
    return snapshot.historyFuture.length > 0
  },
  goBack() {
    if (!snapshot.historyPast.length) return
    const past = [...snapshot.historyPast]
    const prev = past.pop()!
    const current = captureEntry('Current')
    historyMuted = true
    applyEntry(prev)
    snapshot = {
      ...snapshot,
      historyPast: past,
      historyFuture: [current, ...snapshot.historyFuture].slice(0, 40),
    }
    historyMuted = false
    emit()
    surfaceStore.pushNotice('info', `Back · ${prev.label}`)
  },
  goForward() {
    if (!snapshot.historyFuture.length) return
    const future = [...snapshot.historyFuture]
    const next = future.shift()!
    const current = captureEntry('Current')
    historyMuted = true
    applyEntry(next)
    snapshot = {
      ...snapshot,
      historyPast: [...snapshot.historyPast, current].slice(-40),
      historyFuture: future,
    }
    historyMuted = false
    emit()
    surfaceStore.pushNotice('info', `Forward · ${next.label}`)
  },
  setLayout(layout: SurfaceLayoutMode) {
    if (layout !== snapshot.prefs.layout) surfaceStore.checkpoint(`Layout · ${snapshot.prefs.layout}`)
    surfaceStore.setPrefs({ layout })
    surfaceStore.pushNotice('info', `Layout · ${layout}`)
  },
  setTheme(theme: SurfacePaletteId) {
    if (theme !== snapshot.prefs.theme) surfaceStore.checkpoint(`Theme · ${snapshot.prefs.theme}`)
    surfaceStore.setPrefs({ theme })
    surfaceStore.pushNotice('success', `Theme · ${theme === 'bcovered' ? 'B Covered' : theme}`)
  },
  setDensity(density: SurfaceDensity) {
    if (density !== snapshot.prefs.density) surfaceStore.checkpoint(`Density · ${snapshot.prefs.density}`)
    surfaceStore.setPrefs({ density })
    surfaceStore.pushNotice('info', `Density · ${density}`)
  },
  setWidth(width: SurfaceWidth) {
    surfaceStore.setPrefs({ width })
  },
  setNav(nav: SurfaceNavSection) {
    if (nav !== snapshot.nav) {
      surfaceStore.checkpoint(
        snapshot.nav === 'my_day'
          ? 'My Day'
          : snapshot.nav === 'workspace'
            ? 'Workspace'
            : snapshot.nav,
      )
    }
    snapshot = { ...snapshot, nav }
    emit()
  },
  setNavCollapsed(navCollapsed: boolean) {
    snapshot = { ...snapshot, navCollapsed }
    emit()
  },
  setInspectTab(inspectTab: Snapshot['inspectTab']) {
    snapshot = { ...snapshot, inspectTab }
    emit()
  },
  setComposer(composer: string) {
    snapshot = { ...snapshot, composer }
    emit()
  },
  requestLiveMode() {
    if (snapshot.environment === 'live') {
      snapshot = { ...snapshot, environment: 'demo' }
      surfaceStore.pushNotice('info', 'Returned to demo mode — synthetic book only.')
      emit()
      return
    }
    snapshot = { ...snapshot, liveConfirmOpen: true }
    emit()
  },
  confirmLiveMode(ok: boolean) {
    snapshot = {
      ...snapshot,
      liveConfirmOpen: false,
      environment: ok ? 'live' : 'demo',
    }
    emit()
    if (ok) {
      surfaceStore.pushNotice(
        'warning',
        'Live mode on. Demo-only capabilities will refuse — no silent fallback to synthetic data.',
      )
    }
  },
  setEnvironment(environment: 'demo' | 'live') {
    snapshot = { ...snapshot, environment }
    emit()
  },
  setRole(role: string) {
    snapshot = { ...snapshot, role }
    emit()
  },
  toggleSelected(id: string) {
    const has = snapshot.selectedIds.includes(id)
    const selectedIds = has ? snapshot.selectedIds.filter((x) => x !== id) : [...snapshot.selectedIds, id]
    snapshot = { ...snapshot, selectedIds }
    emit()
  },
  setSelectedIds(selectedIds: string[]) {
    snapshot = { ...snapshot, selectedIds }
    emit()
  },
  clearSelection() {
    snapshot = { ...snapshot, selectedIds: [] }
    emit()
  },
  /** Quiet My Day restore — no chat spam. Audience switches Growth Radar on/off for Amazenga. */
  showMyDay(audience: 'broker' | 'customer' = 'broker') {
    surfaceStore.checkpoint(snapshot.activeSpec?.title ?? 'Before My Day')
    const day = buildStartupMyDay(snapshot.role, audience)
    snapshot = {
      ...snapshot,
      nav: 'my_day',
      activeSpec: day.spec,
      selectedIds: [],
      filters: {},
    }
    emit()
  },
  submit(text?: string) {
    const utter = (text ?? snapshot.composer).trim()
    if (!utter || snapshot.busy) return

    surfaceStore.checkpoint(snapshot.activeSpec?.title ?? 'Before ask')
    snapshot = { ...snapshot, busy: true, composer: '' }
    emit()

    // Brief busy beat so the UI feels responsive without fake latency theatre
    window.setTimeout(() => {
      const userMsg: ChatMessage = {
        id: uid('m'),
        role: 'user',
        text: utter,
        at: new Date().toISOString(),
      }
      const result = runSurfaceTurn({
        text: utter,
        role: snapshot.role,
        prefs: snapshot.prefs,
        selectedIds: snapshot.selectedIds,
        filters: snapshot.filters,
        environment: snapshot.environment,
        lastBulkJobId: snapshot.lastBulkJobId,
      })

      let pursuits = snapshot.pursuits
      if (result.openPursuitTitle) {
        const p: Pursuit = {
          id: uid('pursuit'),
          title: result.openPursuitTitle,
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          context: {
            filters: result.filters ?? snapshot.filters,
            selectedIds: result.selectedIds ?? snapshot.selectedIds,
            conversationSnippet: utter,
          },
          bulkJobIds: result.bulkJob ? [result.bulkJob.id] : [],
        }
        pursuits = [p, ...pursuits]
      }

      let saved = snapshot.saved
      if (result.saveWorkspaceTitle) {
        const ws: SavedWorkspace = {
          id: uid('ws'),
          title: result.saveWorkspaceTitle,
          createdAt: new Date().toISOString(),
          prefs: snapshot.prefs,
          filters: result.filters ?? snapshot.filters,
          selectedIds: result.selectedIds ?? snapshot.selectedIds,
          objects: result.spec.objects,
          messages: [...snapshot.messages, userMsg].slice(-20),
          pursuitIds: pursuits.slice(0, 3).map((p) => p.id),
        }
        saved = [ws, ...saved]
      }

      const avaMsg: ChatMessage = {
        id: uid('m'),
        role: 'ava',
        text: result.reply,
        at: new Date().toISOString(),
        spec: result.spec,
        provenanceNotes: result.provenanceNotes,
      }

      snapshot = {
        ...snapshot,
        busy: false,
        messages: [...snapshot.messages, userMsg, avaMsg],
        activeSpec: result.spec,
        selectedIds: result.selectedIds ?? snapshot.selectedIds,
        filters: { ...snapshot.filters, ...result.filters },
        lastBulkJobId: result.bulkJob?.id ?? snapshot.lastBulkJobId,
        bulkJobs: listBulkJobs(),
        pursuits,
        saved,
        nav: result.saveWorkspaceTitle
          ? 'saved'
          : snapshot.nav === 'inspect' || snapshot.nav === 'studio'
            ? snapshot.nav
            : 'workspace',
      }
      emit()

      if (result.saveWorkspaceTitle) {
        surfaceStore.pushNotice('success', `Saved “${result.saveWorkspaceTitle}”`)
      } else if (result.unavailable) {
        surfaceStore.pushNotice('danger', result.unavailable)
      } else if (result.bulkJob?.status === 'completed') {
        surfaceStore.pushNotice('success', result.bulkJob.summary ?? 'Bulk execution finished')
      } else if (result.bulkJob?.status === 'awaiting_approval') {
        surfaceStore.pushNotice('warning', 'Approval required before execution')
      }
    }, 180)
  },
  reopenSaved(id: string) {
    const ws = snapshot.saved.find((s) => s.id === id)
    if (!ws) return
    surfaceStore.checkpoint('Before saved view')
    snapshot = {
      ...snapshot,
      prefs: ws.prefs,
      filters: ws.filters,
      selectedIds: ws.selectedIds,
      activeSpec: {
        version: 1,
        title: ws.title,
        objects: ws.objects,
        summary: 'Restored with conversation context, filters and selection intact.',
      },
      messages: [
        ...snapshot.messages,
        {
          id: uid('m'),
          role: 'system',
          text: `Reopened workspace “${ws.title}”.`,
          at: new Date().toISOString(),
        },
      ],
      nav: 'workspace',
    }
    emit()
    surfaceStore.pushNotice('success', `Reopened “${ws.title}”`)
  },
  deleteSaved(id: string) {
    snapshot = { ...snapshot, saved: snapshot.saved.filter((s) => s.id !== id) }
    emit()
  },
  archivePursuit(id: string) {
    snapshot = {
      ...snapshot,
      pursuits: snapshot.pursuits.map((p) => (p.id === id ? { ...p, status: 'archived', updatedAt: new Date().toISOString() } : p)),
    }
    emit()
  },
  resetDemo() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
    snapshot = {
      prefs: prefsDefault(),
      environment: 'demo',
      role: 'broker',
      displayName: 'Lerato Molefe',
      nav: 'my_day',
      navCollapsed: false,
      messages: [],
      activeSpec: null,
      selectedIds: [],
      selectedRecords: [],
      filters: {},
      pursuits: [],
      saved: [],
      lastBulkJobId: null,
      bulkJobs: [],
      composer: '',
      inspectTab: 'capabilities',
      busy: false,
      notice: null,
      onboardingDismissed: false,
      liveConfirmOpen: false,
      historyPast: [],
      historyFuture: [],
    }
    ensureBootstrapped()
    emit()
  },
  /**
   * Swap conversational + transactional surface state when Amazenga switches Broker/Customer sub-role.
   * Does not change identity (displayName / signed-in user) — only the sub-role session.
   */
  hydrateAudienceSession(input: {
    messages?: ChatMessage[]
    activeSpec?: SurfaceSpec | null
    selectedIds?: string[]
    filters?: Record<string, string>
    pursuits?: Pursuit[]
    saved?: SavedWorkspace[]
  }) {
    snapshot = {
      ...snapshot,
      messages: input.messages ?? [],
      activeSpec: input.activeSpec ?? null,
      selectedIds: input.selectedIds ?? [],
      selectedRecords: [],
      filters: input.filters ?? {},
      pursuits: input.pursuits ?? [],
      saved: input.saved ?? snapshot.saved,
      composer: '',
      busy: false,
      notice: null,
      historyPast: [],
      historyFuture: [],
    }
    emit()
  },
  captureAudienceSession(): {
    messages: ChatMessage[]
    activeSpec: SurfaceSpec | null
    selectedIds: string[]
    filters: Record<string, string>
    pursuits: Pursuit[]
    saved: SavedWorkspace[]
  } {
    return {
      messages: snapshot.messages,
      activeSpec: snapshot.activeSpec,
      selectedIds: snapshot.selectedIds,
      filters: { ...snapshot.filters },
      pursuits: snapshot.pursuits,
      saved: snapshot.saved,
    }
  },
  /** Amazenga / external orchestrators apply a completed turn without re-running Surface classifiers. */
  applyExternalTurn(input: {
    userText: string
    reply: string
    spec: SurfaceSpec
    provenanceNotes?: string[]
    selectedIds?: string[]
    filters?: Record<string, string>
    pursuits?: Pursuit[]
    saved?: SavedWorkspace[]
    lastBulkJobId?: string | null
    notice?: { tone: SurfaceNotice['tone']; message: string }
  }) {
    surfaceStore.checkpoint(snapshot.activeSpec?.title ?? 'Before ask')
    const userMsg: ChatMessage = {
      id: uid('m'),
      role: 'user',
      text: input.userText,
      at: new Date().toISOString(),
    }
    const avaMsg: ChatMessage = {
      id: uid('m'),
      role: 'ava',
      text: input.reply,
      at: new Date().toISOString(),
      spec: input.spec,
      provenanceNotes: input.provenanceNotes,
    }
    snapshot = {
      ...snapshot,
      busy: false,
      messages: [...snapshot.messages, userMsg, avaMsg],
      activeSpec: input.spec,
      selectedIds: input.selectedIds ?? snapshot.selectedIds,
      filters: { ...snapshot.filters, ...input.filters },
      lastBulkJobId: input.lastBulkJobId ?? snapshot.lastBulkJobId,
      bulkJobs: listBulkJobs(),
      pursuits: input.pursuits ?? snapshot.pursuits,
      saved: input.saved ?? snapshot.saved,
      nav:
        snapshot.nav === 'inspect' || snapshot.nav === 'studio'
          ? snapshot.nav
          : 'workspace',
    }
    emit()
    if (input.notice) surfaceStore.pushNotice(input.notice.tone, input.notice.message)
  },
}
