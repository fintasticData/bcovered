import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AppWindow, KeyRound, LayoutGrid, LogIn, LogOut, PawPrint, UserRound } from 'lucide-react'
import { ACCESS_ROLE_LABEL } from '@/lib/access'
import { ACCOUNT, APP_BASE, avaPath, SIGN_IN, signInPath, SITE_HOME } from '@/lib/routes'
import { initials, migrationGuest, useMigrationSession } from '../lib/useMigrationSession'
import { useRestrictedLinks } from '../lib/useRestrictedLinks'

function signInHref(pathname: string) {
  return signInPath(pathname === SITE_HOME || pathname === SIGN_IN ? undefined : pathname)
}

/** Header login entry: "Log in" when signed out, "Guest" chip for guests, avatar menu when signed in. */
export function MigrationAccountButton() {
  const s = useMigrationSession()
  const { access, links } = useRestrictedLinks()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  if (pathname.startsWith(SIGN_IN)) return null

  if (s.status === 'signed_out') {
    return (
      <Link className="mig-login-btn" to={signInHref(pathname)}>
        <LogIn size={16} aria-hidden />
        <span>Log in</span>
      </Link>
    )
  }

  if (s.status === 'guest') {
    return (
      <Link className="mig-login-btn is-guest" to={signInHref(pathname)} title="Browsing as guest. Log in">
        <UserRound size={16} aria-hidden />
        <span>Guest · Log in</span>
      </Link>
    )
  }

  return (
    <div className="mig-acct" ref={ref}>
      <button
        type="button"
        className="mig-acct-avatar"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${s.name ?? 'you'}`}
        onClick={() => setOpen((v) => !v)}
      >
        {initials(s.name) || 'Me'}
      </button>
      {open && (
        <div className="mig-acct-menu" role="menu">
          <div className="mig-acct-who">
            <strong>{s.name}</strong>
            <span>{s.email}</span>
            {access.role ? (
              <span className="mig-acct-role">{ACCESS_ROLE_LABEL[access.role]}</span>
            ) : (
              s.roleLabel && <span className="mig-acct-role">{s.roleLabel}</span>
            )}
          </div>
          <Link to={ACCOUNT} role="menuitem">
            <UserRound size={16} aria-hidden /> Account &amp; role
          </Link>
          <Link to={`${ACCOUNT}#password`} role="menuitem">
            <KeyRound size={16} aria-hidden /> Change password
          </Link>
          <Link to={APP_BASE} role="menuitem">
            <AppWindow size={16} aria-hidden /> My App
          </Link>
          <Link to="/pets/my" role="menuitem">
            <PawPrint size={16} aria-hidden /> My Pets
          </Link>
          <Link to={avaPath('desk')} role="menuitem">
            <LayoutGrid size={16} aria-hidden /> Ava Work
          </Link>
          {links.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} role="menuitem">
              <Icon size={16} aria-hidden /> {label}
            </Link>
          ))}
          <button type="button" role="menuitem" onClick={() => s.signOut()} disabled={s.signingOut}>
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

/** Top-of-menu account block for the phone burger panel. */
export function MigrationMobileAccount() {
  const s = useMigrationSession()
  const { access, links } = useRestrictedLinks()
  const { pathname } = useLocation()

  if (s.status === 'signed_in') {
    return (
      <div className="mig-mobile-account">
        <p className="mig-mobile-account-who">
          <strong>{s.name}</strong>
          <span>{[s.email, access.role ? ACCESS_ROLE_LABEL[access.role] : s.roleLabel].filter(Boolean).join(' · ')}</span>
        </p>
        <div className="mig-mobile-account-actions">
          <Link to={ACCOUNT} className="mig-btn mig-btn-mint">Account</Link>
          <button type="button" className="mig-btn mig-btn-outline-light" onClick={() => s.signOut()}>
            Sign out
          </button>
        </div>
        {links.length > 0 && (
          <div className="mig-mobile-sub is-open" style={{ padding: 0 }}>
            {links.map(({ to, label }) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="mig-mobile-account">
      {s.status === 'guest' && <p className="mig-mobile-account-who"><span>You are browsing as a guest.</span></p>}
      <div className="mig-mobile-account-actions">
        <Link to={signInHref(pathname)} className="mig-btn mig-btn-mint">
          <LogIn size={16} aria-hidden /> Log in
        </Link>
        {s.status === 'signed_out' && (
          <button type="button" className="mig-btn mig-btn-outline-light" onClick={() => migrationGuest.set(true)}>
            Continue as guest
          </button>
        )}
      </div>
    </div>
  )
}
