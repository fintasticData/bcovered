import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Filter,
  MessageSquare,
  Radio,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react'
import { PageHero } from './components/PageHero'
import {
  DEMO_BUSINESS_A,
  DEMO_BUSINESS_B,
  addMileageReading,
  advanceFitment,
  applyImportJob,
  fleetCounts,
  getBusiness,
  getFitment,
  getVehicle,
  listBusinesses,
  listMileage,
  listVehicles,
  prepareQuotes,
  profileSyntheticWorkbook,
  scaleReport,
  type FleetFilter,
} from './business/fleetStore'
import type { FleetVehicle, ImportJob, QuotePrepPreview } from './business/fleetTypes'
import { consumeResume, resolveResume } from './business/resumeHandoff'
import { MIGRATION_BASE } from './content/site'

type CountKey = 'all' | 'confirmed' | 'quote' | 'tracking' | 'renewals'

const COUNT_DEFS: Record<CountKey, { label: string; definition: string }> = {
  all: { label: 'Vehicles', definition: 'Distinct vehicles in the scoped company register.' },
  confirmed: {
    label: 'Confirmed on cover',
    definition: 'Schedule or endorsement linked — not merely present on the asset register.',
  },
  quote: {
    label: 'Quote-ready',
    definition: 'Required Business Motor facts present; tracker unknown does not silently pass.',
  },
  tracking: {
    label: 'Tracking evidence needed',
    definition: 'Unknown, requested, booked, installed (unverified) or exception.',
  },
  renewals: { label: 'Renewals due', definition: 'Renewal date within 90 days.' },
}

