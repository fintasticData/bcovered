import { Link, useLocation } from 'react-router-dom'
import { NAV, QUOTE_LINK } from '../content/website'
import { MigrationAccountButton, MigrationMobileAccount } from './MigrationAccountButton'
import { Icon, Logo } from './site'

export const DESKTOP_NAV = '(min-width: 1140px)'

export function MigrationHeader({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { pathname } = useLocation()
  const dark = pathname === '/'
  const current = pathname.startsWith('/news/') || pathname.startsWith('/result/Articles/') ? '/news' : pathname
  return (
    <header className={`top${dark ? ' dark' : ''}`}>
      <div className="wrap">
        <Logo light={dark} />
        <button className="burger" type="button" aria-expanded={open} aria-controls="nav" onClick={onToggle}>
          <Icon name="menu" />
          <span>{open ? 'Close' : 'Menu'}</span>
        </button>
        <nav
          className={`nav${open ? ' open' : ''}`}
          id="nav"
          aria-label="Main"
          onClick={(e) => {
            if (open && (e.target as HTMLElement).closest('a')) onToggle()
          }}
        >
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} aria-current={current === n.to ? 'page' : undefined}>
              {n.label}
            </Link>
          ))}
          <Link to={QUOTE_LINK} className="bc-btn">
            Compare quotes
          </Link>
          {open && <MigrationMobileAccount />}
        </nav>
        <MigrationAccountButton />
      </div>
    </header>
  )
}
