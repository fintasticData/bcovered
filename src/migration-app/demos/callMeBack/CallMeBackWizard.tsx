import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMe } from '@/api/hooks'
import {
  CALL_WINDOWS,
  DEMO_INSURERS,
  DEMO_VEHICLES,
  buildInsurerPayload,
  clearDraft,
  formatInsurerNames,
  loadDraft,
  saveDraft,
  selectedInsurers as getSelectedInsurers,
  type CallMeBackDraft,
} from './data'
import { saveCallMeBackDemoRecord, saveReusableQuotePack } from '../../services/demoRecordStore'
import { assertDemoAllowed } from '../../services/demoLiveGate'
import { useDataCategory } from '@/lib/supabase/category'

const STEPS = [
  { n: 1, key: 'insurer', label: 'Insurers' },
  { n: 2, key: 'vehicles', label: 'Vehicles' },
  { n: 3, key: 'confirm', label: 'Confirm' },
] as const

function Stepper({ step }: { step: number }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0,
        margin: '0.5rem 0 1.15rem',
      }}
      aria-label={`Step ${step} of 3`}
    >
      {STEPS.map((s, i) => (
        <div key={s.key} style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ textAlign: 'center', minWidth: 56 }}>
            <div
              style={{
                width: 28,
                height: 28,
                margin: '0 auto',
                borderRadius: 999,
                display: 'grid',
                placeItems: 'center',
                fontSize: 13,
                fontWeight: 700,
                background:
                  s.n < step
                    ? 'var(--brand-accent,#8bd8bd)'
                    : s.n === step
                      ? 'var(--brand-primary,#243665)'
                      : '#e5e7eb',
                color: s.n <= step ? (s.n === step ? '#fff' : 'var(--brand-primary,#243665)') : '#6b7280',
              }}
            >
              {s.n < step ? '✓' : s.n}
            </div>
            <div className="mig-muted" style={{ fontSize: 10, marginTop: 4, fontWeight: 600 }}>
              {s.label}
            </div>
          </div>
          {i < STEPS.length - 1 ? (
            <div
              style={{
                width: 28,
                height: 2,
                marginBottom: 14,
                background: s.n < step ? 'var(--brand-accent,#8bd8bd)' : '#e5e7eb',
              }}
            />
          ) : null}
        </div>
      ))}
    </div>
  )
}