export default function MigrationFleetWorkspacePage() {
  const [params, setParams] = useSearchParams()
  const resumeToken = params.get('resume')
  const panel = params.get('panel')

  const [businessId, setBusinessId] = useState(DEMO_BUSINESS_A)
  const [filter, setFilter] = useState<FleetFilter>({})
  const [activeCount, setActiveCount] = useState<CountKey>('all')
  const [checked, setChecked] = useState<string[]>([])
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [drawerTab, setDrawerTab] = useState<'details' | 'mileage' | 'cartrack' | 'cover' | 'activity'>('details')
  const [importJob, setImportJob] = useState<ImportJob | null>(null)
  const [quotePreview, setQuotePreview] = useState<QuotePrepPreview | null>(null)
  const [resumeNote, setResumeNote] = useState<string | null>(null)
  const [avaPrompt, setAvaPrompt] = useState('')
  const [avaReply, setAvaReply] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  const business = getBusiness(businessId)
  const counts = useMemo(() => fleetCounts(businessId), [businessId, tick])
  const rows = useMemo(() => listVehicles(businessId, filter), [businessId, filter, tick])
  const focused = focusedId ? getVehicle(businessId, focusedId) : undefined
  const scale = scaleReport(businessId)

  useEffect(() => {
    if (!resumeToken) return
    const payload = resolveResume(resumeToken) ?? consumeResume(resumeToken)
    if (!payload) {
      setResumeNote('Resume link expired or already used. Choose a company and continue.')
      return
    }
    if (payload.businessId) setBusinessId(payload.businessId)
    setResumeNote(
      `Resumed intent “${payload.intent}” · source ${payload.source} · data mode ${payload.dataMode} · expires cleared after open.`,
    )
    if (payload.intent === 'fleet_upload' || panel === 'import') {
      setImportJob(profileSyntheticWorkbook(payload.businessId ?? DEMO_BUSINESS_A))
    }
    if (payload.intent === 'fleet_ask_ava' || panel === 'ava') {
      setAvaPrompt('Which vans still need tracker evidence?')
    }
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('resume')
        return next
      },
      { replace: true },
    )
  }, [resumeToken, panel, setParams])

  useEffect(() => {
    if (panel === 'import' && !importJob) {
      setImportJob(profileSyntheticWorkbook(businessId))
    }
  }, [panel, businessId, importJob])

  const applyCountFilter = (key: CountKey) => {
    setActiveCount(key)
    setChecked([])
    if (key === 'all') setFilter({})
    else if (key === 'confirmed') setFilter({ coverStatus: 'confirmed_on_cover' })
    else if (key === 'quote') setFilter({ quoteReadiness: 'quote_ready' })
    else if (key === 'tracking') setFilter({ trackerNeedsEvidence: true })
    else if (key === 'renewals') setFilter({ renewalsDue: true })
  }

  const toggleCheck = (id: string) => {
    setChecked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleAllFiltered = () => {
    const ids = rows.map((r) => r.id)
    const allOn = ids.every((id) => checked.includes(id))
    setChecked(allOn ? checked.filter((id) => !ids.includes(id)) : [...new Set([...checked, ...ids])])
  }

  const runAva = () => {
    const q = avaPrompt.trim().toLowerCase()
    if (/tracker|cartrack|evidence/.test(q)) {
      applyCountFilter('tracking')
      setAvaReply(
        `Filtered to ${counts.trackingEvidenceNeeded} vehicle(s) needing tracking evidence in ${business?.tradingName}. Rule: unknown / requested / booked / installed / exception. Selecting a count opens the matching set.`,
      )
      return
    }
    if (/quote|ready/.test(q)) {
      applyCountFilter('quote')
      setAvaReply(`Showing ${counts.quoteReady} quote-ready vehicle(s). Held rows stay out of the QE Business Motor batch.`)
      return
    }
    if (/upload|import|spreadsheet|workbook/.test(q)) {
      setImportJob(profileSyntheticWorkbook(businessId))
      setAvaReply('Opened import review beside the register. Approve mappings before commit — held rows stay held.')
      return
    }
    setAvaReply(
      'Try: “Which vans still need tracker evidence?”, “Show quote-ready”, or “Map this workbook”. Scope stays on this company.',
    )
  }

  const onPrepareQuotes = () => {
    const ids = checked.length ? checked : focusedId ? [focusedId] : []
    if (!ids.length) {
      setQuotePreview(null)
      setAvaReply('Select vehicles (or focus one) before preparing quotes.')
      return
    }
    setQuotePreview(prepareQuotes(businessId, ids))
  }

  const onApplyImport = () => {
    if (!importJob) return
    const applied = applyImportJob(businessId, importJob.id)
    setImportJob(applied)
    setTick((t) => t + 1)
  }

  return (
    <>
      <PageHero
        title="Fleet register"
        crumbs={[
          { label: 'Business insurance', to: `${MIGRATION_BASE}/business` },
          { label: 'Fleet' },
        ]}
      />

      <section className="mig-section mig-section-tight">
        <div className="mig-wrap-wide">
          <div className="mig-fleet-toolbar">
            <div>
              <label className="mig-fine" htmlFor="fleet-biz">
                Company
              </label>
              <select
                id="fleet-biz"
                className="mig-fleet-select"
                value={businessId}
                onChange={(e) => {
                  setBusinessId(e.target.value)
                  setChecked([])
                  setFocusedId(null)
                  setImportJob(null)
                  setQuotePreview(null)
                  setTick((t) => t + 1)
                }}
              >
                {listBusinesses().map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.tradingName} ({b.dataMode})
                  </option>
                ))}
              </select>
            </div>
            <div className="mig-fleet-mode">
              <span className="mig-pill">data mode · sample</span>
              <span className="mig-pill">provider · gated</span>
            </div>
            <div className="mig-form-actions" style={{ margin: 0 }}>
              <button
                type="button"
                className="mig-btn mig-btn-navy"
                onClick={() => setImportJob(profileSyntheticWorkbook(businessId))}
              >
                <Upload size={16} /> Upload fleet list
              </button>
              <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}/ava`}>
                <MessageSquare size={16} /> Ask Ava desk
              </Link>
            </div>
          </div>

          {resumeNote ? <p className="mig-fleet-banner">{resumeNote}</p> : null}

          <div className="mig-fleet-counts" role="toolbar" aria-label="Fleet filters">
            {(
              [
                ['all', counts.vehicles],
                ['confirmed', counts.confirmedOnCover],
                ['quote', counts.quoteReady],
                ['tracking', counts.trackingEvidenceNeeded],
                ['renewals', counts.renewalsDue],
              ] as const
            ).map(([key, n]) => (
              <button
                key={key}
                type="button"
                className={`mig-fleet-count${activeCount === key ? ' is-active' : ''}`}
                onClick={() => applyCountFilter(key)}
                title={COUNT_DEFS[key].definition}
              >
                <strong>{n}</strong>
                <span>{COUNT_DEFS[key].label}</span>
              </button>
            ))}
          </div>
          <p className="mig-fine" style={{ marginTop: '0.5rem' }}>
            {COUNT_DEFS[activeCount].definition} · Cover unverified: {counts.coverUnverified} · Missing values:{' '}
            {counts.missingValues}
          </p>

          <div className={`mig-fleet-layout${importJob || quotePreview || panel === 'ava' ? ' has-side' : ''}`}>
            <div className="mig-fleet-main">
              <div className="mig-fleet-grid-tools">
                <label className="mig-fleet-search">
                  <Filter size={14} />
                  <input
                    type="search"
                    placeholder="Search name, reg, depot…"
                    value={filter.search ?? ''}
                    onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value || undefined }))}
                  />
                </label>
                <select
                  className="mig-fleet-select"
                  value={filter.depot ?? ''}
                  onChange={(e) => setFilter((f) => ({ ...f, depot: e.target.value || undefined }))}
                  aria-label="Depot"
                >
                  <option value="">All depots</option>
                  {(business?.depots ?? []).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <span className="mig-fine">
                  {rows.length} shown · {checked.length} selected
                  {checked.length > rows.filter((r) => checked.includes(r.id)).length
                    ? ` (${checked.length - rows.filter((r) => checked.includes(r.id)).length} outside filter)`
                    : ''}
                </span>
              </div>

              {checked.length > 0 ? (
                <div className="mig-fleet-bulk" role="region" aria-label="Bulk actions">
                  <span>
                    Bulk · {checked.length} vehicle{checked.length === 1 ? '' : 's'}
                  </span>
                  <button type="button" className="mig-btn mig-btn-mint" onClick={onPrepareQuotes}>
                    Prepare quotes for eligible
                  </button>
                  <button
                    type="button"
                    className="mig-btn mig-btn-ghost"
                    onClick={() => {
                      checked.forEach((id) => advanceFitment(businessId, id, 'requested'))
                      setTick((t) => t + 1)
                    }}
                  >
                    Request tracker fitment
                  </button>
                  <button type="button" className="mig-btn mig-btn-ghost" onClick={() => setChecked([])}>
                    Clear selection
                  </button>
                </div>
              ) : null}

              <div className="mig-fleet-table-wrap">
                <table className="mig-fleet-table">
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Select all filtered"
                          checked={rows.length > 0 && rows.every((r) => checked.includes(r.id))}
                          onChange={toggleAllFiltered}
                        />
                      </th>
                      <th>Vehicle</th>
                      <th>Reg</th>
                      <th>Make / year</th>
                      <th>Depot</th>
                      <th>Odometer</th>
                      <th>Tracker</th>
                      <th>Cover</th>
                      <th>Next action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((v) => (
                      <tr
                        key={v.id}
                        className={focusedId === v.id ? 'is-focused' : ''}
                        onClick={() => setFocusedId(v.id)}
                      >
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={checked.includes(v.id)}
                            onChange={() => toggleCheck(v.id)}
                            aria-label={`Select ${v.name}`}
                          />
                        </td>
                        <td>
                          <strong>{v.name}</strong>
                        </td>
                        <td>{v.registration}</td>
                        <td>
                          {v.makeModel} · {v.year}
                        </td>
                        <td>{v.depot}</td>
                        <td>
                          {v.latestOdometerKm != null
                            ? `${v.latestOdometerKm.toLocaleString()} km`
                            : '—'}
                          {v.latestOdometerAt ? (
                            <div className="mig-fine">{new Date(v.latestOdometerAt).toLocaleDateString()}</div>
                          ) : null}
                        </td>
                        <td>
                          <StatusChip kind="tracker" value={v.trackerStatus} />
                        </td>
                        <td>
                          <StatusChip kind="cover" value={v.coverStatus} />
                        </td>
                        <td>{v.nextAction}</td>
                      </tr>
                    ))}
                    {!rows.length ? (
                      <tr>
                        <td colSpan={9}>
                          <p className="mig-fine" style={{ padding: '1rem' }}>
                            No vehicles match these filters.{' '}
                            <button type="button" className="mig-linkish" onClick={() => applyCountFilter('all')}>
                              Clear filters
                            </button>
                          </p>
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>

              <p className="mig-fine" style={{ marginTop: '0.75rem' }}>
                Scale note: register {scale.registerSize} · synthetic target {scale.syntheticTarget.toLocaleString()} ·
                second business isolation {scale.isolationCheck ? 'ok' : 'fail'} (switch company to {getBusiness(DEMO_BUSINESS_B)?.tradingName}).
              </p>
            </div>

            {(importJob || quotePreview || panel === 'ava' || avaReply) && (
              <aside className="mig-fleet-side" aria-label="Import, Ava and quote review">
                <div className="mig-fleet-ava">
                  <h3>Ask Ava</h3>
                  <div className="mig-fleet-ava-row">
                    <input
                      value={avaPrompt}
                      onChange={(e) => setAvaPrompt(e.target.value)}
                      placeholder="Which vans still need tracker evidence?"
                      onKeyDown={(e) => e.key === 'Enter' && runAva()}
                    />
                    <button type="button" className="mig-btn mig-btn-mint" onClick={runAva}>
                      Ask
                    </button>
                  </div>
                  {avaReply ? <p className="mig-fleet-ava-reply">{avaReply}</p> : null}
                </div>

                {importJob ? (
                  <ImportPanel
                    job={importJob}
                    onClose={() => setImportJob(null)}
                    onApply={onApplyImport}
                  />
                ) : null}

                {quotePreview ? (
                  <QuotePanel preview={quotePreview} onClose={() => setQuotePreview(null)} />
                ) : null}
              </aside>
            )}
          </div>

          {focused ? (
            <VehicleDrawer
              businessId={businessId}
              vehicle={focused}
              tab={drawerTab}
              onTab={setDrawerTab}
              onClose={() => setFocusedId(null)}
              onChanged={() => setTick((t) => t + 1)}
            />
          ) : null}
        </div>
      </section>
    </>
  )
}

function StatusChip({ kind, value }: { kind: 'tracker' | 'cover'; value: string }) {
  return <span className={`mig-status mig-status-${kind}`}>{value.replace(/_/g, ' ')}</span>
}

function ImportPanel({
  job,
  onClose,
  onApply,
}: {
  job: ImportJob
  onClose: () => void
  onApply: () => void
}) {
  const tally = job.rows.reduce(
    (acc, r) => {
      acc[r.outcome] = (acc[r.outcome] ?? 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )
  return (
    <div className="mig-fleet-panel">
      <div className="mig-fleet-panel-head">
        <h3>Import review</h3>
        <button type="button" aria-label="Close import" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <p className="mig-fine">
        {job.fileName} · status {job.status} · data mode {job.dataMode}
      </p>
      <p className="mig-fine">
        Dry run: create {tally.create ?? 0} · unchanged {tally.unchanged ?? 0} · update {tally.update ?? 0} · held{' '}
        {tally.held ?? 0}
      </p>
      <h4 className="mig-fleet-subh">Mappings</h4>
      <ul className="mig-fleet-map-list">
        {job.mappings.map((m) => (
          <li key={`${m.sourceSheet}-${m.sourceColumn}`}>
            <strong>
              {m.sourceSheet} · {m.sourceColumn}
            </strong>{' '}
            → {m.targetEntity}.{m.targetField}{' '}
            <span className="mig-pill">{m.confidence}</span>
            <div className="mig-fine">{m.reason}</div>
            {m.question ? <div className="mig-fleet-q">{m.question}</div> : null}
          </li>
        ))}
      </ul>
      <h4 className="mig-fleet-subh">Row outcomes</h4>
      <div className="mig-fleet-mini-table">
        {job.rows.map((r) => (
          <div key={r.rowIndex} className="mig-fleet-mini-row">
            <span>#{r.rowIndex}</span>
            <span>{r.vehicleName}</span>
            <span className="mig-pill">{r.outcome}</span>
          </div>
        ))}
      </div>
      <div className="mig-form-actions" style={{ marginTop: '0.85rem' }}>
        <button
          type="button"
          className="mig-btn mig-btn-navy"
          onClick={onApply}
          disabled={job.status === 'applied'}
        >
          {job.status === 'applied' ? 'Applied (idempotent)' : 'Import ready rows'}
        </button>
        <button type="button" className="mig-btn mig-btn-ghost" onClick={onClose}>
          Keep held for later
        </button>
      </div>
    </div>
  )
}

function QuotePanel({ preview, onClose }: { preview: QuotePrepPreview; onClose: () => void }) {
  return (
    <div className="mig-fleet-panel">
      <div className="mig-fleet-panel-head">
        <h3>Quote / refer preview</h3>
        <button type="button" aria-label="Close quote preview" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <p>
        Route: <strong>{preview.route}</strong> · provider mode <strong>{preview.providerMode}</strong>
      </p>
      <p className="mig-fine">
        Eligible {preview.quoteReadyIds.length} · held {preview.heldIds.length} · selected {preview.selectedIds.length}
      </p>
      <ul className="mig-fine">
        {preview.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <p className="mig-fine">
        Live QE Business Motor stays gated (`VITE_QE_BUSINESS_MOTOR_LIVE`). Ava and this toolbar share the same preview
        counts.
      </p>
      <button type="button" className="mig-btn mig-btn-ghost" onClick={onClose}>
        Close
      </button>
    </div>
  )
}

function VehicleDrawer({
  businessId,
  vehicle,
  tab,
  onTab,
  onClose,
  onChanged,
}: {
  businessId: string
  vehicle: FleetVehicle
  tab: 'details' | 'mileage' | 'cartrack' | 'cover' | 'activity'
  onTab: (t: 'details' | 'mileage' | 'cartrack' | 'cover' | 'activity') => void
  onClose: () => void
  onChanged: () => void
}) {
  const mileage = listMileage(businessId, vehicle.id)
  const fitment = getFitment(businessId, vehicle.id)

  return (
    <div className="mig-fleet-drawer" role="dialog" aria-label={`${vehicle.name} details`}>
      <div className="mig-fleet-drawer-head">
        <div>
          <h3>{vehicle.name}</h3>
          <p className="mig-fine">
            {vehicle.registration} · {vehicle.depot} · {vehicle.use}
          </p>
        </div>
        <button type="button" aria-label="Close drawer" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <div className="mig-fleet-tabs">
        {(['details', 'mileage', 'cartrack', 'cover', 'activity'] as const).map((t) => (
          <button key={t} type="button" className={tab === t ? 'is-active' : ''} onClick={() => onTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="mig-fleet-drawer-body">
        {tab === 'details' ? (
          <dl className="mig-fleet-dl">
            <dt>Make / model / year</dt>
            <dd>
              {vehicle.makeModel} · {vehicle.year}
            </dd>
            <dt>VIN</dt>
            <dd>{vehicle.vin ?? '—'}</dd>
            <dt>M&amp;M</dt>
            <dd>{vehicle.meadCode ?? 'Missing'}</dd>
            <dt>Quote readiness</dt>
            <dd>{vehicle.quoteReadiness.replace(/_/g, ' ')}</dd>
            <dt>Hold reason</dt>
            <dd>{vehicle.holdReason ?? '—'}</dd>
          </dl>
        ) : null}

        {tab === 'mileage' ? (
          <div>
            <p className="mig-fine">
              Odometer is a dated fact. QE averageKms is a monthly band — never copy absolute km into that field.
            </p>
            <ul className="mig-fleet-map-list">
              {mileage.map((r) => (
                <li key={r.id}>
                  {r.originalValue.toLocaleString()} {r.originalUnit} → {r.canonicalKm.toLocaleString()} km ·{' '}
                  {new Date(r.observedAt).toLocaleString()} · {r.sourceType} · {r.validationState}
                </li>
              ))}
              {!mileage.length ? <li className="mig-fine">No readings yet.</li> : null}
            </ul>
            <button
              type="button"
              className="mig-btn mig-btn-navy"
              onClick={() => {
                addMileageReading(businessId, {
                  vehicleId: vehicle.id,
                  originalValue: (vehicle.latestOdometerKm ?? 40000) + 120,
                  originalUnit: 'km',
                  observedAt: new Date().toISOString(),
                  sourceType: 'manual',
                  validationState: 'accepted',
                })
                onChanged()
              }}
            >
              <RefreshCw size={14} /> Add newer manual reading
            </button>
          </div>
        ) : null}

        {tab === 'cartrack' ? (
          <div>
            <p className="mig-fine">
              <Radio size={14} style={{ verticalAlign: 'middle' }} /> Product journey — not a promised live feed or
              insurer discount.
            </p>
            <dl className="mig-fleet-dl">
              <dt>Status</dt>
              <dd>{(fitment?.status ?? vehicle.trackerStatus).replace(/_/g, ' ')}</dd>
              <dt>Provider ref</dt>
              <dd>{fitment?.providerRef ?? vehicle.trackerProviderRef ?? '—'}</dd>
              <dt>Feed connected</dt>
              <dd>{fitment?.feedConnected ? 'Yes' : 'No'}</dd>
              <dt>Last feed update</dt>
              <dd>{fitment?.feedLastUpdate ? new Date(fitment.feedLastUpdate).toLocaleString() : '—'}</dd>
              <dt>Notes</dt>
              <dd>{fitment?.notes ?? '—'}</dd>
            </dl>
            <div className="mig-form-actions">
              <button
                type="button"
                className="mig-btn mig-btn-mint"
                onClick={() => {
                  advanceFitment(businessId, vehicle.id, 'requested')
                  onChanged()
                }}
              >
                Request fitment
              </button>
              <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}/cartrack`}>
                Cartrack packages <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        ) : null}

        {tab === 'cover' ? (
          <dl className="mig-fleet-dl">
            <dt>Cover status</dt>
            <dd>{vehicle.coverStatus.replace(/_/g, ' ')}</dd>
            <dt>Insured value</dt>
            <dd>
              {vehicle.insuredValueZar != null
                ? `R${vehicle.insuredValueZar.toLocaleString()} (${vehicle.valuationBasis ?? 'unknown'})`
                : 'Missing value — not summed into portfolio insured'}
            </dd>
            <dt>Renewal</dt>
            <dd>{vehicle.renewalDate ?? '—'}</dd>
          </dl>
        ) : null}

        {tab === 'activity' ? (
          <p className="mig-fine">
            Quotes, referrals, tasks and documents link back to this business and vehicle. Sample mode does not write
            live broker tasks.
          </p>
        ) : null}
      </div>
    </div>
  )
}
