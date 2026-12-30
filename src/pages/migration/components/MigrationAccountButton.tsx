import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AppWindow, Inbox, KeyRound, LayoutGrid, LogIn, LogOut, PawPrint, Settings2, UserRound } from 'lucide-react'
import { ACCESS_ROLE_LABEL } from '@/lib/access'
import { ACCOUNT, APP_BASE, avaPath, SIGN_IN, signInPath, SITE_HOME, SYSTEMS } from '@/lib/routes'
import { initials, migrationGuest, useMigrationSession } from '../lib/useMigrationSession'
import { useRestrictedLinks } from '../lib/useRestrictedLinks'
import { loadUnreadMail } from '../profile/profileAva'

const AUTH_PAGES = [SIGN_IN, '/forgot-password', '/reset-password']

function signInHref(pathname: string) {
  return signInPath(pathname === SITE_HOME || AUTH_PAGES.includes(pathname) ? undefined : pathname)
}

function useAccountLinks() {
  const { access, links } = useRestrictedLinks()
  const items = [
    { to: `${ACCOUNT}/inbox`, label: 'Inbox', icon: Inbox },
    { to: `${ACCOUNT}/chats`, label: 'Chats', icon: Inbox },
    { to: ACCOUNT, label: 'Account', icon: UserRound },
    { to: `${ACCOUNT}/settings`, label: 'Change password', icon: KeyRound },
    { to: APP_BASE, label: 'My App', icon: AppWindow },
    { to: '/pets/my', label: 'My Pets', icon: PawPrint },
    { to: avaPath('desk'), label: 'Ava Work', icon: LayoutGrid },
    ...(links.length ? [{ to: SYSTEMS, label: 'Systems', icon: Settings2 }] : []),
  ]
  return { access, items }
}

/** Header account control: "Log in" when signed out, initials menu when signed in. */
export function MigrationAccountButton() {
  const s = useMigrationSession()
  const { access, items } = useAccountLinks()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (s.status !== 'signed_in') { setUnread(0); return }
    let live = true
    const refresh = () => {
      loadUnreadMail().then((row) => {
        if (live) setUnread(row.mailAlerts ? row.unread : 0)
      }).catch(() => undefined)
    }
    refresh()
    window.addEventListener('bcp-unread-changed', refresh)
    return () => {
      live = false
      window.removeEventListener('bcp-unread-changed', refresh)
    }
  }, [s.status, pathname])

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (pathname === SIGN_IN) return null

  if (!s.restored) {
    return (
      <span className="acct-btn" aria-busy="true" aria-label="Checking sign-in">
        <LogIn size={18} aria-hidden />
        <span>Account</span>
      </span>
    )
  }

  if (s.status !== 'signed_in') {
    return (
      <Link className="acct-btn" to={signInHref(pathname)} aria-label="Log in">
        <LogIn size={18} aria-hidden />
        <span>{s.status === 'guest' ? 'Guest · Log in' : 'Log in'}</span>
      </Link>
    )
  }

  const role = access.role ? ACCESS_ROLE_LABEL[access.role] : s.roleLabel
  return (
    <div className="acct" ref={ref} onBlur={(e) => e.relatedTarget && !ref.current?.contains(e.relatedTarget as Node) && setOpen(false)}>
      <button
        ref={trigger}
        type="button"
        className="acct-btn acct-me"
        aria-expanded={open}
        aria-controls="acct-menu"
        aria-label={unread ? `Account menu for ${s.name ?? 'you'}, ${unread} unread messages` : `Account menu for ${s.name ?? 'you'}`}
        onClick={() => setOpen((v) => !v)}
      >
        <b aria-hidden="true">{initials(s.name) || 'Me'}</b>
        <span>Account</span>
        {unread > 0 && <i className="acct-mail" aria-hidden="true">{unread > 9 ? '9+' : unread}</i>}
      </button>
      {open && (
        <div className="acct-menu" id="acct-menu">
          <div className="acct-who">
            <strong>{s.name}</strong>
            <span>{s.email}</span>
            {role && <em>{role}</em>}
          </div>
          {items.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={() => setOpen(false)}>
              <Icon size={18} aria-hidden /> {label}
            </Link>
          ))}
          <button type="button" onClick={() => s.signOut()} disabled={s.signingOut}>
            <LogOut size={18} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

/** Account panel at the bottom of the phone menu. */
export function MigrationMobileAccount() {
  const s = useMigrationSession()
  const { access, items } = useAccountLinks()
  const { pathname } = useLocation()

  if (!s.restored) {
    return (
      <div className="acct-panel" aria-label="Your account" role="status">
        <div className="acct-who">
          <strong>Your account</strong>
          <span>Checking your sign-in…</span>
        </div>
      </div>
    )
  }

  if (s.status === 'signed_in') {
    return (
      <div className="acct-panel" aria-label="Your account" role="group">
        <div className="acct-who">
          <strong>{s.name}</strong>
          <span>{[s.email, access.role ? ACCESS_ROLE_LABEL[access.role] : s.roleLabel].filter(Boolean).join(' · ')}</span>
        </div>
        {items.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to}>
            <Icon size={18} aria-hidden /> {label}
          </Link>
        ))}
        <button type="button" onClick={() => s.signOut()} disabled={s.signingOut}>
          <LogOut size={18} aria-hidden /> Sign out
        </button>
      </div>
    )
  }

  return (
    <div className="acct-panel" aria-label="Your account" role="group">
      <div className="acct-who">
        <strong>Your account</strong>
        <span>{s.status === 'guest' ? 'You are browsing as a guest.' : 'Log in to manage your cover and details.'}</span>
      </div>
      <Link to={signInHref(pathname)}>
        <LogIn size={18} aria-hidden /> Log in
      </Link>
      {s.status === 'signed_out' && (
        <button type="button" onClick={() => migrationGuest.set(true)}>
          <UserRound size={18} aria-hidden /> Continue as guest
        </button>
      )}
    </div>
  )
}
