import { surfaceStore } from '../../surface/engine/surfaceStore'
import type { SurfaceLayoutMode, SurfacePaletteId, SurfaceDensity } from '../../surface/themes/palettes'
import { normalizeDensity } from '../../surface/themes/palettes'
import { DEMO_CUSTOMERS, DEMO_POLICIES } from '../../surface/services/demoData'
import { AMAZENGA_DESK_TEMPLATES } from '../data/deskTemplates'
import { buildWorkspaceContext, resolveDeixis } from './buildContext'
import { runAmazengaTurn } from '../services/amazengaTurn'
import type {
  AmazengaChrome,
  AmazengaNav,
  AmazengaSnapshotExtras,
  AudienceMode,
  DeskInstance,
  EntityRef,
  RhythmMode,
  TrayInclusion,
  TrayItem,
  WorkspaceContextPayload,
} from '../types'

const STORAGE_KEY = 'bcovered_amazenga_v2'
const STORAGE_KEY_LEGACY = 'bcovered_amazenga_v1'

type Listener = () => void

/** Per Broker/Customer sub-role: presentation + transactional items (one developer, many sub-roles). */
type AudienceSlot = {
  nav: AmazengaNav
  currentRecords: EntityRef[]
  recentRecords: EntityRef[]
  tray: TrayItem[]
  deskInstances: DeskInstance[]
  history: AmazengaSnapshotExtras['history']
  workspaceId: string
  conversationId: string
  surface: ReturnType<typeof surfaceStore.captureAudienceSession>
}

type PersistedV2 = {
  version: 2
  chrome: AmazengaChrome
  slots: Record<AudienceMode, AudienceSlot>
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

function defaultChrome(): AmazengaChrome {
  return {
    railWidthPx: 320,
    railSide: 'left',
    trayCollapsed: true,
    audienceMode: 'broker',
    rhythmMode: 'manual',
    layoutLocked: false,
    autoAdapt: false,
    activeComparisonRef: null,
    proposedLayout: null,
  }
}

function emptySlot(audience: AudienceMode): AudienceSlot {
  return {
    nav: 'my_day',
    currentRecords: [],
    recentRecords: [],
    tray: [],
    deskInstances: [],
    history: [],
    workspaceId: uid(`ws-${audience}`),
    conversationId: uid(`conv-${audience}`),
    surface: {
      messages: [],
      activeSpec: null,
      selectedIds: [],
      filters: {},
      pursuits: [],
      saved: [],
    },
  }
}

function captureActiveSlot(): AudienceSlot {
  return {
    nav: extras.nav,
    currentRecords: [...extras.currentRecords],
    recentRecords: [...extras.recentRecords],
    tray: [...extras.tray],
    deskInstances: [...extras.deskInstances],
    history: extras.history.slice(0, 30),
    workspaceId: extras.workspaceId,
    conversationId: extras.conversationId,
    surface: surfaceStore.captureAudienceSession(),
  }
}

function applySlot(slot: AudienceSlot) {
  extras = {
    ...extras,
    nav: slot.nav,
    currentRecords: [...slot.currentRecords],
    recentRecords: [...slot.recentRecords],
    tray: [...slot.tray],
    deskInstances: [...slot.deskInstances],
    history: [...slot.history],
    workspaceId: slot.workspaceId,
    conversationId: slot.conversationId,
  }
  surfaceStore.hydrateAudienceSession(slot.surface)
}

function loadPersisted(): { chrome: AmazengaChrome; slots: Record<AudienceMode, AudienceSlot> } {
  const slots: Record<AudienceMode, AudienceSlot> = {
    broker: emptySlot('broker'),
    customer: emptySlot('customer'),
  }
  let chrome = defaultChrome()
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(STORAGE_KEY_LEGACY)
    if (!raw) return { chrome, slots }
    const parsed = JSON.parse(raw) as PersistedV2 & Partial<AmazengaSnapshotExtras> & { version?: number }
    if (parsed.version === 2 && parsed.slots) {
      chrome = { ...defaultChrome(), ...parsed.chrome }
      slots.broker = { ...emptySlot('broker'), ...parsed.slots.broker, surface: { ...emptySlot('broker').surface, ...parsed.slots.broker?.surface } }
      slots.customer = {
        ...emptySlot('customer'),
        ...parsed.slots.customer,
        surface: { ...emptySlot('customer').surface, ...parsed.slots.customer?.surface },
      }
      return { chrome, slots }
    }
    // Migrate flat v1 → broker slot (developer was mostly in broker before Customer toggle).
    chrome = { ...defaultChrome(), ...(parsed.chrome ?? {}) }
    slots.broker = {
      ...emptySlot('broker'),
      nav: (parsed.nav as AmazengaNav) ?? 'my_day',
      currentRecords: parsed.currentRecords ?? [],
      recentRecords: parsed.recentRecords ?? [],
      tray: parsed.tray ?? [],
      deskInstances: parsed.deskInstances ?? [],
      history: parsed.history ?? [],
      workspaceId: parsed.workspaceId ?? uid('ws-broker'),
      conversationId: parsed.conversationId ?? uid('conv-broker'),
      surface: surfaceStore.captureAudienceSession(),
    }
  } catch {
    /* fresh */
  }
  return { chrome, slots }
}

