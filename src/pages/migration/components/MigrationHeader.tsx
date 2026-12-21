import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, Mail, Menu, X } from 'lucide-react'
import { brand, MIGRATION_BASE, nav, type NavGroupItem, type NavItem } from '../content/site'
import { MigrationAccountButton, MigrationMobileAccount } from './MigrationAccountButton'

type Props = {
  /** Reserved for homepage — live site keeps a navy bar; we still lift contrast over the hero. */
  overHero?: boolean
}

function isGroup(item: NavItem): item is NavGroupItem {
  return Boolean(item.children?.length)
}

export function MigrationHeader({ overHero = false }: Props) {
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktopOpen, setDesktopOpen] = useState<string | null>(null)
  const [mobileOpenGroups, setMobileOpenGroups] = useState<Record<string, boolean>>({})
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    setDesktopOpen(null)
    setMobileOpenGroups({})
  }, [pathname])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setDesktopOpen(null)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const toggleMobileGroup = (label: string) => {
    setMobileOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }))
  }

  const classes = [
    'mig-header',
    'is-navy',
    overHero && !scrolled && !mobileOpen ? 'is-hero' : '',
    scrolled || mobileOpen ? 'is-scrolled' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <header className={classes}>
      <div className="mig-wrap mig-header-inner">
        <Link to={MIGRATION_BASE} className="mig-logo" aria-label={`${brand.name} home`}>
          <img src="/migration/logo-dark.png" alt={brand.name} />
        </Link>

        <nav className="mig-nav" aria-label="Primary" ref={navRef}>
          {nav.map((item) => {
            if (isGroup(item)) {
              const open = desktopOpen === item.label
              return (
                <div key={item.label} className={`mig-nav-dropdown${open ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="mig-nav-btn"
                    aria-expanded={open}
                    aria-haspopup="menu"
                    onClick={() => setDesktopOpen(open ? null : item.label)}
                  >
                    {item.label}
                    <ChevronDown
                      size={16}
                      className={`mig-nav-chevron${open ? ' is-open' : ''}`}
                      aria-hidden
                    />
                  </button>
                  <div className="mig-nav-menu" role="menu" hidden={!open}>
                    {item.children.map((child) => (
                      <Link key={child.to} to={child.to} role="menuitem">
                        {child.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )
            }
            return (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.to === MIGRATION_BASE}
                className={({ isActive }) => `mig-nav-link${isActive ? ' is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MigrationAccountButton />
          <a className="mig-mail-btn" href={`mailto:${brand.email}`} aria-label="Email us">
            <Mail size={18} />
          </a>
          <button
            type="button"
            className="mig-burger"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <div className={`mig-mobile-panel${mobileOpen ? ' is-open' : ''}`}>
        <div className="mig-wrap mig-mobile-nav">
          <MigrationMobileAccount />
          {nav.map((item) => {
            if (isGroup(item)) {
              const open = Boolean(mobileOpenGroups[item.label])
              return (
                <div key={item.label} className="mig-mobile-group">
                  <button
                    type="button"
                    className="mig-mobile-expander"
                    aria-expanded={open}
                    onClick={() => toggleMobileGroup(item.label)}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      size={18}
                      className={`mig-nav-chevron${open ? ' is-open' : ''}`}
                      aria-hidden
                    />
                  </button>
                  <div className={`mig-mobile-sub${open ? ' is-open' : ''}`} hidden={!open}>
                    {item.children.map((child) => (
                      <Link key={child.to} to={child.to}>
                        {child.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )
            }
            return (
              <Link key={item.label} to={item.to} className="mig-mobile-link">
                {item.label}
              </Link>
            )
          })}
        </div>
      </div>
    </header>
  )
}
