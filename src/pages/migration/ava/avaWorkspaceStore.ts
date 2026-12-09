import type { TurnContext } from '@/copilot/api'
import type { ThemeItemInput } from './services/themeCatalogue'
import type {
  ActiveRecordRef,
  AvaThreadState,
  DeskCaseRef,
  DeskOp,
  DeskTab,
  LayoutHistoryEntry,
  ObjectDescriptor,
  PendingActivity,
  PendingResultBind,
} from './types'
import { inferBoardScope, QUEUE_COMPONENTS } from './types'
import { persistDeskSession } from './services/viewDb'
import { DEMO_TENANT_ID, DEMO_USER_IDS } from './services/demoIds'

let persistIdentity: { tenantId: string; userId: string; category: 'sample' | 'live' } = {
  tenantId: DEMO_TENANT_ID,
  userId: DEMO_USER_IDS.leratoMolefe,
  category: 'sample',
}
let persistTimer: ReturnType<typeof setTimeout> | null = null

function scheduleDeskPersist() {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    void persistDeskSession({
      tenantId: persistIdentity.tenantId,
      userId: persistIdentity.userId,
      environment: state.environmentLabel,
      threadId,
      activeTabId: state.activeTabId,
      tabs: state.tabs,
      selected: state.selected,
      sessionTemplateId: state.sessionTemplateId,
      category: persistIdentity.category,
    })
  }, 400)
}

type Listener = () => void

export type AvaWorkspaceSnapshot = {
  threadId: string
  state: AvaThreadState
  context: TurnContext
  draftThemes: ThemeItemInput[] | undefined
  lastThemeListIds: string[] | undefined
  chatCollapsed: boolean
  activityOpen: boolean
  queuedComposer: string | null
  popup: { title: string; body: string } | null
  /** Case-scoped notifications for late results when broker switched away. */
  caseNotices: Array<{ caseId: string; message: string; at: string }>
  pendingActivity: PendingActivity | null
}

const THREAD_PREFIX = 'bcovered_migration_ava_thread_v2:'
const DESK_PREFIX = 'bcovered_migration_ava_desk_v1:'

function emptyDeskFields(): Pick<
  AvaThreadState,
  'tabs' | 'activeTabId' | 'closedTabs' | 'layoutHistory' | 'pendingBinds' | 'sessionTemplateId' | 'environmentLabel'
> {
  return {
    tabs: [],
    activeTabId: null,
    closedTabs: [],
    layoutHistory: [],
    pendingBinds: [],
    sessionTemplateId: null,
    environmentLabel: 'Browser · Demo',
  }
}

function migrateThread(raw: AvaThreadState & Partial<AvaThreadState>): AvaThreadState {
  const objects = (raw.objects ?? []).map((o) => ({
    ...o,
    boardScope: o.boardScope ?? inferBoardScope(o),
    caseId: o.caseId ?? (inferBoardScope(o) === 'case' ? o.dataRef : null),
  }))
  const tabs = (raw.tabs ?? []).map((t) => {
    if (t.kind !== 'case') return t
    // Strip any queue object ids that leaked onto case tabs in earlier builds
    const objectIds = (t.objectIds ?? []).filter((id) => {
      const obj = objects.find((o) => o.instanceId === id)
      return obj ? inferBoardScope(obj) !== 'queue' : true
    })
    return { ...t, objectIds }
  })
  return {
    threadId: raw.threadId,
    objects,
    selected: raw.selected ?? null,
    displayedOrder: raw.displayedOrder ?? [],
    correlationIds: raw.correlationIds ?? [],
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
    tabs,
    activeTabId: raw.activeTabId ?? null,
    closedTabs: raw.closedTabs ?? [],
    layoutHistory: raw.layoutHistory ?? [],
    pendingBinds: raw.pendingBinds ?? [],
    sessionTemplateId: raw.sessionTemplateId ?? null,
    environmentLabel: raw.environmentLabel ?? 'Browser · Demo',
  }
}