const boot = loadPersisted()
let audienceSlots = boot.slots

let extras: AmazengaSnapshotExtras = {
  chrome: boot.chrome,
  nav: audienceSlots[boot.chrome.audienceMode]?.nav ?? 'my_day',
  currentRecords: audienceSlots[boot.chrome.audienceMode]?.currentRecords ?? [],
  recentRecords: audienceSlots[boot.chrome.audienceMode]?.recentRecords ?? [],
  tray: audienceSlots[boot.chrome.audienceMode]?.tray ?? [],
  deskTemplates: AMAZENGA_DESK_TEMPLATES,
  deskInstances: audienceSlots[boot.chrome.audienceMode]?.deskInstances ?? [],
  history: audienceSlots[boot.chrome.audienceMode]?.history ?? [],
  workspaceId: audienceSlots[boot.chrome.audienceMode]?.workspaceId ?? uid('ws'),
  conversationId: audienceSlots[boot.chrome.audienceMode]?.conversationId ?? uid('conv'),
}

// Hydrate surface for the active sub-role on boot
{
  const slot = audienceSlots[extras.chrome.audienceMode] ?? emptySlot(extras.chrome.audienceMode)
  if (slot.surface?.messages?.length || slot.surface?.activeSpec) {
    surfaceStore.hydrateAudienceSession(slot.surface)
  }
}

const listeners = new Set<Listener>()

function emit() {
  // Always checkpoint the active sub-role before writing — one developer, many roles.
  const mode = extras.chrome.audienceMode
  audienceSlots = { ...audienceSlots, [mode]: captureActiveSlot() }
  try {
    const payload: PersistedV2 = {
      version: 2,
      chrome: extras.chrome,
      slots: audienceSlots,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    /* quota */
  }
  listeners.forEach((l) => l())
}

function pushRecent(record: EntityRef) {
  const without = extras.recentRecords.filter((r) => !(r.entityType === record.entityType && r.id === record.id))
  extras = {
    ...extras,
    recentRecords: [{ ...record }, ...without].slice(0, 24),
  }
}

export type AmazengaSnapshot = AmazengaSnapshotExtras & {
  surface: ReturnType<typeof surfaceStore.getSnapshot>
  context: WorkspaceContextPayload
}

function buildSnapshot(): AmazengaSnapshot {
  const surface = surfaceStore.getSnapshot()
  const context = buildWorkspaceContext({
    role: surface.role,
    environment: surface.environment,
    audienceMode: extras.chrome.audienceMode,
    chrome: extras.chrome,
    workspaceId: extras.workspaceId,
    conversationId: extras.conversationId,
    currentRecords: extras.currentRecords,
    recentRecords: extras.recentRecords,
    selectedIds: surface.selectedIds,
    filters: surface.filters,
    activeSpec: surface.activeSpec,
    tray: extras.tray,
    pursuits: surface.pursuits.map((p) => ({ id: p.id, title: p.title, status: p.status })),
  })
  return { ...extras, surface, context }
}

let cached = buildSnapshot()

function refresh() {
  cached = buildSnapshot()
  emit()
}

surfaceStore.subscribe(() => {
  // Keep the active sub-role slot warm whenever Ava conversation / board changes.
  const mode = extras.chrome.audienceMode
  audienceSlots = { ...audienceSlots, [mode]: captureActiveSlot() }
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 2, chrome: extras.chrome, slots: audienceSlots } satisfies PersistedV2),
    )
  } catch {
    /* quota */
  }
  cached = buildSnapshot()
  listeners.forEach((l) => l())
})

