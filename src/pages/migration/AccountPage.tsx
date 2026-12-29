import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, KeyRound, LogIn } from 'lucide-react'
import { PasswordField } from '@/components/PasswordField'
import { updatePassword } from '@/lib/supabase/accounts'
import { supabase } from '@/lib/supabase/client'
import { PageHero } from './components/PageHero'
import { ensureMyMailbox } from './ava/services/mailbox'
import { useMigrationSession } from './lib/useMigrationSession'
import { useRestrictedLinks } from './lib/useRestrictedLinks'
import { ACCESS_ROLE_LABEL } from '@/lib/access'
import { ACCOUNT, APP_BASE, avaPath, signInPath, SYSTEMS } from '@/lib/routes'

function ChangePasswordForm({ email }: { email: string }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setDone(false)
    if (!supabase) return setError('This build has no Supabase connection.')
    if (next !== confirm) return setError('New passwords do not match.')
    if (next === current) return setError('Choose a password different from your current one.')
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password: current })
      if (authError) throw new Error('Your current password is incorrect.')
      await updatePassword(next)
      setDone(true)
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (err) {
      setError((err as Error).message || 'Could not change password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
      <PasswordField
        id="acct-current"
        label="Current password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        autoComplete="current-password"
        required
      />
      <PasswordField
        id="acct-new"
        label="New password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        autoComplete="new-password"
        minLength={8}
        required
        hint="At least 8 characters."
      />
      <PasswordField
        id="acct-confirm"
        label="Confirm new password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        autoComplete="new-password"
        minLength={8}
        required
      />
      {error && <p className="field-error" role="alert">{error}</p>}
      {done && (
        <p className="mig-auth-ok" role="status">
          Password changed. Use your new password next time you log in.
        </p>
      )}
      <button type="submit" className="mig-btn mig-btn-navy" disabled={busy || !current || next.length < 8}>
        <KeyRound size={16} aria-hidden /> {busy ? 'Saving…' : 'Change password'}
      </button>
      <p className="mig-fine">
        Forgot your current password?{' '}
        <Link to={`/forgot-password?next=${encodeURIComponent(ACCOUNT)}`} style={{ color: 'var(--mig-navy)', fontWeight: 700 }}>
          Send a reset link
        </Link>
      </p>
    </form>
  )
}

/** Role-test panel: who the live login is, what role the app resolves, and password management. */
export default function MigrationAccountPage() {
  const s = useMigrationSession()
  const { access, links } = useRestrictedLinks()
  const { hash } = useLocation()

  useEffect(() => {
    if (hash === '#password') document.getElementById('password')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash, s.status])

  const [mailAddress, setMailAddress] = useState<string | null>(null)
  useEffect(() => {
    if (s.status !== 'signed_in') return setMailAddress(null)
    let live = true
    void ensureMyMailbox()
      .then((mb) => live && setMailAddress(mb.source === 'database' ? mb.address : null))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [s.status, s.authUserId])

  const rows: [string, string | null | undefined][] = [
    ['Status', s.status === 'signed_in' ? 'Signed in' : s.status === 'guest' ? 'Guest (this browser session)' : 'Signed out'],
    ['Name', s.me?.full_name],
    ['Role', s.roleLabel],
    ...(access.role ? ([['Site access', ACCESS_ROLE_LABEL[access.role]]] as [string, string][]) : []),
    ['Login email', s.status === 'signed_in' ? s.email : null],
    ['Member mail', mailAddress],
    ['Workspace', s.me?.organisation?.name],
  ]
  const technical: [string, string | null | undefined][] = [
    ['Raw role', s.me?.role],
    ['Brokerage role', s.me?.member_role],
    ['Platform role', s.me?.platform_role],
    ['Home route', s.me?.home],
    ['Auth user id', s.authUserId],
  ]

  return (
    <>
      <PageHero title="Account" crumbs={[{ label: 'Account' }]} />
      <section className="mig-section">
        <div className="mig-wrap mig-account-grid">
          <div className="mig-auth-card">
            <h2 className="mig-account-h">Who you are</h2>
            {s.status !== 'signed_in' && (
              <p className="mig-account-note">
                {s.status === 'guest'
                  ? 'You are browsing as a guest. The role below is the demo persona the app is using.'
                  : 'You are not logged in. The role below is the demo persona the app is using.'}
              </p>
            )}
            <dl className="mig-account-dl">
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v || '—'}</dd>
                </div>
              ))}
            </dl>
            <details className="mig-account-tech">
              <summary>Technical details</summary>
              <dl className="mig-account-dl">
                {technical.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v || '—'}</dd>
                  </div>
                ))}
              </dl>
            </details>
            <div className="mig-form-actions" style={{ marginTop: '1.25rem' }}>
              {s.status === 'signed_in' ? (
                <>
                  <Link className="mig-btn mig-btn-navy" to={avaPath('desk')}>
                    Open Ava Work <ArrowRight size={16} />
                  </Link>
                  <Link className="mig-btn mig-btn-ghost" to={APP_BASE}>
                    My App
                  </Link>
                  <Link className="mig-btn mig-btn-ghost" to="/pets/my">
                    My Pets
                  </Link>
                  {links.length > 0 && (
                    <Link className="mig-btn mig-btn-ghost" to={SYSTEMS}>
                      Systems
                    </Link>
                  )}
                  <button type="button" className="mig-btn mig-btn-ghost" onClick={() => s.signOut()} disabled={s.signingOut}>
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link className="mig-btn mig-btn-navy" to={signInPath(ACCOUNT)}>
                    <LogIn size={16} aria-hidden /> Log in
                  </Link>
                  <Link className="mig-btn mig-btn-ghost" to={avaPath('desk')}>
                    Open Ava Work <ArrowRight size={16} />
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="mig-auth-card" id="password">
            <h2 className="mig-account-h">Change password</h2>
            {s.status === 'signed_in' && s.email ? (
              <ChangePasswordForm email={s.email} />
            ) : (
              <p className="mig-account-note">Log in to change your password.</p>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