function loadThread(id: string): AvaThreadState {
  try {
    const raw = localStorage.getItem(THREAD_PREFIX + id) ?? localStorage.getItem('bcovered_migration_ava_thread_v1:' + id)
    if (raw) return migrateThread(JSON.parse(raw) as AvaThreadState)
  } catch {
    /* fresh */
  }
  return {
    threadId: id,
    objects: [],
    selected: null,
    displayedOrder: [],
    correlationIds: [],
    updatedAt: new Date().toISOString(),
    ...emptyDeskFields(),
  }
}

function saveThread(next: AvaThreadState) {
  try {
    localStorage.setItem(THREAD_PREFIX + next.threadId, JSON.stringify(next))
    localStorage.setItem(DESK_PREFIX + 'last_thread', next.threadId)
  } catch {
    /* ignore */
  }
}

function newTab(partial: Omit<DeskTab, 'id' | 'createdAt' | 'updatedAt' | 'objectIds' | 'pinned' | 'uiState'> & Partial<DeskTab>): DeskTab {
  const now = new Date().toISOString()
  return {
    id: partial.id ?? crypto.randomUUID(),
    title: partial.title,
    kind: partial.kind,
    caseRef: partial.caseRef ?? null,
    pinned: partial.pinned ?? false,
    uiState: partial.uiState ?? {},
    objectIds: partial.objectIds ?? [],
    createdAt: now,
    updatedAt: now,
  }
}

let threadId: string = crypto.randomUUID()
let state: AvaThreadState = loadThread(threadId)
let context: TurnContext = {}
let draftThemes: ThemeItemInput[] | undefined
let lastThemeListIds: string[] | undefined
let chatCollapsed = false
let activityOpen = false
let queuedComposer: string | null = null
let popup: { title: string; body: string } | null = null
let caseNotices: Array<{ caseId: string; message: string; at: string }> = []
let pendingActivity: PendingActivity | null = null
const listeners = new Set<Listener>()

let snapshot: AvaWorkspaceSnapshot = {
  threadId,
  state,
  context,
  draftThemes,
  lastThemeListIds,
  chatCollapsed,
  activityOpen,
  queuedComposer,
  popup,
  caseNotices,
  pendingActivity,
}

function refreshSnapshot() {
  snapshot = {
    threadId,
    state,
    context,
    draftThemes,
    lastThemeListIds,
    chatCollapsed,
    activityOpen,
    queuedComposer,
    popup,
    caseNotices,
    pendingActivity,
  }
}

function emit() {
  refreshSnapshot()
  listeners.forEach((l) => l())
}

function persist() {
  saveThread(state)
}

function touch(next: AvaThreadState) {
  state = { ...next, updatedAt: new Date().toISOString() }
  persist()
  emit()
  // Persist open tabs / pin state for Demo users as well as signed-in brokers
  if (next.tabs.length || next.sessionTemplateId) scheduleDeskPersist()
}

function activeTab(): DeskTab | null {
  return state.tabs.find((t) => t.id === state.activeTabId) ?? null
}

function ensureMyDayTabIn(tabs: DeskTab[]): { tabs: DeskTab[]; myDayId: string } {
  const existing = tabs.find((t) => t.kind === 'my_day')
  if (existing) {
    const pinned = tabs.map((t) => (t.id === existing.id ? { ...t, pinned: true, title: 'My Day' } : t))
    const ordered = [pinned.find((t) => t.id === existing.id)!, ...pinned.filter((t) => t.id !== existing.id)]
    return { tabs: ordered, myDayId: existing.id }
  }
  const myDay = newTab({ title: 'My Day', kind: 'my_day', caseRef: null, pinned: true })
  return { tabs: [myDay, ...tabs], myDayId: myDay.id }
}

