import { useCallback, useEffect, useSyncExternalStore } from 'react'
import {
  clearWorkspaceSelection,
  getShellState,
  registerWorkspaceFilters,
  setShellCollapsed,
  setShellTab,
  setShellWidth,
  setWorkspaceSelection,
  subscribeShell,
  type ShellTab,
  type WorkspaceFilterRegistration,
  type WorkspaceSelection,
} from './workspaceShellStore'

export function useWorkspaceShell() {
  const snap = useSyncExternalStore(subscribeShell, getShellState, getShellState)
  return {
    tab: snap.tab,
    width: snap.width,
    collapsed: snap.collapsed,
    filters: snap.filters,
    selection: snap.selection,
    setTab: setShellTab,
    setCollapsed: setShellCollapsed,
    setWidth: setShellWidth,
    setSelection: setWorkspaceSelection,
    clearSelection: clearWorkspaceSelection,
  }
}

/** Register filter chips for the current desk; clears on unmount. */
export function useRegisterWorkspaceFilters(reg: WorkspaceFilterRegistration | null) {
  useEffect(() => {
    registerWorkspaceFilters(reg)
    return () => {
      const current = getShellState().filters
      if (current && reg && current.deskId === reg.deskId) {
        registerWorkspaceFilters(null)
      }
    }
  }, [reg])
}

/** Publish multi-select / focus selection into Ava's Working on banner. */
export function usePublishWorkspaceSelection(selection: WorkspaceSelection | null) {
  useEffect(() => {
    if (!selection || selection.type === 'none' || selection.ids.length === 0) {
      clearWorkspaceSelection()
      return () => clearWorkspaceSelection()
    }
    setWorkspaceSelection(selection)
    return () => {
      const cur = getShellState().selection
      if (cur.type === selection.type && cur.ids.join() === selection.ids.join()) {
        clearWorkspaceSelection()
      }
    }
  }, [selection])
}

export function useOpenShellTab() {
  return useCallback((tab: ShellTab) => setShellTab(tab), [])
}