export default function CallMeBackWizard() {
  const navigate = useNavigate()
  const category = useDataCategory()
  const { data: me } = useMe()
  const [params] = useSearchParams()
  const step = Math.min(3, Math.max(1, Number(params.get('step') || 1)))
  const [draft, setDraft] = useState<CallMeBackDraft>(() => loadDraft())
  const [done, setDone] = useState(Boolean(draft.submittedAt))
  const [savedPackId, setSavedPackId] = useState<string | null>(null)

  const selectedInsurers = useMemo(() => getSelectedInsurers(draft), [draft])
  const insurerCount = selectedInsurers.length
  const insurerNames = formatInsurerNames(selectedInsurers.map((i) => i.name))
  const insurerTitle =
    insurerCount > 2 ? `${selectedInsurers[0].name} + ${insurerCount - 1} more` : insurerNames || 'Insurer'
  const allInsurersSelected = insurerCount === DEMO_INSURERS.length
  const selectedVehicles = useMemo(
    () => DEMO_VEHICLES.filter((v) => draft.vehicleIds.includes(v.id)),
    [draft.vehicleIds],
  )
  const roleLabel = (me as { role?: string } | undefined)?.role ?? 'customer'

  function patch(p: Partial<CallMeBackDraft>) {
    setDraft((d) => {
      const next = { ...d, ...p }
      saveDraft(next)
      return next
    })
  }

  function go(n: number) {
    navigate(`/app/demos/call-me-back?step=${n}`, { replace: true })
  }

  function submit() {
    assertDemoAllowed(category, 'browser_demo')
    const requestId = `CMB-${Date.now().toString(36).toUpperCase()}`
    const submittedAt = new Date().toISOString()
    const next = { ...draft, requestId, submittedAt }
    saveDraft(next)
    setDraft(next)
    setDone(true)
    const payload = buildInsurerPayload(next)
    saveCallMeBackDemoRecord({
      requestId,
      title: `Call me back · ${insurerTitle}`,
      summary: `${insurerCount > 2 ? `${insurerNames} · ` : ''}${selectedVehicles.map((v) => v.makeModel).join(', ')} · ${next.callWindow}`,
      roleAtSave: roleLabel,
      payload: { ...payload, data_category: 'sample', demo_label: 'DEMO' },
      currentStop: 3,
      status: 'requested',
    })
  }

  if (done && draft.submittedAt) {
    const payload = buildInsurerPayload(draft)
    return (
      <div>
        <div className="mig-success">
          <div className="mig-success-check">✓</div>
          <p className="mig-demo-pill" style={{ margin: '0 auto 8px', width: 'fit-content' }}>
            DEMO · saved
          </p>
          <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
            Request sent
          </h2>
          <p className="mig-muted">
            {insurerNames || 'The insurer'} will {insurerCount > 1 ? 'each ' : ''}call you during{' '}
            <strong style={{ color: 'var(--brand-primary,#243665)' }}>{draft.callWindow}</strong> on{' '}
            <strong style={{ color: 'var(--brand-primary,#243665)' }}>{draft.phone}</strong>.
          </p>
        </div>

        <div className="mig-card" style={{ marginBottom: 12 }}>
          <h3 className="mig-heading" style={{ fontSize: '1rem' }}>
            What&apos;s next?
          </h3>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
            <li>Vehicle pack saved as a DEMO record you can reuse.</li>
            <li>Watch progress on the Process board (Trix stops).</li>
            <li>Live MCP stays off until cutover — this is browser demo only.</li>
          </ul>
        </div>

        <div className="mig-card" style={{ marginBottom: 12 }}>
          <p className="mig-muted" style={{ margin: 0, textTransform: 'uppercase', fontSize: 11, letterSpacing: '0.05em' }}>
            Prepared for {insurerCount > 1 ? `${insurerCount} insurers` : 'insurer'} · DEMO sample
          </p>
          <h3 className="mig-heading" style={{ fontSize: '1.05rem' }}>
            {payload.insurer}
          </h3>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
            <thead>
              <tr className="mig-muted" style={{ textAlign: 'left' }}>
                <th style={{ padding: '4px 0' }}>Vehicle</th>
                <th>Year</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {payload.vehicles.map((v) => (
                <tr key={v.vehicle} style={{ borderTop: '1px solid var(--surface-border,#e2e5e9)' }}>
                  <td style={{ padding: '8px 0', fontWeight: 600, color: 'var(--brand-primary,#243665)' }}>{v.vehicle}</td>
                  <td>{v.year}</td>
                  <td>{v.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mig-muted" style={{ marginTop: 8, fontSize: 11 }}>
            <code>{payload.capability_key}</code> · mcp_status demo-only · {draft.requestId}
          </p>
        </div>

        <button
          type="button"
          className="mig-btn secondary block"
          style={{ marginBottom: 8 }}
          disabled={Boolean(savedPackId)}
          onClick={() => {
            if (!draft.requestId) return
            const pack = saveReusableQuotePack({
              fromRequestId: draft.requestId,
              roleAtSave: roleLabel,
              payload: { ...payload, data_category: 'sample', demo_label: 'DEMO' },
              title: `Saved quote pack · ${insurerTitle}`,
              summaryPrefix: insurerCount > 2 ? insurerNames : undefined,
            })
            setSavedPackId(pack.id)
          }}
        >
          {savedPackId ? `Saved pack ${savedPackId}` : 'Save quote pack to reuse'}
        </button>

        <button
          type="button"
          className="mig-btn block"
          onClick={() => navigate('/app/process-board')}
        >
          See process at a glance
        </button>
        <button
          type="button"
          className="mig-btn secondary block"
          style={{ marginTop: 8 }}
          onClick={() => {
            clearDraft()
            navigate('/app/my-day')
          }}
        >
          Done · Home
        </button>
      </div>
    )
  }

  return (
    <div>
      <p className="mig-muted" style={{ marginBottom: 4 }}>
        <Link to="/app/demos">Demos</Link> / Call me back
      </p>
      <h2 className="mig-heading" style={{ fontSize: '1.35rem' }}>
        Call me back — get a quote
      </h2>
      <p className="mig-muted">Targeted quote with your vehicle information.</p>

      <Stepper step={step} />

      {step === 1 ? (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <h3 id="cmb-insurers-heading" className="mig-heading" style={{ fontSize: '1.05rem' }}>
              Choose insurers
            </h3>
            <button
              type="button"
              onClick={() => patch({ insurerIds: allInsurersSelected ? [] : DEMO_INSURERS.map((i) => i.id) })}
              style={{
                background: 'none',
                border: 'none',
                padding: '4px 0',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--brand-primary)',
                textDecoration: 'underline',
              }}
            >
              {allInsurersSelected ? 'Clear all' : 'Select all'}
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            <p className="mig-muted" style={{ margin: 0 }}>
              Select one or more insurers to get quotes from.
            </p>
            <p className="mig-muted" style={{ margin: 0 }} aria-live="polite">
              {`${insurerCount} ${insurerCount === 1 ? 'insurer' : 'insurers'} selected`}
            </p>
          </div>
          <div className="mig-list" role="group" aria-labelledby="cmb-insurers-heading" style={{ marginTop: 10 }}>
            {DEMO_INSURERS.map((ins) => {
              const selected = draft.insurerIds.includes(ins.id)
              return (
                <button
                  key={ins.id}
                  type="button"
                  role="checkbox"
                  aria-checked={selected}
                  className={`mig-list-row${selected ? ' selected' : ''}`}
                  style={{ gridTemplateColumns: '1.5rem minmax(0,1fr)', width: '100%', textAlign: 'left' }}
                  onClick={() => {
                    const ids = selected
                      ? draft.insurerIds.filter((id) => id !== ins.id)
                      : [...draft.insurerIds, ins.id]
                    patch({ insurerIds: ids })
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 5,
                      border: selected ? 'none' : '2px solid #d1d5db',
                      background: selected ? 'var(--brand-accent,#8bd8bd)' : '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--brand-primary,#243665)',
                    }}
                  >
                    {selected ? '✓' : ''}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {ins.logoUrl ? (
                      <img src={ins.logoUrl} alt="" width={36} height={24} style={{ objectFit: 'contain' }} />
                    ) : (
                      <span className="mig-badge" aria-hidden>
                        {ins.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <span className="title">{ins.name}</span>
                  </div>
                </button>
              )
            })}
          </div>
          <button type="button" className="mig-btn block" style={{ marginTop: 16 }} disabled={insurerCount === 0} onClick={() => go(2)}>
            Next
          </button>
        </div>
      ) : null}

      {step === 2 ? (
        <div>
          <h3 className="mig-heading" style={{ fontSize: '1.05rem' }}>
            Select vehicles
          </h3>
          <p className="mig-muted">From your My Vehicles collection.</p>
          <div className="mig-list" style={{ marginTop: 10 }}>
            {DEMO_VEHICLES.map((v) => {
              const selected = draft.vehicleIds.includes(v.id)
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`mig-list-row${selected ? ' selected' : ''}`}
                  style={{ gridTemplateColumns: '1.5rem minmax(0,1fr) auto', width: '100%', textAlign: 'left' }}
                  onClick={() => {
                    const ids = selected
                      ? draft.vehicleIds.filter((id) => id !== v.id)
                      : [...draft.vehicleIds, v.id]
                    patch({ vehicleIds: ids })
                  }}
                >
                  <input type="checkbox" checked={selected} readOnly aria-hidden tabIndex={-1} />
                  <div>
                    <div className="title">{v.makeModel}</div>
                    <div className="sub">
                      {v.year} · {v.plate}
                    </div>
                  </div>
                  <span className="mig-badge">{v.valueLabel}</span>
                </button>
              )
            })}
          </div>
          <p className="mig-muted" style={{ marginTop: 10 }}>
            {draft.vehicleIds.length} vehicle{draft.vehicleIds.length === 1 ? '' : 's'} selected
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
            <button type="button" className="mig-btn secondary" onClick={() => go(1)}>
              Back
            </button>
            <button type="button" className="mig-btn" disabled={draft.vehicleIds.length === 0} onClick={() => go(3)}>
              Next
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div>
          <h3 className="mig-heading" style={{ fontSize: '1.05rem' }}>
            Confirm and request
          </h3>
          <div className="mig-card" style={{ marginTop: 10 }}>
            <p className="mig-muted" style={{ margin: 0 }}>
              {insurerCount > 1 ? `Insurers (${insurerCount})` : 'Insurer'}
            </p>
            <p style={{ margin: '4px 0 12px', fontWeight: 700, color: 'var(--brand-primary,#243665)' }}>
              {insurerNames || '—'}
            </p>
            <p className="mig-muted" style={{ margin: 0 }}>
              Vehicles
            </p>
            <ul style={{ margin: '6px 0 12px', paddingLeft: 18, fontSize: 13 }}>
              {selectedVehicles.map((v) => (
                <li key={v.id}>
                  {v.makeModel} · {v.valueLabel}
                </li>
              ))}
            </ul>
            <label className="mig-muted" style={{ display: 'block', marginBottom: 4 }}>
              Best time to call
            </label>
            <select
              value={draft.callWindow}
              onChange={(e) => patch({ callWindow: e.target.value })}
              style={{
                width: '100%',
                marginBottom: 12,
                padding: '0.65rem 0.75rem',
                borderRadius: 8,
                border: '1px solid var(--surface-border,#e2e5e9)',
                fontSize: 14,
              }}
            >
              {CALL_WINDOWS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            <label className="mig-muted" style={{ display: 'block', marginBottom: 4 }}>
              Contact number
            </label>
            <input
              value={draft.phone}
              onChange={(e) => patch({ phone: e.target.value })}
              inputMode="tel"
              style={{
                width: '100%',
                padding: '0.65rem 0.75rem',
                borderRadius: 8,
                border: '1px solid var(--surface-border,#e2e5e9)',
                fontSize: 14,
                boxSizing: 'border-box',
              }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
            <button type="button" className="mig-btn secondary" onClick={() => go(2)}>
              Back
            </button>
            <button
              type="button"
              className="mig-btn"
              disabled={insurerCount === 0 || !draft.phone.trim()}
              onClick={submit}
            >
              Request call back
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