function applyDeskOp(op: DeskOp) {
  switch (op.type) {
    case 'ensure_my_day_tab': {
      const { tabs, myDayId } = ensureMyDayTabIn(state.tabs)
      touch({
        ...state,
        tabs,
        activeTabId: state.activeTabId && tabs.some((t) => t.id === state.activeTabId) ? state.activeTabId : myDayId,
      })
      return
    }
    case 'ensure_queue_tab': {
      const title = op.title ?? 'My call list'
      if (op.matchTitle) {
        const byTitle = state.tabs.find((t) => (t.kind === 'queue' || t.kind === 'split') && t.title === title)
        if (byTitle) {
          const tabs = state.tabs.map((t) =>
            t.id === byTitle.id
              ? {
                  ...t,
                  updatedAt: new Date().toISOString(),
                  uiState: op.refresh ? { ...t.uiState } : t.uiState,
                }
              : t,
          )
          touch({ ...state, tabs, activeTabId: byTitle.id })
          return
        }
        const tab = newTab({ title, kind: 'queue', caseRef: null })
        const withDay = ensureMyDayTabIn([...state.tabs, tab])
        touch({ ...state, tabs: withDay.tabs, activeTabId: tab.id })
        return
      }
      const existing = state.tabs.find((t) => t.kind === 'queue' || t.kind === 'split')
      if (existing) {
        const tabs = state.tabs.map((t) =>
          t.id === existing.id
            ? {
                ...t,
                title,
                updatedAt: new Date().toISOString(),
                uiState: op.refresh ? { ...t.uiState } : t.uiState,
              }
            : t,
        )
        touch({ ...state, tabs, activeTabId: existing.id })
        return
      }
      const tab = newTab({ title, kind: 'queue', caseRef: null })
      const withDay = ensureMyDayTabIn([...state.tabs, tab])
      touch({ ...state, tabs: withDay.tabs, activeTabId: tab.id })
      return
    }
    case 'patch_tab_ui': {
      const tabId = op.tabId ?? state.activeTabId
      if (!tabId) return
      touch({
        ...state,
        tabs: state.tabs.map((t) =>
          t.id === tabId ? { ...t, uiState: { ...t.uiState, ...op.uiState }, updatedAt: new Date().toISOString() } : t,
        ),
      })
      return
    }
    case 'open_or_focus_case': {
      if (!op.forceDuplicate) {
        const existing = state.tabs.find((t) => t.caseRef?.id === op.caseRef.id && (t.kind === 'case' || t.kind === 'split'))
        if (existing) {
          touch({
            ...state,
            activeTabId: existing.id,
            selected: {
              id: op.caseRef.id,
              label: op.caseRef.label,
              kind: op.caseRef.kind,
              dataRef: op.caseRef.dataRef,
            },
          })
          return
        }
      }
      const tab = newTab({
        title: op.title ?? op.caseRef.label,
        kind: 'case',
        caseRef: op.caseRef,
      })
      touch({
        ...state,
        tabs: [...state.tabs, tab],
        activeTabId: tab.id,
        selected: {
          id: op.caseRef.id,
          label: op.caseRef.label,
          kind: op.caseRef.kind,
          dataRef: op.caseRef.dataRef,
        },
      })
      return
    }
    case 'split_active': {
      const cur = activeTab()
      if (!cur) {
        const queue = newTab({ title: 'My call list', kind: 'split', caseRef: state.selected ? {
          id: state.selected.id,
          label: state.selected.label,
          kind: state.selected.kind,
          dataRef: state.selected.dataRef,
        } : null })
        touch({ ...state, tabs: [queue], activeTabId: queue.id })
        return
      }
      const tabs = state.tabs.map((t) =>
        t.id === cur.id
          ? {
              ...t,
              kind: 'split' as const,
              title: t.kind === 'queue' ? 'Call list · split' : `${t.title} · split`,
              caseRef: t.caseRef ?? (state.selected
                ? { id: state.selected.id, label: state.selected.label, kind: state.selected.kind, dataRef: state.selected.dataRef }
                : null),
              updatedAt: new Date().toISOString(),
            }
          : t,
      )
      touch({ ...state, tabs })
      return
    }
    case 'focus_tab': {
      if (!state.tabs.some((t) => t.id === op.tabId)) return
      touch({ ...state, activeTabId: op.tabId })
      return
    }
    case 'rename_tab': {
      touch({
        ...state,
        tabs: state.tabs.map((t) => (t.id === op.tabId ? { ...t, title: op.title, updatedAt: new Date().toISOString() } : t)),
      })
      return
    }
    case 'pin_tab': {
      touch({
        ...state,
        tabs: state.tabs.map((t) =>
          t.id === op.tabId ? { ...t, pinned: op.pinned ?? true, updatedAt: new Date().toISOString() } : t,
        ),
      })
      return
    }
    case 'close_tab': {
      const closing = state.tabs.find((t) => t.id === op.tabId)
      if (!closing || closing.kind === 'my_day') return
      const tabs = state.tabs.filter((t) => t.id !== op.tabId)
      const closedTabs = [closing, ...state.closedTabs].slice(0, 20)
      const activeTabId =
        state.activeTabId === op.tabId ? tabs.find((t) => t.kind === 'my_day')?.id ?? tabs[tabs.length - 1]?.id ?? null : state.activeTabId
      touch({ ...state, tabs, closedTabs, activeTabId })
      return
    }
    case 'restore_tab': {
      const restoring = state.closedTabs.find((t) => t.id === op.tabId)
      if (!restoring) return
      touch({
        ...state,
        tabs: [...state.tabs, { ...restoring, updatedAt: new Date().toISOString() }],
        closedTabs: state.closedTabs.filter((t) => t.id !== op.tabId),
        activeTabId: restoring.id,
      })
      return
    }
    case 'push_layout': {
      const entry: LayoutHistoryEntry = {
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        layout: op.layout,
        source: op.source ?? 'chat',
      }
      const layoutHistory = [entry, ...state.layoutHistory].slice(0, 30)
      const tabs = state.tabs.map((t) =>
        t.id === state.activeTabId ? { ...t, uiState: { ...t.uiState, layoutSnapshot: op.layout }, updatedAt: entry.at } : t,
      )
      touch({ ...state, layoutHistory, tabs })
      return
    }
    case 'undo_layout': {
      const [current, previous, ...rest] = state.layoutHistory
      if (!previous) return
      const layoutHistory = [previous, ...rest]
      const tabs = state.tabs.map((t) =>
        t.id === state.activeTabId
          ? { ...t, uiState: { ...t.uiState, layoutSnapshot: previous.layout }, updatedAt: new Date().toISOString() }
          : t,
      )
      touch({ ...state, layoutHistory, tabs })
      void current
      return
    }
    case 'stamp_request': {
      const bind: PendingResultBind = {
        correlationId: op.correlationId,
        caseId: op.caseId,
        tabId: op.tabId ?? state.activeTabId,
        recordId: op.recordId ?? null,
        createdAt: new Date().toISOString(),
      }
      touch({ ...state, pendingBinds: [bind, ...state.pendingBinds].slice(0, 40) })
      return
    }
    case 'attach_pending_result': {
      const bind = state.pendingBinds.find((b) => b.correlationId === op.correlationId)
      const caseId = bind?.caseId
      const selectedCaseId = state.selected?.id
      const objects = op.objects.map((o) => ({
        ...o,
        payload:
          typeof o.payload === 'object' && o.payload
            ? { ...(o.payload as object), boundCaseId: caseId }
            : o.payload,
      }))
      if (caseId && selectedCaseId && caseId !== selectedCaseId) {
        caseNotices = [
          { caseId, message: `Quote result ready for case ${caseId} — not applied to the current selection.`, at: new Date().toISOString() },
          ...caseNotices,
        ].slice(0, 10)
        const pendingBinds = state.pendingBinds.map((b) =>
          b.correlationId === op.correlationId ? { ...b, objects, notified: true } : b,
        )
        // Attach objects under originating case tab only
        const tabs = state.tabs.map((t) => {
          if (t.caseRef?.id !== caseId) return t
          const ids = [...objects.map((o) => o.instanceId), ...t.objectIds]
          return { ...t, objectIds: ids, updatedAt: new Date().toISOString() }
        })
        const merged = [...objects, ...state.objects.filter((o) => !objects.some((n) => n.instanceId === o.instanceId))].slice(0, 40)
        touch({ ...state, objects: merged, tabs, pendingBinds })
        emit()
        return
      }
      const merged = [...objects, ...state.objects.filter((o) => !objects.some((n) => n.instanceId === o.instanceId))].slice(0, 40)
      touch({
        ...state,
        objects: merged,
        pendingBinds: state.pendingBinds.map((b) =>
          b.correlationId === op.correlationId ? { ...b, objects, notified: true } : b,
        ),
      })
      return
    }
    case 'set_session_template': {
      touch({ ...state, sessionTemplateId: op.templateId })
      return
    }
    case 'set_environment': {
      touch({ ...state, environmentLabel: op.label })
      return
    }
    default:
      return
  }
}

