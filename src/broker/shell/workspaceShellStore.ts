/** Shell-level Menu | Filters | Ava state: tabs, filter registration, selection bus. */

export type ShellTab = 'menu' | 'filters' | 'ava'

export type FilterChipDef = {
  id: string
  label: string
  active: boolean
  /** Punch / toggle this chip. */
  onPunch: () => void
}

export type WorkspaceFilterRegistration = {
  deskId: string
  title: string
  /** Short hint under the title (e.g. Workboard · Trix). */
  subtitle?: string
  chips: FilterChipDef[]
  clearAll?: () => void
  activeCount: number
}

export type WorkspaceSelection = {
  type: 'claims' | 'work' | 'customers' | 'renewals' | 'policies' | 'none'
  ids: string[]
  label: string
  /** Optional route to open when Ava says Show in workspace. */
  workspacePath?: string
}

type ShellState = {
  tab: ShellTab
  width: number
  collapsed: boolean
  filters: WorkspaceFilterRegistration | null
  selection: WorkspaceSelection
}

const TAB_KEY = 'bc.shell.tab'
const WIDTH_KEY = 'bc.shell.width'
const COLLAPSED_KEY = 'bc.nav.collapsed'

const DEFAULT_WIDTH = 320
const MIN_WIDTH = 260
const MAX_WIDTH = 480

function readTab(): ShellTab {
  try {
    const v = localStorage.getItem(TAB_KEY)
    if (v === 'menu' || v === 'filters' || v === 'ava') return v
  } catch {
    /* ignore */
  }
  return 'menu'
}

function readWidth(): number {
  try {
    const n = Number(localStorage.getItem(WIDTH_KEY))
    if (Number.isFinite(n) && n >= MIN_WIDTH && n <= MAX_WIDTH) return n
  } catch {
    /* ignore */
  }
  return DEFAULT_WIDTH
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) !== '0'
  } catch {
    return true
  }
}

let state: ShellState = {
  tab: readTab(),
  width: readWidth(),
  collapsed: readCollapsed(),
  filters: null,
  selection: { type: 'none', ids: [], label: 'Nothing selected' },
}

const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function getShellState(): ShellState {
  return state
}

export function subscribeShell(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setShellTab(tab: ShellTab) {
  state = { ...state, tab, collapsed: false }
  try {
    localStorage.setItem(TAB_KEY, tab)
    localStorage.setItem(COLLAPSED_KEY, '0')
  } catch {
    /* ignore */
  }
  emit()
}

export function setShellCollapsed(collapsed: boolean) {
  state = { ...state, collapsed }
  try {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0')
  } catch {
    /* ignore */
  }
  emit()
}

export function setShellWidth(width: number) {
  const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)))
  state = { ...state, width: next, collapsed: false }
  try {
    localStorage.setItem(WIDTH_KEY, String(next))
    localStorage.setItem(COLLAPSED_KEY, '0')
  } catch {
    /* ignore */
  }
  emit()
}

export function registerWorkspaceFilters(reg: WorkspaceFilterRegistration | null) {
  state = { ...state, filters: reg }
  emit()
}

export function setWorkspaceSelection(selection: WorkspaceSelection) {
  state = { ...state, selection }
  emit()
}

export function clearWorkspaceSelection() {
  state = { ...state, selection: { type: 'none', ids: [], label: 'Nothing selected' } }
  emit()
}

export const SHELL_WIDTH = { DEFAULT: DEFAULT_WIDTH, MIN: MIN_WIDTH, MAX: MAX_WIDTH }
