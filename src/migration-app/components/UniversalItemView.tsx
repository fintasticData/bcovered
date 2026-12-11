import { Archive, Pencil, Plus, Share2 } from 'lucide-react'
import { getEntityConfig } from '../config/entityConfig'
import type { ActionKey } from '../config/actionMatrix'

export type ItemModel = {
  id: string
  entityType: string
  label: string
  subtitle?: string
  status?: string
  heroValue?: string
  heroCaption?: string
  fields?: Array<{ label: string; value: string }>
  related?: Array<{ entityType: string; label: string; id: string; caption?: string }>
  processes?: Array<{ capabilityKey: string; label: string }>
  avaPrompt?: string
}

type Props = {
  item: ItemModel
  onAction: (key: ActionKey) => void
  onProcess: (capabilityKey: string) => void
  onOpenRelated?: (entityType: string, id: string) => void
  onAskAva?: (prompt: string) => void
  onClose?: () => void
}

const QUICK: Array<{ key: ActionKey; label: string; Icon: typeof Plus }> = [
  { key: 'create', label: 'Add', Icon: Plus },
  { key: 'edit', label: 'Edit', Icon: Pencil },
  { key: 'share', label: 'Share', Icon: Share2 },
  { key: 'delete_archive', label: 'Archive', Icon: Archive },
]

export function UniversalItemView({ item, onAction, onProcess, onOpenRelated, onAskAva, onClose }: Props) {
  const cfg = getEntityConfig(item.entityType)
  const menu = [
    { label: 'Details', onClick: () => undefined },
    { label: 'Related records', onClick: () => undefined },
    { label: 'Documents', onClick: () => onAction('attach_documents') },
    { label: 'History', onClick: () => onAction('view_history') },
    { label: 'Processes', onClick: () => onAction('run_process') },
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
        <p className="mig-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.06em', fontSize: 11, margin: 0 }}>
          {cfg.label}
          {item.status ? ` · ${item.status}` : ''}
        </p>
        {onClose ? (
          <button type="button" className="mig-btn secondary" onClick={onClose} aria-label="Close">
            Close
          </button>
        ) : null}
      </div>

      <h2 className="mig-heading" style={{ fontSize: '1.55rem' }}>
        {item.label}
      </h2>
      {item.subtitle ? <p className="mig-muted" style={{ margin: '0 0 0.75rem' }}>{item.subtitle}</p> : null}

      {item.heroValue ? (
        <div className="mig-card" style={{ marginBottom: 12 }}>
          <div className="mig-heading" style={{ fontSize: '2rem', margin: 0 }}>
            {item.heroValue}
          </div>
          <p className="mig-muted" style={{ margin: '0.25rem 0 0' }}>
            {item.heroCaption ?? 'Primary value'}
          </p>
        </div>
      ) : null}

      <div className="mig-action-row">
        {QUICK.map(({ key, label, Icon }) => (
          <button key={key} type="button" className="mig-action-tile" onClick={() => onAction(key)}>
            <Icon className="ico" />
            {label}
          </button>
        ))}
      </div>

      <div className="mig-card" style={{ padding: 0, overflow: 'hidden' }}>
        {menu.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={m.onClick}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              padding: '0.9rem 1rem',
              border: 'none',
              borderBottom: '1px solid var(--surface-border,#e2e5e9)',
              background: '#fff',
              fontWeight: 600,
              fontSize: 14,
              color: 'var(--brand-primary,#243665)',
              cursor: 'pointer',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mig-item-layout" style={{ marginTop: 12 }}>
        <div className="mig-card">
          <h3 className="mig-heading" style={{ fontSize: '1rem' }}>
            Details
          </h3>
          <dl style={{ margin: 0, display: 'grid', gap: 8 }}>
            {(item.fields ?? []).map((f) => (
              <div key={f.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}>
                <dt className="mig-muted">{f.label}</dt>
                <dd style={{ margin: 0, fontWeight: 600, color: 'var(--brand-primary,#243665)' }}>{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mig-card">
          <h3 className="mig-heading" style={{ fontSize: '1rem' }}>
            Connected
          </h3>
          {(item.related ?? []).length === 0 ? (
            <p className="mig-muted">No related records linked.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {item.related!.map((r) => (
                <button
                  key={`${r.entityType}-${r.id}`}
                  type="button"
                  className="mig-chip"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => onOpenRelated?.(r.entityType, r.id)}
                >
                  {r.label}
                  {r.caption ? ` · ${r.caption}` : ''}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mig-card">
          <h3 className="mig-heading" style={{ fontSize: '1rem' }}>
            Available processes
          </h3>
          {(item.processes ?? []).length === 0 ? (
            <p className="mig-muted">No processes registered for this item.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {item.processes!.map((p) => (
                <button key={p.capabilityKey} type="button" className="mig-btn secondary block" onClick={() => onProcess(p.capabilityKey)}>
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mig-card">
          <h3 className="mig-heading" style={{ fontSize: '1rem' }}>
            Ask Ava about this
          </h3>
          <p className="mig-muted" style={{ marginBottom: 8 }}>
            {item.avaPrompt ?? `What can we improve about this ${cfg.label.toLowerCase()}?`}
          </p>
          <button
            type="button"
            className="mig-btn block"
            onClick={() => onAskAva?.(item.avaPrompt ?? `Review this ${cfg.label.toLowerCase()}: ${item.label}`)}
          >
            Ask Ava
          </button>
        </div>
      </div>
    </div>
  )
}
