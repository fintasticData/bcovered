import { Fragment, useState, useSyncExternalStore } from 'react'
import { surfaceStore } from '../engine/surfaceStore'
import { dispatchUtter } from '../engine/utterDispatch'
import type { SurfaceActionRef, SurfaceObjectSpec, SurfaceSpec } from '../types/surfaceSpec'
import { WorkspaceControls } from './WorkspaceControls'

const COL_LABELS: Record<string, string> = {
  name: 'Customer',
  customerName: 'Customer',
  kind: 'Type',
  policies: 'Policies',
  monthlyPremium: 'Monthly premium',
  lastMonthPremium: 'Last month',
  vehicles: 'Vehicles',
  product: 'Product',
  status: 'Status',
  basicExcess: 'Basic excess',
  dueInDays: 'Due (days)',
  reason: 'Reason',
  label: 'Item',
  insuredValue: 'Insured value',
  estimatedMarketValue: 'Est. market',
  difference: 'Difference',
  review: 'Review',
  renewsInDays: 'Renews in',
}

function colLabel(key: string) {
  return COL_LABELS[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())
}

function ActionRow({ actions }: { actions?: SurfaceActionRef[] }) {
  if (!actions?.length) return null
  return (
    <div className="sf-actions">
      {actions.map((a) => (
        <button
          key={a.id}
          type="button"
          className={a.primary ? 'sf-btn sf-btn-primary' : 'sf-btn'}
          onClick={() => {
            const utter = typeof a.args?.utter === 'string' ? a.args.utter : a.label
            dispatchUtter(utter)
          }}
        >
          {a.label}
        </button>
      ))}
    </div>
  )
}

function Provenance({ value }: { value?: string }) {
  if (!value) return null
  return (
    <span className={`sf-prov sf-prov-${value}`} title="How Ava classified this information">
      {value}
    </span>
  )
}

