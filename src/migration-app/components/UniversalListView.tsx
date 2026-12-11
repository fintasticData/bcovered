import { useMemo, useState } from 'react'
import { getEntityConfig } from '../config/entityConfig'
import type { ActionKey } from '../config/actionMatrix'
import { BulkActionBar } from './BulkActionBar'

export type ListRow = {
  id: string
  label: string
  subtitle?: string
  value?: string | number
  meta?: Record<string, unknown>
}

type Props = {
  entityType: string
  rows: ListRow[]
  title?: string
  metrics?: Array<{ label: string; value: string | number }>
  selectedIds: string[]
  onSelectedIdsChange: (ids: string[]) => void
  onOpenItem: (row: ListRow) => void
  onBulkAction: (action: ActionKey, rows: ListRow[]) => void
  emptyMessage?: string
}

export function UniversalListView({
  entityType,
  rows,
  title,
  metrics,
  selectedIds,
  onSelectedIdsChange,
  onOpenItem,
  onBulkAction,
  emptyMessage,
}: Props) {
  const cfg = getEntityConfig(entityType)
  const [q, setQ] = useState('')
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter(
      (r) =>
        r.label.toLowerCase().includes(needle) ||
        (r.subtitle ?? '').toLowerCase().includes(needle),
    )
  }, [rows, q])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const selectedRows = filtered.filter((r) => selectedSet.has(r.id))

  function toggle(id: string) {
    if (selectedSet.has(id)) onSelectedIdsChange(selectedIds.filter((x) => x !== id))
    else onSelectedIdsChange([...selectedIds, id])
  }

  function toggleAll() {
    if (selectedRows.length === filtered.length) onSelectedIdsChange([])
    else onSelectedIdsChange(filtered.map((r) => r.id))
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'end', marginBottom: 12 }}>
        <div>
          <h2 className="mig-heading" style={{ fontSize: '1.35rem' }}>
            {title ?? cfg.labelPlural}
          </h2>
          <p className="mig-muted">
            {filtered.length} {cfg.labelPlural.toLowerCase()}
            {metrics?.length ? ` · ${metrics.map((m) => `${m.label} ${m.value}`).join(' · ')}` : ''}
          </p>
        </div>
        <input
          aria-label="Search"
          placeholder="Search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{
            border: '1px solid var(--surface-border,#e2e5e9)',
            borderRadius: 6,
            padding: '0.4rem 0.6rem',
            fontSize: 13,
            minWidth: 160,
          }}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="mig-card mig-muted">{emptyMessage ?? `No ${cfg.labelPlural.toLowerCase()} yet.`}</div>
      ) : (
        <>
          <label className="mig-muted" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <input
              type="checkbox"
              checked={filtered.length > 0 && selectedRows.length === filtered.length}
              onChange={toggleAll}
            />
            Select all matching
          </label>
          <div className="mig-list">
            {filtered.map((row) => (
              <div
                key={row.id}
                className={`mig-list-row${selectedSet.has(row.id) ? ' selected' : ''}`}
                onClick={() => onOpenItem(row)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onOpenItem(row)
                }}
                role="button"
                tabIndex={0}
              >
                <input
                  type="checkbox"
                  checked={selectedSet.has(row.id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggle(row.id)}
                  aria-label={`Select ${row.label}`}
                />
                <div style={{ minWidth: 0 }}>
                  <div className="title">{row.label}</div>
                  {row.subtitle ? <div className="sub">{row.subtitle}</div> : null}
                </div>
                {row.value != null ? (
                  <span className="mig-badge">{typeof row.value === 'number' && row.value <= 1 ? `${Math.round(row.value * 100)}%` : String(row.value)}</span>
                ) : null}
              </div>
            ))}
          </div>
          <BulkActionBar
            selectedCount={selectedRows.length}
            allowed={cfg.defaultActions}
            processLabel="Run process"
            onClear={() => onSelectedIdsChange([])}
            onAction={(action) => onBulkAction(action, selectedRows)}
          />
        </>
      )}
    </div>
  )
}
