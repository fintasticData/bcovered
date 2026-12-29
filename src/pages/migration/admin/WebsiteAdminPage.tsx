import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSiteAccess } from '@/lib/access'
import { ACCOUNT, SYSTEMS } from '@/lib/routes'
import { PageHero } from '../components/PageHero'
import { FORMS, formFields } from '../forms/formSpec'
import { EMAIL } from '../forms/validate'
import { adminApi, when, type PrivacyRequest, type Settings, type Submission } from './adminApi'
import { NewsAdmin } from './NewsAdmin'
import { Problem } from './Problem'
import './admin.css'

const TABS = [
  { id: 'submissions', label: 'Submissions' },
  { id: 'privacy', label: 'Privacy requests' },
  { id: 'news', label: 'News' },
  { id: 'settings', label: 'Settings' },
] as const

const FORM_LABEL = { car: 'Car', home_contents: 'Home contents', building: 'Building', contact: 'Contact' }
const SUB_STATUS = { new: 'New', in_progress: 'In progress', closed: 'Closed' }
const PI_STATUS = { new: 'New', verifying: 'Verifying identity', completed: 'Completed', rejected: 'Rejected' }


function Handling<S extends string>({ id, options, status, notes, save }: { id: string; options: Record<S, string>; status: S; notes: string | null; save: (v: { status: S; notes: string | null }) => Promise<unknown> }) {
  const [s, setS] = useState(status)
  const [n, setN] = useState(notes ?? '')
  const m = useMutation({ mutationFn: () => save({ status: s, notes: n.trim() || null }) })
  return (
    <form
      className="wa-form"
      onSubmit={(e) => {
        e.preventDefault()
        m.mutate()
      }}
    >
      <div>
        <label className="field-label" htmlFor={`${id}-status`}>Status</label>
        <select id={`${id}-status`} className="field" value={s} onChange={(e) => setS(e.target.value as S)}>
          {(Object.keys(options) as S[]).map((k) => (
            <option key={k} value={k}>{options[k]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-notes`}>Notes</label>
        <textarea id={`${id}-notes`} className="field" rows={3} value={n} onChange={(e) => setN(e.target.value)} />
      </div>
      <Problem error={m.error} />
      {m.isSuccess && <p className="mig-auth-ok" role="status">Saved.</p>}
      <div className="wa-row">
        <button className="mig-btn mig-btn-navy" type="submit" disabled={m.isPending}>{m.isPending ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

function SubmissionDetail({ s, refresh }: { s: Submission; refresh: () => void }) {
  const access = useSiteAccess()
  const reveal = useMutation({ mutationFn: () => adminApi.revealId(s.id) })
  const spec = FORMS[s.form_type]
  const rows = formFields(spec).filter((f) => s.answers[f.name] !== undefined)
  return (
    <div className="wa-card">
      <h2 className="mig-account-h">{s.first_name} {s.surname}</h2>
      <p className="wa-meta">{s.reference} · {FORM_LABEL[s.form_type]} · {when(s.created_at)}</p>
      <dl className="wa-dl">
        {rows.map((f) => {
          const v = s.answers[f.name]
          return (
            <div key={f.name} style={{ display: 'contents' }}>
              <dt>{f.label}</dt>
              <dd>{Array.isArray(v) ? v.join(', ') : v}</dd>
            </div>
          )
        })}
        {s.id_number_last4 && (
          <>
            <dt>ID number</dt>
            <dd>
              {reveal.data ?? `•••••••••${s.id_number_last4}`}{' '}
              {access.role === 'system_owner' && !reveal.data && (
                <button type="button" className="mig-auth-link" style={{ marginTop: 0 }} disabled={reveal.isPending} onClick={() => reveal.mutate()}>
                  Show
                </button>
              )}
              <Problem error={reveal.error} />
            </dd>
          </>
        )}
        <dt>Processing consent</dt>
        <dd>{when(s.processing_consent_at)} ({s.consent_version})</dd>
        <dt>Marketing consent</dt>
        <dd>{s.marketing_consent ? `Yes, ${when(s.marketing_consent_at)}` : 'No'}</dd>
      </dl>
      <Handling id="sub" options={SUB_STATUS} status={s.status} notes={s.notes} save={async (v) => { await adminApi.updateSubmission(s.id, v); refresh() }} />
    </div>
  )
}

function Submissions() {
  const qc = useQueryClient()
  const key = ['website-admin', 'submissions']
  const q = useQuery({ queryKey: key, queryFn: adminApi.submissions })
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const items = (q.data ?? []).filter((s) => !filter || s.status === filter)
  const current = q.data?.find((s) => s.id === selected)
  return (
    <div className="wa-grid">
      <div className="wa-card">
        <label className="field-label" htmlFor="sub-filter">Show</label>
        <select id="sub-filter" className="field" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All submissions</option>
          {Object.entries(SUB_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {q.isPending && <p className="mig-account-note">Loading…</p>}
        <Problem error={q.error} />
        {q.isSuccess && !items.length && <p className="mig-account-note">No submissions yet. Website form submissions appear here.</p>}
        <ul className="wa-list">
          {items.map((s) => (
            <li key={s.id}>
              <button type="button" aria-current={s.id === selected} onClick={() => setSelected(s.id)}>
                <strong>{s.first_name} {s.surname}</strong>
                <span className="wa-meta">{FORM_LABEL[s.form_type]} · {s.reference} · {when(s.created_at)}</span>
                <span className={`wa-pill is-${s.status}`}>{SUB_STATUS[s.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {current ? (
        <SubmissionDetail key={current.id} s={current} refresh={() => void qc.invalidateQueries({ queryKey: key })} />
      ) : (
        <div className="wa-card"><p className="mig-account-note">Choose a submission to see the full answers.</p></div>
      )}
    </div>
  )
}

function Privacy() {
  const qc = useQueryClient()
  const key = ['website-admin', 'privacy']
  const q = useQuery({ queryKey: key, queryFn: adminApi.privacy })
  const [selected, setSelected] = useState<string | null>(null)
  const current: PrivacyRequest | undefined = q.data?.find((r) => r.id === selected)
  return (
    <div className="wa-grid">
      <div className="wa-card">
        <h2 className="mig-account-h">Requests</h2>
        {q.isPending && <p className="mig-account-note">Loading…</p>}
        <Problem error={q.error} />
        {q.isSuccess && !q.data.length && <p className="mig-account-note">No privacy requests yet.</p>}
        <ul className="wa-list">
          {(q.data ?? []).map((r) => (
            <li key={r.id}>
              <button type="button" aria-current={r.id === selected} onClick={() => setSelected(r.id)}>
                <strong>{r.contact}</strong>
                <span className="wa-meta">{r.reference} · {when(r.created_at)}</span>
                <span className={`wa-pill is-${r.status}`}>{PI_STATUS[r.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="wa-card">
        {current ? (
          <>
            <h2 className="mig-account-h">{current.reference}</h2>
            <p className="mig-account-note">Confirm the requester’s identity before sharing or changing any details.</p>
            <dl className="wa-dl">
              <dt>{current.contact_kind === 'email' ? 'Email' : 'Cell'}</dt>
              <dd>{current.contact}</dd>
              <dt>Received</dt>
              <dd>{when(current.created_at)}</dd>
            </dl>
            <Handling key={current.id} id="pi" options={PI_STATUS} status={current.status} notes={current.notes} save={async (v) => { await adminApi.updatePrivacy(current.id, v); void qc.invalidateQueries({ queryKey: key }) }} />
          </>
        ) : (
          <p className="mig-account-note">Choose a request to handle it.</p>
        )}
      </div>
    </div>
  )
}

function SettingsForm({ initial }: { initial: Settings }) {
  const qc = useQueryClient()
  const people = useQuery({ queryKey: ['website-admin', 'assignees'], queryFn: adminApi.assignees })
  const [assignee, setAssignee] = useState(initial.assignee_member_id ?? '')
  const [email, setEmail] = useState(initial.privacy_email ?? '')
  const m = useMutation({
    mutationFn: () => {
      const e = email.trim()
      if (e && !EMAIL.test(e)) throw new Error('Enter a valid privacy email address.')
      if (!assignee) throw new Error('Choose who receives new enquiries.')
      return adminApi.saveSettings({ assignee_member_id: assignee, privacy_email: e || null })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['website-admin', 'settings'] })
      void qc.invalidateQueries({ queryKey: ['website', 'settings'] })
    },
  })
  return (
    <form className="wa-card wa-form" style={{ maxWidth: 560 }} onSubmit={(e: FormEvent) => { e.preventDefault(); m.mutate() }}>
      <h2 className="mig-account-h">Website settings</h2>
      <div>
        <label className="field-label" htmlFor="set-assignee">New enquiries go to</label>
        <select id="set-assignee" className="field" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">Choose a team member</option>
          {(people.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select>
        <Problem error={people.error} />
      </div>
      <div>
        <label className="field-label" htmlFor="set-email">Privacy email</label>
        <input id="set-email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="privacy@example.co.za" />
        <p className="wa-meta">Shown on the Personal Information page.</p>
      </div>
      <Problem error={m.error} />
      {m.isSuccess && <p className="mig-auth-ok" role="status">Settings saved.</p>}
      <div className="wa-row">
        <button className="mig-btn mig-btn-navy" type="submit" disabled={m.isPending}>{m.isPending ? 'Saving…' : 'Save settings'}</button>
      </div>
    </form>
  )
}

function SettingsTab() {
  const q = useQuery({ queryKey: ['website-admin', 'settings'], queryFn: adminApi.settings })
  if (q.isPending) return <p className="mig-account-note">Loading…</p>
  if (q.error) return <Problem error={q.error} />
  return <SettingsForm initial={q.data} />
}

export default function WebsiteAdminPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'submissions'
  return (
    <>
      <PageHero title="Website admin" crumbs={[{ label: 'Account', to: ACCOUNT }, { label: 'Systems', to: SYSTEMS }, { label: 'Website admin' }]} />
      <section className="mig-section">
        <div className="mig-wrap">
          <div className="wa-tabs" role="tablist" aria-label="Website admin">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" id={`wa-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="wa-panel" onClick={() => setParams({ tab: t.id }, { replace: true })}>
                {t.label}
              </button>
            ))}
          </div>
          <div id="wa-panel" role="tabpanel" aria-labelledby={`wa-tab-${tab}`}>
            {tab === 'submissions' && <Submissions />}
            {tab === 'privacy' && <Privacy />}
            {tab === 'news' && <NewsAdmin />}
            {tab === 'settings' && <SettingsTab />}
          </div>
        </div>
      </section>
    </>
  )
}