export const avaWorkspaceStore = {
  subscribe(fn: Listener) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
  getSnapshot(): AvaWorkspaceSnapshot {
    return snapshot
  },
  setPersistIdentity(args: { tenantId: string; userId: string; category?: 'sample' | 'live' }) {
    persistIdentity = {
      tenantId: args.tenantId,
      userId: args.userId,
      category: args.category ?? 'sample',
    }
  },
  hydrateDeskSession(session: {
    tabs: DeskTab[]
    activeTabId: string | null
    selected?: ActiveRecordRef | null
    environment?: string
    sessionTemplateId?: string | null
  }) {
    const withDay = ensureMyDayTabIn(session.tabs)
    state = {
      ...state,
      tabs: withDay.tabs,
      activeTabId:
        session.activeTabId && withDay.tabs.some((t) => t.id === session.activeTabId)
          ? session.activeTabId
          : withDay.myDayId,
      selected: session.selected ?? state.selected,
      environmentLabel: session.environment ?? state.environmentLabel,
      sessionTemplateId: session.sessionTemplateId ?? state.sessionTemplateId,
      updatedAt: new Date().toISOString(),
    }
    persist()
    emit()
  },
  ensureMyDay() {
    applyDeskOp({ type: 'ensure_my_day_tab' })
  },
  resetForTests() {
    threadId = crypto.randomUUID()
    state = {
      threadId,
      objects: [],
      selected: null,
      displayedOrder: [],
      correlationIds: [],
      updatedAt: new Date().toISOString(),
      ...emptyDeskFields(),
    }
    context = {}
    draftThemes = undefined
    lastThemeListIds = undefined
    chatCollapsed = false
    activityOpen = false
    queuedComposer = null
    popup = null
    caseNotices = []
    pendingActivity = null
    emit()
  },
  newThread() {
    threadId = crypto.randomUUID()
    state = loadThread(threadId)
    context = {}
    draftThemes = undefined
    lastThemeListIds = undefined
    caseNotices = []
    pendingActivity = null
    const withDay = ensureMyDayTabIn(state.tabs)
    state = {
      ...state,
      tabs: withDay.tabs,
      activeTabId: withDay.myDayId,
    }
    persist()
    emit()
    return threadId
  },
  setPendingActivity(next: PendingActivity | null) {
    pendingActivity = next
    emit()
  },
  clearPendingActivity() {
    if (!pendingActivity) return
    pendingActivity = null
    emit()
  },
  openThread(id: string) {
    if (id === threadId) return
    threadId = id
    state = loadThread(id)
    emit()
  },
  setContext(ctx: TurnContext) {
    context = ctx
    emit()
  },
  setSelected(selected: ActiveRecordRef | null, opts?: { bindActiveCaseTab?: boolean }) {
    const bindCase = opts?.bindActiveCaseTab ?? false
    const tabs = state.tabs.map((t) => {
      if (t.id !== state.activeTabId) return t
      // Queue tab: remember selection only — never rewrite another case tab from here.
      if (t.kind === 'queue') {
        return { ...t, uiState: { ...t.uiState, selectedId: selected?.id ?? null }, updatedAt: new Date().toISOString() }
      }
      // Split: selecting a client refreshes the detail binding.
      if (t.kind === 'split' && selected) {
        return {
          ...t,
          caseRef: { id: selected.id, label: selected.label, kind: selected.kind, dataRef: selected.dataRef },
          title: t.title.includes('split') ? t.title : 'Call list · split',
          uiState: { ...t.uiState, selectedId: selected.id },
          updatedAt: new Date().toISOString(),
        }
      }
      // Case tab: only rebind when explicitly opening/selecting for this case (not stray grid clicks).
      if (t.kind === 'case' && bindCase && selected) {
        return {
          ...t,
          caseRef: { id: selected.id, label: selected.label, kind: selected.kind, dataRef: selected.dataRef },
          title: selected.label.split('·')[0]?.trim().split(/\s+/).pop()
            ? `${selected.label.split('·')[0]!.trim().split(/\s+/).pop()} renewal`
            : t.title,
          uiState: { ...t.uiState, selectedId: selected.id },
          updatedAt: new Date().toISOString(),
        }
      }
      return { ...t, uiState: { ...t.uiState, selectedId: selected?.id ?? t.uiState.selectedId }, updatedAt: new Date().toISOString() }
    })
    touch({ ...state, selected, tabs })
  },
  clearSelected() {
    this.setSelected(null)
  },
  upsertObjects(objects: ObjectDescriptor[], displayedOrder?: string[], correlationId?: string) {
    const normalised = objects.map((o) => ({
      ...o,
      boardScope: inferBoardScope(o),
      caseId: o.caseId ?? (inferBoardScope(o) === 'case' ? o.dataRef : null),
    }))
    const collapsingCompare = normalised.some((o) => o.component === 'broker_task_card')
    const prior = state.objects
      .filter((o) => !normalised.some((n) => n.instanceId === o.instanceId))
      .map((o) =>
        collapsingCompare && o.component === 'renewal_comparison'
          ? { ...o, payload: typeof o.payload === 'object' && o.payload ? { ...(o.payload as object), collapsed: true } : o.payload }
          : o,
      )
    const merged = [...normalised, ...prior].slice(0, 40)
    const active = activeTab()
    const tabs = state.tabs.map((t) => {
      const attachIds: string[] = []
      for (const o of normalised) {
        const scope = inferBoardScope(o)
        if (scope === 'queue' && (t.kind === 'queue' || t.kind === 'split')) {
          // Bind queue grids to the active queue/split tab when several exist.
          if (t.id === active?.id || (!active || (active.kind !== 'queue' && active.kind !== 'split'))) {
            attachIds.push(o.instanceId)
          }
        } else if (o.component === 'my_day_board' && t.kind === 'my_day') {
          attachIds.push(o.instanceId)
        } else if (scope === 'case') {
          const caseId = o.caseId ?? o.dataRef
          if (t.kind === 'case' && t.caseRef && (t.caseRef.id === caseId || t.caseRef.dataRef === caseId)) {
            attachIds.push(o.instanceId)
          } else if (t.kind === 'split' && (t.id === active?.id || t.caseRef?.id === caseId || t.caseRef?.dataRef === caseId)) {
            attachIds.push(o.instanceId)
          } else if (t.kind === 'case' && t.id === active?.id && t.caseRef && (t.caseRef.id === caseId || t.caseRef.dataRef === caseId)) {
            attachIds.push(o.instanceId)
          }
        } else if (scope === 'thread' && t.id === active?.id) {
          attachIds.push(o.instanceId)
        }
      }
      if (!attachIds.length) return t
      // Never keep queue grids on a pure case tab
      const nextIds = [...attachIds, ...t.objectIds].filter((id) => {
        if (t.kind !== 'case') return true
        const obj = merged.find((o) => o.instanceId === id)
        return obj ? inferBoardScope(obj) !== 'queue' : true
      })
      return { ...t, objectIds: [...new Set(nextIds)].slice(0, 40), updatedAt: new Date().toISOString() }
    })
    touch({
      ...state,
      objects: merged,
      tabs,
      displayedOrder: displayedOrder ?? state.displayedOrder,
      correlationIds: correlationId ? [correlationId, ...state.correlationIds].slice(0, 50) : state.correlationIds,
    })
  },
  applyDeskOps(ops: DeskOp[] | undefined) {
    if (!ops?.length) return
    for (const op of ops) applyDeskOp(op)
  },
  openOrFocusCase(caseRef: DeskCaseRef, title?: string, forceDuplicate?: boolean) {
    applyDeskOp({ type: 'open_or_focus_case', caseRef, title, forceDuplicate })
  },
  ensureQueueTab(title?: string, refresh?: boolean) {
    applyDeskOp({ type: 'ensure_queue_tab', title, refresh })
  },
  splitActive() {
    applyDeskOp({ type: 'split_active' })
  },
  focusTab(tabId: string) {
    applyDeskOp({ type: 'focus_tab', tabId })
  },
  closeTab(tabId: string) {
    applyDeskOp({ type: 'close_tab', tabId })
  },
  pinTab(tabId: string, pinned = true) {
    applyDeskOp({ type: 'pin_tab', tabId, pinned })
  },
  renameTab(tabId: string, title: string) {
    applyDeskOp({ type: 'rename_tab', tabId, title })
  },
  restoreTab(tabId: string) {
    applyDeskOp({ type: 'restore_tab', tabId })
  },
  pushLayout(layout: unknown, source: LayoutHistoryEntry['source'] = 'chat') {
    applyDeskOp({ type: 'push_layout', layout, source })
  },
  undoLayout() {
    applyDeskOp({ type: 'undo_layout' })
  },
  setDraftThemes(drafts: ThemeItemInput[] | undefined) {
    draftThemes = drafts
    emit()
  },
  setLastThemeListIds(ids: string[] | undefined) {
    lastThemeListIds = ids
    emit()
  },
  setChatCollapsed(v: boolean) {
    if (chatCollapsed === v) return
    chatCollapsed = v
    emit()
  },
  setActivityOpen(v: boolean) {
    if (activityOpen === v) return
    activityOpen = v
    emit()
  },
  queueComposer(text: string) {
    queuedComposer = text
    emit()
  },
  consumeQueuedComposer(): string | null {
    const t = queuedComposer
    if (!t) return null
    queuedComposer = null
    emit()
    return t
  },
  openPopup(title: string, body: string) {
    popup = { title, body }
    emit()
  },
  closePopup() {
    if (!popup) return
    popup = null
    emit()
  },
  dismissCaseNotice(caseId: string) {
    caseNotices = caseNotices.filter((n) => n.caseId !== caseId)
    emit()
  },
  objectsForActiveTab(): ObjectDescriptor[] {
    const tab = activeTab()
    if (!tab) return state.objects.filter((o) => inferBoardScope(o) === 'thread' || !QUEUE_COMPONENTS.includes(o.component))
    if (tab.kind === 'my_day') {
      return state.objects.filter((o) => o.component === 'my_day_board' || tab.objectIds.includes(o.instanceId))
    }
    if (tab.kind === 'queue') {
      // Prefer objects attached to this tab when multiple queues are open (Leads vs Renewals).
      const attached = state.objects.filter((o) => tab.objectIds.includes(o.instanceId))
      if (attached.length) return attached
      return state.objects.filter((o) => inferBoardScope(o) === 'queue')
    }
    if (tab.kind === 'split') {
      // Split canvas splits queue vs detail itself; return all relevant for this desk.
      return state.objects.filter((o) => {
        const scope = inferBoardScope(o)
        if (scope === 'queue' || scope === 'thread') return true
        if (scope === 'case' && tab.caseRef) {
          const caseId = o.caseId ?? o.dataRef
          return caseId === tab.caseRef.id || caseId === tab.caseRef.dataRef
        }
        return scope === 'case' && !tab.caseRef
      })
    }
    // Case tab: only this case's work — never the call list.
    if (!tab.caseRef) return []
    const caseId = tab.caseRef.id
    const dataRef = tab.caseRef.dataRef
    const idSet = new Set(tab.objectIds)
    return state.objects.filter((o) => {
      if (inferBoardScope(o) === 'queue') return false
      if (inferBoardScope(o) === 'thread') return idSet.has(o.instanceId)
      const oid = o.caseId ?? o.dataRef
      return oid === caseId || oid === dataRef || idSet.has(o.instanceId)
    })
  },
  queueObjects(): ObjectDescriptor[] {
    return state.objects.filter((o) => inferBoardScope(o) === 'queue')
  },
  caseObjects(caseRef: DeskCaseRef | null): ObjectDescriptor[] {
    if (!caseRef) return []
    return state.objects.filter((o) => {
      if (inferBoardScope(o) !== 'case') return false
      const oid = o.caseId ?? o.dataRef
      return oid === caseRef.id || oid === caseRef.dataRef
    })
  },
}