function GridObject({ o }: { o: SurfaceObjectSpec }) {
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const rows = (o.payload as { rows?: Array<Record<string, unknown>> })?.rows ?? []
  const cols =
    o.columns ?? (rows[0] ? Object.keys(rows[0]).filter((k) => k !== 'id' && k !== 'detail') : [])
  const [openId, setOpenId] = useState<string | null>(null)
  const ids = rows.map((r) => String(r.id ?? ''))
  const allSelected = ids.length > 0 && ids.every((id) => snap.selectedIds.includes(id))

  if (!rows.length) {
    return (
      <div className="sf-panel">
        <div className="sf-panel-head">
          <h3>{o.title ?? 'Records'}</h3>
          <Provenance value={o.provenance} />
        </div>
        <div className="sf-empty">
          <h3>No matching records</h3>
          <p className="sf-muted">Try widening filters or ask Ava to change the scope.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="sf-panel">
      <div className="sf-panel-head">
        <h3>
          {o.title ?? 'Records'} · {rows.length}
        </h3>
        <div className="flex items-center gap-2">
          <Provenance value={o.provenance} />
          {o.selectable && (
            <button
              type="button"
              className="sf-btn"
              onClick={() => surfaceStore.setSelectedIds(allSelected ? [] : ids)}
            >
              {allSelected ? 'Clear all' : 'Select all'}
            </button>
          )}
        </div>
      </div>
      <div className="sf-table-wrap">
        <table className="sf-table">
          <thead>
            <tr>
              {o.selectable && <th scope="col">Select</th>}
              {o.expandable && <th scope="col">Detail</th>}
              {cols.map((c) => (
                <th key={c} scope="col">
                  {colLabel(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const id = String(r.id ?? '')
              const expanded = openId === id
              const selected = snap.selectedIds.includes(id)
              return (
                <Fragment key={id}>
                  <tr className={selected ? 'is-selected' : undefined}>
                    {o.selectable && (
                      <td>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => surfaceStore.toggleSelected(id)}
                          aria-label={`Select ${String(r.name ?? r.customerName ?? r.label ?? id)}`}
                        />
                      </td>
                    )}
                    {o.expandable && (
                      <td>
                        <button
                          type="button"
                          className="sf-linkish"
                          aria-expanded={expanded}
                          onClick={() => setOpenId(expanded ? null : id)}
                        >
                          {expanded ? '−' : '+'}
                        </button>
                      </td>
                    )}
                    {cols.map((c) => (
                      <td key={c}>{String(r[c] ?? '—')}</td>
                    ))}
                  </tr>
                  {expanded && r.detail != null && (
                    <tr className="sf-expand-row">
                      <td colSpan={cols.length + (o.selectable ? 1 : 0) + (o.expandable ? 1 : 0)}>{String(r.detail)}</td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      <ActionRow actions={o.actions} />
    </div>
  )
}

const KPI_UTTERS: Record<string, string> = {
  fu: 'Who requires my attention and why?',
  rn: 'Retrieve upcoming renewals',
  cl: 'Who requires my attention and why?',
  ap: 'Who requires my attention and why?',
  ge: 'Show inbound Growth customers',
  gc: 'Open Growth Radar',
  followups: 'Who requires my attention and why?',
  renewals: 'Retrieve upcoming renewals',
  'growth enquiries': 'Show inbound Growth customers',
  'growth conversions': 'Open Growth Radar',
}

function renderObject(o: SurfaceObjectSpec) {
  const p = o.payload as Record<string, unknown>

  if (o.component === 'my_day') {
    const kpis = (p.kpis as Array<{ id: string; label: string; value: string | number }>) ?? []
    const day = new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })
    return (
      <div className="sf-myday" key={o.instanceId}>
        <p className="sf-date-line">
          My Day · {day} · {String(p.role ?? 'broker')} view
        </p>
        <h2 className="sf-hero-line">{String(p.greeting ?? 'Good morning. What shall we accomplish?')}</h2>
        <p className="sf-muted">Today&apos;s attention measures — tap one to open the related work, or ask Ava below.</p>
        <div className="sf-region-head" style={{ marginTop: '0.85rem' }}>
          <h3 className="sf-region-title">Attention today</h3>
          <span className="sf-region-meta">Click a card to drill in</span>
        </div>
        <div className="sf-kpi-row">
          {kpis.map((k) => (
            <button
              key={k.id}
              type="button"
              className="sf-kpi"
              title={`Open ${k.label}`}
              onClick={() =>
                dispatchUtter(
                  KPI_UTTERS[k.id] ?? KPI_UTTERS[k.label.toLowerCase()] ?? 'Who requires my attention and why?',
                )
              }
            >
              <span className="sf-kpi-label">{k.label}</span>
              <span className="sf-kpi-value">{k.value}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (o.component === 'kpi_strip') {
    const kpis = (p.kpis as Array<{ id: string; label: string; value: string | number }>) ?? []
    return (
      <div className="sf-kpi-row" key={o.instanceId}>
        {kpis.map((k) => (
          <div key={k.id} className="sf-kpi" style={{ cursor: 'default' }}>
            <span className="sf-kpi-label">{k.label}</span>
            <span className="sf-kpi-value">{k.value}</span>
            <Provenance value={o.provenance} />
          </div>
        ))}
      </div>
    )
  }

  if (o.component === 'flexible_grid') {
    return <GridObject key={o.instanceId} o={o} />
  }

  if (o.component === 'record_list') {
    const rows = (p.rows as Array<{ id: string; label: string; detail?: string }>) ?? []
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>{o.title ?? 'List'}</h3>
          <Provenance value={o.provenance} />
        </div>
        <ul className="sf-list">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" className="sf-list-item" onClick={() => surfaceStore.toggleSelected(r.id)}>
                <strong>{r.label}</strong>
                {r.detail && <span className="sf-muted">{r.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
        <ActionRow actions={o.actions} />
      </div>
    )
  }

  if (o.component === 'recommendation' || o.component === 'explanation') {
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>
            {o.title ?? (o.component === 'recommendation' ? 'Ava recommendation' : 'Ava explanation')}
          </h3>
          <span className="sf-badge">{o.component === 'recommendation' ? 'Suggested action' : 'Verified narrative'}</span>
          <Provenance value={o.provenance} />
        </div>
        <p className="sf-ava-voice" style={{ marginTop: 0 }}>
          {String(p.text ?? '')}
        </p>
        <ActionRow actions={o.actions} />
      </div>
    )
  }

  if (o.component === 'comparison_table') {
    const columns = (p.columns as Array<{ id: string; label: string }>) ?? []
    const rows = (p.rows as Array<{ id: string; label: string; values: Record<string, string>; delta?: string }>) ?? []
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>{o.title ?? 'Comparison'}</h3>
          <Provenance value={o.provenance} />
        </div>
        <div className="sf-table-wrap">
          <table className="sf-table">
            <thead>
              <tr>
                <th>Item</th>
                {columns.map((c) => (
                  <th key={c.id}>{c.label}</th>
                ))}
                <th>Delta</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  {columns.map((c) => (
                    <td key={c.id}>{r.values[c.id]}</td>
                  ))}
                  <td>{r.delta ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  if (o.component === 'approval_card') {
    return (
      <div className="sf-approval" key={o.instanceId}>
        <div className="sf-panel-head" style={{ borderBottom: 0, marginBottom: 0 }}>
          <h3>{String(p.title ?? 'Approval required')}</h3>
          <span className="sf-badge">Level {String(p.level ?? 4)}</span>
        </div>
        <p className="sf-muted">{String(p.body ?? '')}</p>
        <ActionRow actions={o.actions} />
      </div>
    )
  }

  if (o.component === 'bulk_selection_bar') {
    return (
      <div className="sf-bulk-bar" key={o.instanceId}>
        <span>
          <strong>{String(p.selectedCount ?? 0)}</strong> {String(p.label ?? 'records')} ready for action
        </span>
        <ActionRow actions={o.actions} />
      </div>
    )
  }

  if (o.component === 'progress_status') {
    const records = (p.records as Array<{ id: string; label: string; status: string; message?: string }>) ?? []
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>Execution · {String(p.status)}</h3>
          <Provenance value={o.provenance} />
        </div>
        <p className="sf-muted">{String(p.summary ?? '')}</p>
        <ul className="sf-list">
          {records.map((r) => (
            <li key={r.id} className={`sf-status-${r.status}`}>
              <strong>{r.label}</strong> — {r.status}
              {r.message ? ` · ${r.message}` : ''}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (o.component === 'chart_bar') {
    const points = (p.points as Array<{ id: string; label: string; value: number }>) ?? []
    const max = Math.max(...points.map((x) => Math.abs(x.value)), 1)
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>{String(p.title ?? 'Chart')}</h3>
          <Provenance value={o.provenance} />
        </div>
        <div className="sf-chart">
          {points.map((pt) => (
            <div key={pt.id} className="sf-chart-row">
              <span>{pt.label}</span>
              <div className="sf-chart-track">
                <div className="sf-chart-bar" style={{ width: `${(Math.abs(pt.value) / max) * 100}%` }} title={String(pt.value)} />
              </div>
              <span className="sf-muted">{pt.value}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (o.component === 'relationship_map') {
    const edges = (p.edges as Array<{ to: string; count: number }>) ?? []
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>Relationships</h3>
          <Provenance value={o.provenance} />
        </div>
        <p>
          <strong>{String(p.center)}</strong>
        </p>
        <ul className="sf-list">
          {edges.map((e) => (
            <li key={e.to}>
              → {e.to.replace(/_/g, ' ')} ({e.count})
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (o.component === 'empty_state' || o.component === 'error_state' || o.component === 'permission_denied') {
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-empty">
          <h3>{o.component === 'permission_denied' ? 'Permission denied' : o.component === 'error_state' ? 'Unavailable' : 'Nothing here'}</h3>
          <p className="sf-muted">{String(p.message ?? o.unavailableReason ?? 'Unavailable')}</p>
        </div>
      </div>
    )
  }

  if (o.component === 'workspace_controls') {
    return <WorkspaceControls key={o.instanceId} />
  }

  if (o.component === 'insight_briefing') {
    const items = (p.items as Array<{ id: string; urgency: string; text: string; why: string }>) ?? []
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>{String(p.headline ?? 'We think you should know')}</h3>
          <span className="sf-badge">
            {String(p.urgent ?? 0)} urgent · {String(p.total ?? items.length)} total
          </span>
        </div>
        <ul className="sf-list">
          {items.map((item) => (
            <li key={item.id}>
              <strong style={{ textTransform: 'capitalize' }}>{item.urgency}</strong> — {item.text}
              <div className="sf-muted">Why surfaced: {item.why}</div>
            </li>
          ))}
        </ul>
        <ActionRow actions={o.actions} />
      </div>
    )
  }

  if (o.component === 'rhythm_timeline') {
    const stages = (p.stages as string[]) ?? []
    const active = String(p.active ?? '')
    return (
      <div className="sf-panel" key={o.instanceId}>
        <div className="sf-panel-head">
          <h3>AZ Rhythm</h3>
          <Provenance value={o.provenance} />
        </div>
        <div className="sf-suggestions">
          {stages.map((s) => (
            <span key={s} className={s === active ? 'sf-chip sf-chip-active' : 'sf-chip'}>
              {s}
            </span>
          ))}
        </div>
        <p className="sf-muted">Manual rhythm first — automatic adaptation is opt-in and locked during edits.</p>
      </div>
    )
  }

  if (o.component === 'quote_board' || o.component === 'policy_hub') {
    return <GridObject o={{ ...o, component: 'flexible_grid' }} />
  }

  return (
    <div className="sf-panel" key={o.instanceId}>
      <p className="sf-muted">This display object is registered but not rendered in the current Surface build.</p>
    </div>
  )
}

export function SurfaceRenderer({ spec }: { spec: SurfaceSpec | null }) {
  if (!spec) return null
  return (
    <div className="sf-render">
      {spec.title && spec.objects[0]?.component !== 'my_day' && <h2 className="sf-section-title">{spec.title}</h2>}
      {spec.summary && <p className="sf-lede">{spec.summary}</p>}
      <div className="sf-objects">
        {spec.objects.map((o) => (
          <div key={o.instanceId} className={`sf-obj sf-hint-${o.layoutHint ?? 'full'}`}>
            {renderObject(o)}
          </div>
        ))}
      </div>
      {!!spec.suggestedQuestions?.length && (
        <div className="sf-suggestions" aria-label="Suggested next steps">
          <p className="sf-suggestions-label">Suggested next steps</p>
          {spec.suggestedQuestions.map((q) => (
            <button key={q} type="button" className="sf-chip" onClick={() => dispatchUtter(q)}>
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
