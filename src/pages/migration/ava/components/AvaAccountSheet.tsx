import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AppWindow, Code2, Home, KeyRound, LayoutGrid, LogIn, LogOut, Network, Sparkles, UserRound, X } from 'lucide-react'
import { useSiteAccess } from '@/lib/access'
import { ACCOUNT, APP_BASE, DEV_BASE, MCP_PATH, signInPath, SITE_HOME } from '@/lib/routes'
import { DataSourceBadge } from '@/components/DataSourceBadge'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { cn } from '@/lib/utils'
import { initials, useMigrationSession } from '../../lib/useMigrationSession'

/** Avatar trigger + sheet: identity, data source and demo persona. Bottom sheet on phones, dropdown on desktop. */
export function AvaAccountSheet() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const s = useMigrationSession()
  const access = useSiteAccess()

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const label = s.status === 'signed_in' ? s.name : s.status === 'guest' ? 'Guest' : s.me?.full_name ?? 'Not signed in'
  const badge = s.status === 'signed_in' ? initials(s.name) || 'Me' : s.status === 'guest' ? 'G' : initials(s.me?.full_name) || '?'

  return (
    <div className="ava-acct" ref={ref}>
      <button
        type="button"
        className={cn('ava-acct-trigger', s.status === 'signed_in' && 'is-signed-in')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Account: ${label}`}
        onClick={() => setOpen((v) => !v)}
      >
        {badge}
      </button>
      {open && (
        <>
          <div className="ava-acct-backdrop" aria-hidden onClick={() => setOpen(false)} />
          <div className="ava-acct-sheet" role="dialog" aria-label="Account">
            <div className="ava-acct-head">
              <div className="min-w-0">
                <p className="ava-acct-name">{label}</p>
                <p className="ava-acct-meta">
                  {s.status === 'signed_in'
                    ? [s.email, s.roleLabel].filter(Boolean).join(' · ')
                    : s.status === 'guest'
                      ? 'Browsing as guest · demo persona below'
                      : 'Demo persona · log in to use your own account'}
                </p>
              </div>
              <button type="button" className="ava-acct-close" aria-label="Close" onClick={() => setOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="ava-acct-actions">
              {s.status === 'signed_in' ? (
                <>
                  <Link to={ACCOUNT} className="ava-acct-link">
                    <UserRound className="h-4 w-4" /> Account &amp; role
                  </Link>
                  <Link to={`${ACCOUNT}#password`} className="ava-acct-link">
                    <KeyRound className="h-4 w-4" /> Change password
                  </Link>
                  <button type="button" className="ava-acct-link" onClick={() => s.signOut()} disabled={s.signingOut}>
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </>
              ) : (
                <Link to={signInPath(pathname)} className="ava-acct-link is-primary">
                  <LogIn className="h-4 w-4" /> Log in
                </Link>
              )}
            </div>

            <div className="ava-acct-section">
              <p className="ava-acct-label">Data source</p>
              <DataSourceBadge alwaysShow className="w-full max-w-full" />
            </div>
            <div className="ava-acct-section">
              <p className="ava-acct-label">{s.status === 'signed_in' ? 'Demo persona (testing)' : 'Demo persona'}</p>
              <RoleSwitcher align="left" compact fullWidth menuPlacement="above" />
            </div>

            <div className="ava-acct-section ava-acct-more">
              <p className="ava-acct-label">More</p>
              <Link to={SITE_HOME} className="ava-acct-link"><Home className="h-4 w-4" /> BCovered home</Link>
              <Link to={APP_BASE} className="ava-acct-link"><AppWindow className="h-4 w-4" /> My App</Link>
              {access.can('mcp') && <Link to={MCP_PATH} className="ava-acct-link"><Network className="h-4 w-4" /> MCP</Link>}
            </div>
            {access.can('development') && (
              <div className="ava-acct-section ava-acct-more">
                <p className="ava-acct-label">Development</p>
                <Link to={DEV_BASE} className="ava-acct-link"><Code2 className="h-4 w-4" /> Development home</Link>
                <Link to="/ava/surface" className="ava-acct-link"><Sparkles className="h-4 w-4" /> Surface</Link>
                <Link to="/broker/workspace" className="ava-acct-link"><LayoutGrid className="h-4 w-4" /> Broker desk</Link>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
