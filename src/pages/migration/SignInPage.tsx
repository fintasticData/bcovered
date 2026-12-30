import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, UserRound } from 'lucide-react'
import { ACCOUNT, avaPath, DEV_SIGN_IN, isDevSignInRequest, SIGN_IN, signInPath, SITE_HOME } from '@/lib/routes'
import { AuthForm } from '@/pages/auth/SignInPage'
import { PageHero } from './components/PageHero'
import { initials, migrationGuest, safeNext, useMigrationSession } from './lib/useMigrationSession'

/** Migration-site login: same Supabase Auth as the main site, plus a browser-session guest option. */
export default function MigrationSignInPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const s = useMigrationSession()
  const next = safeNext(params.get('next'), SITE_HOME)
  const afterLogin = safeNext(params.get('next'), ACCOUNT)
  const signUp = params.get('mode') === 'sign_up'
  const signedIn = s.status === 'signed_in'
  const continueTo = params.get('next') ? afterLogin : avaPath('desk')
  const resume = Boolean(params.get('next'))

  if (isDevSignInRequest(params)) return <Navigate to={`${DEV_SIGN_IN}?${params.toString()}`} replace />

  const continueAsGuest = () => {
    migrationGuest.set(true)
    navigate(next)
  }

  if (!s.restored) {
    return (
      <>
        <PageHero title="Log in" crumbs={[{ label: 'Log in' }]} />
        <section className="mig-section mig-auth-section">
          <div className="mig-wrap mig-auth-wrap">
            <div className="mig-auth-card">
              <p className="mig-fine" role="status">Checking your sign-in…</p>
            </div>
          </div>
        </section>
      </>
    )
  }

  if (signedIn && resume) return <Navigate to={afterLogin} replace />

  return (
    <>
      <PageHero
        title={signedIn ? 'You’re logged in' : signUp ? 'Create account' : 'Log in'}
        crumbs={[{ label: signedIn ? 'Logged in' : 'Log in' }]}
      />
      <section className={signedIn ? 'mig-section mig-section-tight mig-auth-section' : 'mig-section mig-auth-section'}>
        <div className="mig-wrap mig-auth-wrap">
          <div className="mig-auth-card">
            {signedIn ? (
              <div className="mig-auth-signed">
                <div className="mig-auth-who">
                  <span className="mig-acct-avatar" aria-hidden>
                    {initials(s.name)}
                  </span>
                  <div>
                    <strong>{s.name || s.email}</strong>
                    <span>
                      {s.email}
                      {s.roleLabel ? ` · ${s.roleLabel}` : ''}
                    </span>
                  </div>
                </div>
                <div className="mig-form-actions">
                  <Link className="mig-btn mig-btn-navy" to={continueTo}>
                    Continue <ArrowRight size={16} />
                  </Link>
                  <Link className="mig-btn mig-btn-ghost" to={ACCOUNT}>
                    Account &amp; role
                  </Link>
                </div>
                <button type="button" className="mig-auth-link" onClick={() => s.signOut(SIGN_IN)}>
                  Not you? Sign out
                </button>
              </div>
            ) : (
              <>
                <AuthForm
                  defaultMode={signUp ? 'sign_up' : 'sign_in'}
                  forgotHref={`/forgot-password?next=${encodeURIComponent(afterLogin)}`}
                  confirmPath={signInPath(afterLogin)}
                  onDone={() => {
                    migrationGuest.set(false)
                    navigate(afterLogin)
                  }}
                />
                <div className="mig-auth-divider" role="separator">
                  <span>or</span>
                </div>
                <button type="button" className="mig-btn mig-btn-ghost mig-auth-guest" onClick={continueAsGuest}>
                  <UserRound size={16} aria-hidden /> Continue as guest
                </button>
                <p className="mig-fine" style={{ marginTop: '0.75rem' }}>
                  Guests can browse, compare and try Ava with sample data. Log in to see your own cover and inbox.
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
