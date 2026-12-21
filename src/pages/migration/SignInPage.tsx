import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, UserRound } from 'lucide-react'
import { AuthForm } from '@/pages/auth/SignInPage'
import { PageHero } from './components/PageHero'
import { migrationGuest, safeNext, useMigrationSession } from './lib/useMigrationSession'

/** Migration-site login: same Supabase Auth as the main site, plus a browser-session guest option. */
export default function MigrationSignInPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const s = useMigrationSession()
  const next = safeNext(params.get('next'), '/migration')
  const afterLogin = safeNext(params.get('next'), '/migration/account')
  const signUp = params.get('mode') === 'sign_up'

  const continueAsGuest = () => {
    migrationGuest.set(true)
    navigate(next)
  }

  return (
    <>
      <PageHero title={signUp ? 'Create account' : 'Log in'} crumbs={[{ label: 'Log in' }]} />
      <section className="mig-section">
        <div className="mig-wrap mig-auth-wrap">
          <div className="mig-auth-card">
            {s.status === 'signed_in' ? (
              <div className="mig-auth-signed">
                <p>
                  You are signed in as <strong>{s.email}</strong>
                  {s.roleLabel ? <> · {s.roleLabel}</> : null}.
                </p>
                <div className="mig-form-actions">
                  <Link className="mig-btn mig-btn-navy" to="/migration/account">
                    Account &amp; role <ArrowRight size={16} />
                  </Link>
                  <button type="button" className="mig-btn mig-btn-ghost" onClick={() => s.signOut('/migration/sign-in')}>
                    Sign out
                  </button>
                </div>
              </div>
            ) : (
              <>
                <AuthForm
                  defaultMode={signUp ? 'sign_up' : 'sign_in'}
                  forgotHref={`/forgot-password?next=${encodeURIComponent('/migration/account')}`}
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
