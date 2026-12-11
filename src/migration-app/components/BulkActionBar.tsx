import { actionsForScope, type ActionKey } from '../config/actionMatrix'

type Props = {
  selectedCount: number
  allowed: ActionKey[]
  onAction: (key: ActionKey) => void
  onClear: () => void
  processLabel?: string
}

export function BulkActionBar({ selectedCount, allowed, onAction, onClear, processLabel }: Props) {
  if (selectedCount <= 0) return null
  const actions = actionsForScope('bulk').filter((a) => allowed.includes(a.key))
  return (
    <div className="mig-bulk-bar" role="toolbar" aria-label="Bulk actions">
      <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{selectedCount} selected</span>
      {actions.map((a) => (
        <button key={a.key} type="button" className="mig-btn" onClick={() => onAction(a.key)}>
          {a.key === 'run_process' && processLabel ? processLabel : a.label}
        </button>
      ))}
      <button type="button" className="mig-btn ghost" onClick={onClear}>
        Clear
      </button>
    </div>
  )
}