export const amazengaStore = {
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot(): AmazengaSnapshot {
    return cached
  },
  getContext(): WorkspaceContextPayload {
    return buildSnapshot().context
  },
  setNav(nav: AmazengaNav) {
    extras = { ...extras, nav }
    refresh()
  },
  setChrome(patch: Partial<AmazengaChrome>) {
    if (extras.chrome.layoutLocked && (patch.rhythmMode || patch.proposedLayout)) {
      // allow explicit unlock only
      if (patch.layoutLocked === false) {
        extras = { ...extras, chrome: { ...extras.chrome, ...patch } }
        refresh()
      }
      return
    }
    extras = { ...extras, chrome: { ...extras.chrome, ...patch } }
    refresh()
  },
  setAudience(audienceMode: AudienceMode) {
    const prev = extras.chrome.audienceMode
    if (prev === audienceMode) {
      surfaceStore.pushNotice('info', `Already in ${audienceMode} sub-role`)
      return
    }
    // Persist outgoing sub-role (state + tray + Current + conversation)
    audienceSlots = { ...audienceSlots, [prev]: captureActiveSlot() }
    const nextSlot = audienceSlots[audienceMode] ?? emptySlot(audienceMode)
    extras = {
      ...extras,
      chrome: { ...extras.chrome, audienceMode },
    }
    applySlot(nextSlot)
    // If this sub-role has no board yet, open its My Day
    if (!nextSlot.surface.activeSpec) {
      surfaceStore.showMyDay(audienceMode)
      extras = { ...extras, nav: 'my_day' }
    }
    refresh()
    surfaceStore.pushNotice(
      'success',
      audienceMode === 'broker'
        ? 'Broker sub-role restored · Current, tray and desks auto-saved per role'
        : 'Customer sub-role restored · Current, tray and desks auto-saved per role',
    )
  },
  /** Explicit save of the active sub-role profile (also runs on every change via emit). */
  saveActiveSubRoleProfile() {
    const mode = extras.chrome.audienceMode
    audienceSlots = { ...audienceSlots, [mode]: captureActiveSlot() }
    const title = `${mode === 'broker' ? 'Broker' : 'Customer'} · ${new Date().toLocaleString()}`
    const surface = surfaceStore.getSnapshot()
    const instance: DeskInstance = {
      id: uid('desk'),
      title,
      createdAt: new Date().toISOString(),
      prefs: {
        layout: surface.prefs.layout,
        theme: surface.prefs.theme,
        density: surface.prefs.density,
      },
      filters: { ...surface.filters },
      selectedIds: [...surface.selectedIds],
      currentRecords: [...extras.currentRecords],
      trayItemIds: extras.tray.map((t) => t.id),
      conversationSnippet: surface.messages.filter((m) => m.role === 'user').slice(-1)[0]?.text,
      pursuitIds: surface.pursuits.filter((p) => p.status === 'active').map((p) => p.id),
      isTemplate: false,
    }
    extras = { ...extras, deskInstances: [instance, ...extras.deskInstances] }
    refresh()
    surfaceStore.pushNotice('success', `Saved ${mode} sub-role profile · Current, tray & desk`)
  },
  getSubRoleSummary() {
    return {
      active: extras.chrome.audienceMode,
      broker: {
        current: audienceSlots.broker?.currentRecords.length ?? 0,
        tray: audienceSlots.broker?.tray.length ?? 0,
        desks: audienceSlots.broker?.deskInstances.length ?? 0,
      },
      customer: {
        current: audienceSlots.customer?.currentRecords.length ?? 0,
        tray: audienceSlots.customer?.tray.length ?? 0,
        desks: audienceSlots.customer?.deskInstances.length ?? 0,
      },
    }
  },
  setRailWidth(railWidthPx: number) {
    amazengaStore.setChrome({ railWidthPx: Math.min(480, Math.max(260, railWidthPx)) })
  },
  toggleTray() {
    amazengaStore.setChrome({ trayCollapsed: !extras.chrome.trayCollapsed })
  },
  setRhythm(rhythmMode: RhythmMode) {
    if (extras.chrome.layoutLocked) {
      surfaceStore.pushNotice('warning', 'Layout locked — unlock to change rhythm')
      return
    }
    amazengaStore.setChrome({ rhythmMode })
    if (rhythmMode === 'awakening') {
      surfaceStore.setLayout('zen')
      surfaceStore.setDensity('zen')
      surfaceStore.setTheme('amazenga_zen')
      amazengaStore.setNav('my_day')
      surfaceStore.showMyDay(extras.chrome.audienceMode)
    } else if (rhythmMode === 'performance') {
      surfaceStore.setLayout('operations')
      surfaceStore.setDensity('compact')
    } else if (rhythmMode === 'focus') {
      surfaceStore.setLayout('focus')
      surfaceStore.setDensity('balanced')
    } else if (rhythmMode === 'reflection') {
      surfaceStore.setLayout('zen')
      surfaceStore.setDensity('spacious')
      amazengaStore.setNav('pursuits')
      surfaceStore.pushNotice('info', 'Growth opportunity scan: declining search and content gaps need approval')
    } else if (rhythmMode === 'preparation') {
      surfaceStore.setLayout('split')
      amazengaStore.setNav('my_day')
      surfaceStore.showMyDay(extras.chrome.audienceMode)
      surfaceStore.pushNotice('info', 'Growth Radar: review inbound enquiries and draft recommendations before publish')
    }
    surfaceStore.pushNotice('info', `Rhythm · ${rhythmMode}`)
  },
  lockLayout(locked = true) {
    amazengaStore.setChrome({ layoutLocked: locked })
  },
  setLayoutSafe(layout: SurfaceLayoutMode) {
    if (extras.chrome.layoutLocked) {
      surfaceStore.pushNotice('warning', 'Layout locked')
      return
    }
    if (layout === 'auto') {
      const proposed: SurfaceLayoutMode =
        extras.nav === 'quotes' ? 'split' : extras.nav === 'policies' ? 'operations' : 'executive'
      amazengaStore.setChrome({ proposedLayout: proposed })
      surfaceStore.pushNotice('info', `Ava proposes ${proposed} — confirm to apply`)
      return
    }
    surfaceStore.setLayout(layout)
    amazengaStore.pushHistory(`Layout · ${layout}`)
  },
  confirmProposedLayout() {
    const proposed = extras.chrome.proposedLayout
    if (!proposed) return
    amazengaStore.setChrome({ proposedLayout: null })
    amazengaStore.setLayoutSafe(proposed === 'auto' ? 'split' : proposed)
  },
  setTheme(theme: SurfacePaletteId) {
    surfaceStore.setTheme(theme)
  },
  setDensity(density: SurfaceDensity) {
    surfaceStore.setDensity(normalizeDensity(density))
  },
  addCurrentRecord(record: EntityRef) {
    const without = extras.currentRecords.filter((r) => !(r.entityType === record.entityType && r.id === record.id))
    extras = { ...extras, currentRecords: [...without, { ...record }] }
    pushRecent(record)
    refresh()
  },
  removeCurrentRecord(entityType: string, id: string) {
    extras = {
      ...extras,
      currentRecords: extras.currentRecords.filter((r) => !(r.entityType === entityType && r.id === id)),
    }
    refresh()
  },
  clearCurrentRecords() {
    extras = { ...extras, currentRecords: [] }
    refresh()
  },
  pinRecent(entityType: string, id: string) {
    const rec = extras.recentRecords.find((r) => r.entityType === entityType && r.id === id)
    if (!rec) return
    amazengaStore.addCurrentRecord({ ...rec, pinned: true })
  },
  clearRecent() {
    extras = { ...extras, recentRecords: [] }
    refresh()
  },
  addTrayItem(item: Omit<TrayItem, 'id'> & { id?: string }) {
    const next: TrayItem = { id: item.id ?? uid('tray'), ...item }
    extras = {
      ...extras,
      tray: [next, ...extras.tray],
      chrome: { ...extras.chrome, trayCollapsed: false },
    }
    if (item.entityType && item.entityId) {
      pushRecent({
        entityType: item.entityType,
        id: item.entityId,
        label: item.label,
      })
    }
    refresh()
  },
  updateTrayInclusion(id: string, inclusion: TrayInclusion) {
    extras = {
      ...extras,
      tray: extras.tray.map((t) => (t.id === id ? { ...t, inclusion } : t)),
    }
    refresh()
  },
  removeTrayItem(id: string) {
    extras = { ...extras, tray: extras.tray.filter((t) => t.id !== id) }
    refresh()
  },
  addSelectionToTray() {
    const surface = surfaceStore.getSnapshot()
    const rows = DEMO_CUSTOMERS.filter((c) => surface.selectedIds.includes(c.id))
    rows.forEach((c) => {
      amazengaStore.addTrayItem({
        objectKind: 'record',
        inclusion: 'analysis',
        label: c.name,
        entityType: 'person',
        entityId: c.id,
      })
    })
    if (!rows.length) {
      surface.selectedIds.forEach((id) => {
        amazengaStore.addTrayItem({
          objectKind: 'record',
          inclusion: 'analysis',
          label: id,
          entityType: 'record',
          entityId: id,
        })
      })
    }
  },
  openQuotesDesk() {
    amazengaStore.applyDeskTemplate('desk-quotes')
  },
  openPoliciesDesk() {
    amazengaStore.applyDeskTemplate('desk-policies')
  },
  applyDeskTemplate(templateId: string) {
    const t = AMAZENGA_DESK_TEMPLATES.find((d) => d.id === templateId)
    if (!t) return
    if (!t.audience.includes(extras.chrome.audienceMode) && extras.chrome.audienceMode === 'customer' && !t.audience.includes('customer')) {
      surfaceStore.pushNotice('warning', 'Desk not available in customer view')
      return
    }
    amazengaStore.pushHistory(`Before desk · ${t.title}`)
    surfaceStore.setLayout(t.layout)
    surfaceStore.setTheme(t.theme)
    surfaceStore.setDensity(normalizeDensity(t.density))
    amazengaStore.setNav(t.defaultNav)
    if (t.preferredUtterance) {
      void amazengaStore.submit(t.preferredUtterance)
    }
    surfaceStore.pushNotice('success', `Desk · ${t.title}`)
  },
  saveDeskInstance(title: string) {
    const surface = surfaceStore.getSnapshot()
    const instance: DeskInstance = {
      id: uid('desk'),
      title,
      createdAt: new Date().toISOString(),
      prefs: {
        layout: surface.prefs.layout,
        theme: surface.prefs.theme,
        density: surface.prefs.density,
      },
      filters: { ...surface.filters },
      selectedIds: [...surface.selectedIds],
      currentRecords: [...extras.currentRecords],
      trayItemIds: extras.tray.map((t) => t.id),
      conversationSnippet: surface.messages.filter((m) => m.role === 'user').slice(-1)[0]?.text,
      pursuitIds: surface.pursuits.filter((p) => p.status === 'active').map((p) => p.id),
      isTemplate: false,
    }
    extras = { ...extras, deskInstances: [instance, ...extras.deskInstances] }
    refresh()
    surfaceStore.pushNotice('success', `Saved desk · ${title}`)
  },
  reopenDeskInstance(id: string) {
    const d = extras.deskInstances.find((x) => x.id === id)
    if (!d) return
    surfaceStore.setLayout(d.prefs.layout)
    surfaceStore.setTheme(d.prefs.theme)
    surfaceStore.setDensity(normalizeDensity(d.prefs.density))
    surfaceStore.setSelectedIds(d.selectedIds)
    extras = { ...extras, currentRecords: [...d.currentRecords], nav: 'workspace' }
    refresh()
    surfaceStore.pushNotice('info', `Restored desk · ${d.title}`)
  },
  pushHistory(title: string) {
    const surface = surfaceStore.getSnapshot()
    extras = {
      ...extras,
      history: [
        {
          id: uid('hist'),
          title,
          at: new Date().toISOString(),
          spec: surface.activeSpec,
          chrome: { ...extras.chrome },
        },
        ...extras.history,
      ].slice(0, 30),
    }
    refresh()
  },
  restoreHistory(id: string) {
    const h = extras.history.find((x) => x.id === id)
    if (!h) return
    extras = { ...extras, chrome: { ...h.chrome } }
    // restore presentation only — not business transactions
    refresh()
    surfaceStore.pushNotice('info', `Restored presentation · ${h.title}`)
  },
  expandPolicyRecord(customerId: string) {
    const customer = DEMO_CUSTOMERS.find((c) => c.id === customerId)
    const policies = DEMO_POLICIES.filter((p) => p.customerId === customerId)
    if (customer) {
      amazengaStore.addCurrentRecord({
        entityType: 'person',
        id: customer.id,
        label: customer.name,
        dataRef: `customer:${customer.id}`,
      })
    }
    policies.forEach((p) => {
      amazengaStore.addCurrentRecord({
        entityType: 'policy',
        id: p.id,
        label: `${p.product} · ${p.customerName}`,
        dataRef: `policy:${p.id}`,
      })
    })
  },
  async submit(text?: string) {
    const utter = (text ?? surfaceStore.getSnapshot().composer).trim()
    if (!utter || surfaceStore.getSnapshot().busy) return
    surfaceStore.setComposer('')
    const lower = utter.toLowerCase()
    if (
      /save (my )?profile|save (this )?sub[- ]?role|checkpoint (sub[- ]?role|profile)/i.test(lower)
    ) {
      amazengaStore.saveActiveSubRoleProfile()
      return
    }
    const ctx = amazengaStore.getContext()
    const deixis = resolveDeixis(utter, ctx)
    const result = await runAmazengaTurn({
      text: utter,
      context: ctx,
      deixis,
    })
    await result.apply()
    if (result.activeComparisonRef) {
      amazengaStore.setChrome({ activeComparisonRef: result.activeComparisonRef })
    }
    if (result.promoteRecords?.length) {
      result.promoteRecords.forEach((r) => amazengaStore.addCurrentRecord(r))
    }
    if (result.trayAdds?.length) {
      result.trayAdds.forEach((t) => amazengaStore.addTrayItem(t))
    }
    if (lower.includes('save') && lower.includes('desk')) {
      amazengaStore.saveDeskInstance(utter.replace(/^save (this )?as /i, '').replace(/\.$/, '') || 'Saved desk')
    }
    refresh()
  },
}
