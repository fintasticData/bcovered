import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ACCOUNT, SYSTEMS } from '@/lib/routes'
import { Hero } from '../components/site'
import { confirmCover, linkSubmission, loadProfileOps, saveProfileOpsSettings } from '../profile/profileApi'
import type { CoverId } from '../profile/types'
import './admin.css'

const TABS = [
  { id: 'requests', label: 'Quote requests' },
  { id: 'picks', label: 'Picks' },
  { id: 'closures', label: 'Closed cover' },
  { id: 'documents', label: 'Documents' },
  { id: 'catalogues', label: 'Catalogues' },
  { id: 'settings', label: 'Settings' },
] as const

type Tab = (typeof TABS)[number]['id']

export default function ProfileOpsPage() {
  const [tab, setTab] = useState<Tab>('requests')
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [status, setStatus] = useState('all')
  const [cover, setCover] = useState('all')
  const [days, setDays] = useState(30)
  const [allInOne, setAllInOne] = useState(true)
  const [retention, setRetention] = useState(365)
  const [customerId, setCustomerId] = useState('')
  const [closeCover, setCloseCover] = useState<CoverId>('vehicle')

  const reload = () => loadProfileOps().then((row) => {
    setData(row)
    const settings = row.settings as { quoteValidDays?: number; allInOneVisible?: boolean; documentRetentionDays?: number } | undefined
    if (settings) {
      setDays(settings.quoteValidDays ?? 30)
      setAllInOne(settings.allInOneVisible !== false)
      setRetention(settings.documentRetentionDays ?? 365)
    }
  }).catch((err: Error) => setError(err.message))

  useEffect(() => { void reload() }, [])

  const requests = useMemo(() => {
    const rows = (data?.requests as Record<string, unknown>[] | undefined) ?? []
    return rows.filter((r) => (status === 'all' || r.status === status) && (cover === 'all' || String(r.cover ?? '').toLowerCase().includes(cover)))
  }, [data, status, cover])

  const saveSettings = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await saveProfileOpsSettings(days, allInOne, retention)
      setNotice('Settings saved.')
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <>
      <Hero title="Profile records" lead="Classified queues over quote requests, picks, closed cover, catalogues and documents." />
      <section className="band tight">
        <div className="wrap">
          <div className="wa-tabs">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
            <Link className="bc-btn line" to={SYSTEMS}>Systems</Link>
            <Link className="bc-btn line" to={`${ACCOUNT}/mail`}>Desk mail</Link>
            <Link className="bc-btn line" to={`${ACCOUNT}/website`}>Website admin</Link>
          </div>
          {error && <p className="bad" role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {!data && !error && <p>Loading records…</p>}

          {tab === 'requests' && data && (
            <div className="wa-card">
              <div className="wa-row">
                <label>Status
                  <select className="field" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="all">All</option>
                    {['submitted', 'with_broker', 'offers_ready', 'accepted'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label>Cover
                  <select className="field" value={cover} onChange={(e) => setCover(e.target.value)}>
                    <option value="all">All</option>
                    <option value="car">Car</option>
                    <option value="content">Contents</option>
                    <option value="build">Building</option>
                  </select>
                </label>
              </div>
              <p className="wa-meta">{requests.length} of {((data.requests as unknown[]) ?? []).length} requests</p>
              <ul className="wa-list">
                {requests.map((r) => (
                  <li key={String(r.id)}>
                    <strong>{String(r.reference)}</strong>
                    <span className="wa-meta">{String(r.cover)} · {String(r.status)}</span>
                  </li>
                ))}
              </ul>
              <h3>Website submissions</h3>
              <ul className="wa-list">
                {((data.submissions as Record<string, unknown>[]) ?? []).map((s) => (
                  <li key={String(s.id)}>
                    <strong>{String(s.reference)}</strong>
                    <span className="wa-meta">{String(s.form)} · {String(s.email)}</span>
                    <button type="button" className="bc-btn line" onClick={() => void linkSubmission(String(s.id)).then(() => { setNotice('Submission linked.'); return reload() }).catch((err: Error) => setError(err.message))}>
                      Link to customer
                    </button>
                  </li>
                ))}
                {!((data.submissions as unknown[]) ?? []).length && <li className="wa-meta">No website submissions yet.</li>}
              </ul>
            </div>
          )}

          {tab === 'picks' && data && (
            <div className="wa-card">
              <ul className="wa-list">
                {((data.picks as Record<string, unknown>[]) ?? []).map((r) => (
                  <li key={String(r.id)}><strong>{String(r.reference)}</strong><span className="wa-meta">{String(r.cover)} · offer {String(r.pickedOfferId ?? '—')}</span></li>
                ))}
                {!((data.picks as unknown[]) ?? []).length && <li className="wa-meta">No picks yet.</li>}
              </ul>
            </div>
          )}

          {tab === 'closures' && data && (
            <div className="wa-card">
              <form className="wa-form" onSubmit={(e) => {
                e.preventDefault()
                void confirmCover(customerId, closeCover).then(() => { setNotice('Cover confirmed.'); return reload() }).catch((err: Error) => setError(err.message))
              }}>
                <label className="field-label" htmlFor="close-customer">Customer id</label>
                <input id="close-customer" className="field" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required />
                <label className="field-label" htmlFor="close-cover">Cover</label>
                <select id="close-cover" className="field" value={closeCover} onChange={(e) => setCloseCover(e.target.value as CoverId)}>
                  <option value="vehicle">Vehicle</option>
                  <option value="contents">Home contents</option>
                  <option value="building">Building</option>
                </select>
                <button className="bc-btn navy" type="submit">Confirm closed cover</button>
              </form>
              <p className="wa-meta">Closed step stays off until a placed in-force policy exists, or you confirm here.</p>
              <ul className="wa-list">
                {((data.policies as Record<string, unknown>[]) ?? []).map((p) => (
                  <li key={String(p.id)}>
                    <strong>{String(p.policyNumber)}</strong>
                    <span className="wa-meta">{String(p.coverType)} · {String(p.origin)} · {String(p.status)} · {String(p.customerId)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'documents' && data && (
            <div className="wa-card">
              <p className="wa-meta">Default retention 365 days. Scan status stays unchecked until a scanner exists. Files stay in private media-docs.</p>
              <ul className="wa-list">
                {((data.documents as Record<string, unknown>[]) ?? []).map((d) => (
                  <li key={String(d.id)}>
                    <strong>{String(d.fileName)}</strong>
                    <span className="wa-meta">{String(d.cover || 'Cover not set')} · {String(d.scanStatus)} · keep until {String(d.retainUntil ?? '—')}</span>
                  </li>
                ))}
                {!((data.documents as unknown[]) ?? []).length && <li className="wa-meta">No customer uploads yet.</li>}
              </ul>
            </div>
          )}

          {tab === 'catalogues' && data && (
            <div className="wa-grid">
              <div className="wa-card">
                <h2>Vehicles</h2>
                <p className="wa-meta">{((data.vehicles as unknown[]) ?? []).length} rows. Empty lists fall back to typing on the quote form.</p>
                <ul className="wa-list">
                  {((data.vehicles as Record<string, unknown>[]) ?? []).slice(0, 40).map((v) => (
                    <li key={String(v.id)}><strong>{String(v.make)} {String(v.model)}</strong><span className="wa-meta">{String(v.variant)}</span></li>
                  ))}
                </ul>
              </div>
              <div className="wa-card">
                <h2>Suburbs</h2>
                <p className="wa-meta">{((data.suburbs as unknown[]) ?? []).length} rows.</p>
                <ul className="wa-list">
                  {((data.suburbs as Record<string, unknown>[]) ?? []).slice(0, 40).map((s) => (
                    <li key={String(s.id)}><strong>{String(s.suburb)}</strong><span className="wa-meta">{String(s.postalCode)}</span></li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form className="wa-card wa-form" onSubmit={(e) => void saveSettings(e)}>
              <label className="field-label" htmlFor="quote-days">Quote validity (days)</label>
              <input id="quote-days" className="field" type="number" min={1} max={90} value={days} onChange={(e) => setDays(Number(e.target.value))} />
              <label className="bcp-toggle">
                <input type="checkbox" checked={allInOne} onChange={(e) => setAllInOne(e.target.checked)} />
                Show all-in-one on Insured items
              </label>
              <label className="field-label" htmlFor="retain-days">Document retention (days)</label>
              <input id="retain-days" className="field" type="number" min={30} max={3650} value={retention} onChange={(e) => setRetention(Number(e.target.value))} />
              <p className="wa-meta">Notification defaults: email quotes-ready on, WhatsApp off, renewal reminder off.</p>
              <button className="bc-btn navy" type="submit">Save settings</button>
            </form>
          )}
        </div>
      </section>
    </>
  )
}
