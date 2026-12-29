import { Link } from 'react-router-dom'
import { ACCOUNT, signInPath } from '@/lib/routes'
import { Hero } from './components/site'
import { OTHER_LINKS } from './content/website'
import { useMigrationSession } from './lib/useMigrationSession'
import { useRestrictedLinks } from './lib/useRestrictedLinks'

export default function OtherPage() {
  const s = useMigrationSession()
  const { links } = useRestrictedLinks()
  const signedIn = s.status === 'signed_in'
  return (
    <>
      <Hero title="Other" lead="More from BCovered, including pet insurance, trackers, business cover and your account." />
      <section className="band tight">
        <div className="wrap">
          <div className="other-grid">
            {OTHER_LINKS.map((l) => (
              <Link key={l.to} to={l.to}>
                <h2>{l.title}</h2>
                <p>{l.body}</p>
              </Link>
            ))}
            <Link to={signedIn ? ACCOUNT : signInPath('/other')}>
              <h2>{signedIn ? 'Account' : 'Log in'}</h2>
              <p>{signedIn ? `Manage your account${s.email ? ` for ${s.email}` : ''}.` : 'Sign in to your BCovered account.'}</p>
            </Link>
            {links.map((l) => (
              <Link key={l.to} to={l.to}>
                <h2>{l.label}</h2>
                <p>Available with your access role.</p>
              </Link>
            ))}
          </div>
          {signedIn && (
            <div className="more">
              <button type="button" className="bc-btn line" onClick={() => s.signOut()} disabled={s.signingOut}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
