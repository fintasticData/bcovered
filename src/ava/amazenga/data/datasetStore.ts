import type { AzDataset } from './datasetTypes'

const KEY = 'bcovered_az_datasets_v1'

type Listener = () => void
const listeners = new Set<Listener>()

function load(): AzDataset[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as AzDataset[]
  } catch {
    /* empty */
  }
  return []
}

let datasets = load()
/** Cached snapshot for useSyncExternalStore — must be referentially stable between emits. */
let snapshot: AzDataset[] = datasets

function persist() {
  snapshot = datasets
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(KEY, JSON.stringify(datasets.slice(0, 40)))
  } catch {
    /* quota */
  }
  listeners.forEach((l) => l())
}

export const datasetStore = {
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  /** Stable reference for React external store — do not spread/copy here. */
  getSnapshot(): AzDataset[] {
    return snapshot
  },
  list(workspaceId?: string): AzDataset[] {
    if (!workspaceId) return snapshot
    return snapshot.filter((d) => d.workspaceId === workspaceId)
  },
  get(id: string): AzDataset | undefined {
    return datasets.find((d) => d.id === id)
  },
  upsert(dataset: AzDataset) {
    const without = datasets.filter((d) => d.id !== dataset.id)
    datasets = [dataset, ...without]
    persist()
  },
  confirmLink(id: string, entity: string) {
    const d = datasets.find((x) => x.id === id)
    if (!d) return
    d.linkedEntity = entity
    d.linkConfirmed = true
    persist()
  },
  remove(id: string) {
    datasets = datasets.filter((d) => d.id !== id)
    persist()
  },
}
