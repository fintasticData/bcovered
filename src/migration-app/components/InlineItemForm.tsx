import { useState } from 'react'
import type { InlineFormCard } from '../services/appTurn'
import { formatValueLabel, type DemoVehicleFields } from '../services/demoRecordStore'

/** Surface-style thin form inside Ava chat — edit in place, then Save as DEMO. */
export function InlineItemForm({
  card,
  onSave,
  onCancel,
}: {
  card: InlineFormCard
  onSave: (fields: DemoVehicleFields) => void
  onCancel?: () => void
}) {
  const [draft, setDraft] = useState<DemoVehicleFields>(card.draft)

  function patch(key: string, raw: string) {
    setDraft((d) => {
      const next = { ...d }
      if (key === 'year' || key === 'value') {
        const n = Number(raw.replace(/[^\d]/g, '')) || 0
        if (key === 'year') next.year = n
        if (key === 'value') {
          next.value = n
          next.valueLabel = formatValueLabel(n)
        }
      } else if (key === 'make') {
        next.make = raw
        next.makeModel = `${raw} ${next.model}`.trim()
      } else if (key === 'model') {
        next.model = raw
        next.makeModel = `${next.make} ${raw}`.trim()
      } else if (key === 'plate') next.plate = raw
      else if (key === 'cover') next.cover = raw
      return next
    })
  }

  return (
    <div className="mig-inline-form" role="form" aria-label={card.title}>
      <div className="mig-inline-form-head">
        <span className="mig-demo-pill">DEMO</span>
        <strong>{card.title}</strong>
        <span className="mig-muted" style={{ fontSize: 10 }}>
          {card.mode === 'create' ? 'create' : 'edit'} · {card.capability_key}
        </span>
      </div>
      <div className="mig-inline-fields">
        {card.fields.map((f) => (
          <label key={f.key} className="mig-inline-field">
            <span>{f.label}</span>
            <input
              type={f.kind === 'number' ? 'number' : 'text'}
              value={String(
                f.key in draft ? draft[f.key as keyof DemoVehicleFields] : f.value ?? '',
              )}
              onChange={(e) => patch(f.key, e.target.value)}
            />
          </label>
        ))}
      </div>
      <div className="mig-inline-actions">
        <button type="button" className="mig-btn" onClick={() => onSave(draft)}>
          Save DEMO
        </button>
        {onCancel ? (
          <button type="button" className="mig-btn secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </div>
  )
}
