import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

export type WorkingOnItem = {
  entityType: string
  id: string
  label: string
}

export type WorkingOnState =
  | { kind: 'none' }
  | { kind: 'item'; item: WorkingOnItem }
  | { kind: 'selection'; items: WorkingOnItem[]; entityType: string }
  | { kind: 'collection'; collectionId: string; name: string; count: number; entityType: string }
  | { kind: 'job'; jobId: string; title: string }

type WorkingOnApi = {
  state: WorkingOnState
  setItem: (item: WorkingOnItem) => void
  setSelection: (items: WorkingOnItem[], entityType: string) => void
  setCollection: (collectionId: string, name: string, count: number, entityType: string) => void
  setJob: (jobId: string, title: string) => void
  clear: () => void
  banner: string
}

const WorkingOnContext = createContext<WorkingOnApi | null>(null)

export function WorkingOnProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorkingOnState>({ kind: 'none' })

  const setItem = useCallback((item: WorkingOnItem) => setState({ kind: 'item', item }), [])
  const setSelection = useCallback(
    (items: WorkingOnItem[], entityType: string) =>
      setState(items.length ? { kind: 'selection', items, entityType } : { kind: 'none' }),
    [],
  )
  const setCollection = useCallback(
    (collectionId: string, name: string, count: number, entityType: string) =>
      setState({ kind: 'collection', collectionId, name, count, entityType }),
    [],
  )
  const setJob = useCallback((jobId: string, title: string) => setState({ kind: 'job', jobId, title }), [])
  const clear = useCallback(() => setState({ kind: 'none' }), [])

  const banner = useMemo(() => {
    switch (state.kind) {
      case 'none':
        return 'Working on: nothing selected'
      case 'item':
        return `Working on: ${state.item.label}`
      case 'selection':
        return `Working on: ${state.items.length} selected`
      case 'collection':
        return `Working on: ${state.name} (${state.count})`
      case 'job':
        return `Working on: job · ${state.title}`
      default:
        return 'Working on'
    }
  }, [state])

  const value = useMemo(
    () => ({ state, setItem, setSelection, setCollection, setJob, clear, banner }),
    [state, setItem, setSelection, setCollection, setJob, clear, banner],
  )

  return <WorkingOnContext.Provider value={value}>{children}</WorkingOnContext.Provider>
}

export function useWorkingOn() {
  const ctx = useContext(WorkingOnContext)
  if (!ctx) throw new Error('useWorkingOn must be used within WorkingOnProvider')
  return ctx
}
