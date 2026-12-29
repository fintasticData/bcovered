import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ACCESS_ROLE_LABEL,
  ACCESS_ROLE_SUMMARY,
  listAccessGrants,
  setAccessGrant,
  type AccessRole,
} from '@/lib/access'
import { ACCOUNT, SYSTEMS } from '@/lib/routes'
import { PageHero } from './components/PageHero'

type Assignable = Exclude<AccessRole, 'system_owner'>
const KEY = ['supabase', 'site_access_list']

/** System owner: assign Development and MCP access roles. */
export default function AccessPage() {
  const qc = useQueryClient()
  const grants = useQuery({ queryKey: KEY, queryFn: listAccessGrants })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Assignable>('developer')
  const [notice, setNotice] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: (v: { email: string; role: Assignable | null }) => setAccessGrant(v.email, v.role),
    onMutate: () => setNotice(null),
    onSuccess: (_d, v) => {
      setNotice(v.role ? `${v.email} is now ${ACCESS_ROLE_LABEL[v.role]}.` : `Removed access for ${v.email}.`)
      void qc.invalidateQueries({ queryKey: KEY })
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate({ email: email.trim(), role }, { onSuccess: () => setEmail('') })
  }

  return (
    <>
      <PageHero title="Access roles" crumbs={[{ label: 'Account', to: ACCOUNT }, { label: 'Systems', to: SYSTEMS }, { label: 'Access roles' }]} />
      <section className="mig-section">
        <div className="mig-wrap mig-account-grid">
          <div className="mig-auth-card">
            <h2 className="mig-account-h">People with access</h2>
            <p className="mig-account-note">Everyone can use the public site, Ava and My App. These roles open restricted areas.</p>
            {grants.isPending ? <p className="mig-account-note">Loading…</p> : null}
            {grants.error ? (
              <p className="field-error" role="alert">
                {(grants.error as Error).message}
              </p>
            ) : null}
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {(grants.data ?? []).map((g) => (
                <li
                  key={g.user_id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.6rem',
                    padding: '0.75rem 0',
                    borderBottom: '1px solid var(--mig-line)',
                  }}
                >
                  <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <strong style={{ display: 'block', color: 'var(--mig-navy)' }}>{g.full_name || g.email}</strong>
                    <span className="mig-fine">{g.email}</span>
                  </div>
                  {g.role === 'system_owner' ? (
                    <span className="mig-acct-role" style={{ fontSize: '0.8rem' }}>
                      {ACCESS_ROLE_LABEL.system_owner}
                    </span>
                  ) : (
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <select
                        className="field"
                        aria-label={`Role for ${g.email}`}
                        value={g.role}
                        disabled={save.isPending}
                        onChange={(e) => save.mutate({ email: g.email, role: e.target.value as Assignable })}
                      >
                        <option value="developer">Developer</option>
                        <option value="operator">Operator</option>
                      </select>
                      <button
                        type="button"
                        className="mig-auth-link"
                        style={{ marginTop: 0 }}
                        disabled={save.isPending}
                        onClick={() => save.mutate({ email: g.email, role: null })}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {save.error ? (
              <p className="field-error" role="alert" style={{ marginTop: '0.75rem' }}>
                {(save.error as Error).message}
              </p>
            ) : null}
            {notice ? (
              <p className="mig-auth-ok" role="status" style={{ marginTop: '0.75rem' }}>
                {notice}
              </p>
            ) : null}
          </div>

          <div className="mig-auth-card">
            <h2 className="mig-account-h">Give someone access</h2>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="access-email" className="field-label">
                  Account email
                </label>
                <input
                  id="access-email"
                  type="email"
                  className="field"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <label htmlFor="access-role" className="field-label">
                  Role
                </label>
                <select id="access-role" className="field" value={role} onChange={(e) => setRole(e.target.value as Assignable)}>
                  <option value="developer">Developer</option>
                  <option value="operator">Operator</option>
                </select>
              </div>
              <button type="submit" className="mig-btn mig-btn-navy" disabled={save.isPending || !email.trim()}>
                {save.isPending ? 'Saving…' : 'Save access'}
              </button>
            </form>
            <dl className="mig-account-dl" style={{ marginTop: '1.25rem' }}>
              {(Object.keys(ACCESS_ROLE_LABEL) as AccessRole[]).map((r) => (
                <div key={r}>
                  <dt>{ACCESS_ROLE_LABEL[r]}</dt>
                  <dd>{ACCESS_ROLE_SUMMARY[r]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  )
}
