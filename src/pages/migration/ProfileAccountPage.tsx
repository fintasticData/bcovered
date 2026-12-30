import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ACCOUNT, APP_BASE, avaPath, signInPath, SYSTEMS } from '@/lib/routes'
import { useRestrictedLinks } from './lib/useRestrictedLinks'
import { useSiteAccess } from '@/lib/access'
import { useMigrationSession } from './lib/useMigrationSession'
import { ProfilePage } from './profile/ProfilePage'
import type { LinkProps } from './profile/shared'
import {
  enrichProfile,
  loadProfileCore,
  profileActions,
  readProfileCache,
  vehicleCatalogue,
  writeProfileCache,
} from './profile/profileApi'
import type { ProfileData, SectionId } from './profile/types'
import './profile/profile.css'

const SECTIONS: SectionId[] = ['details', 'inbox', 'chats', 'community', 'insured-items', 'calculators', 'quotes', 'documents', 'settings']

type LoadedProfile = ProfileData & { allInOneVisible: boolean; broker: boolean }

function RouterLink({ href, children, ...rest }: LinkProps) {
  return <Link to={href} {...rest}>{children}</Link>
}

function sectionFromPath(pathname: string): SectionId {
  const part = pathname.replace(/\/+$/, '').slice(ACCOUNT.length + 1)
  return SECTIONS.includes(part as SectionId) ? (part as SectionId) : 'front'
}

function ProfileLoading({ label }: { label: string }) {
  return (
    <div className="bcp" aria-busy="true" aria-live="polite">
      <div className="bcp-banner">
        <nav aria-label="Breadcrumb" className="bcp-crumbs">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Profile</span>
        </nav>
        <h1>Your profile</h1>
        <p>{label}</p>
        <svg className="bcp-wave" aria-hidden="true" viewBox="0 0 1280 172" preserveAspectRatio="none">
          <path fill="#fff" d="M0 170 C160 165 250 120 380 84 C480 56 600 52 750 54 C930 56 1080 62 1280 31 V173 H0 Z" />
          <path fill="#8bd8bd" d="M0 152 C160 130 230 75 350 52 C480 22 600 28 750 32 C930 40 1080 42 1280 5 V32 C1080 63 930 57 750 55 C600 53 480 57 380 85 C250 121 160 166 0 172 Z" />
        </svg>
      </div>
      <div className="bcp-body">
        <p className="bcp-status bcp-status--busy">{label}</p>
        <div className="bcp-tiles" aria-hidden="true">
          {['Profile', 'Inbox', 'My items', 'Quotes'].map((title) => (
            <div key={title} className="bcp-tile bcp-tile--wait">
              <span className="bcp-tile__title">{title}</span>
              <span className="bcp-tile__line">Loading…</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function ProfileAccountPage() {
  const session = useMigrationSession()
  const { links } = useRestrictedLinks()
  const access = useSiteAccess()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [data, setData] = useState<LoadedProfile | null>(() => readProfileCache(session.authUserId))
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (session.status !== 'signed_in') return
    let live = true
    const cached = readProfileCache(session.authUserId)
    if (cached) setData(cached)
    setRefreshing(Boolean(cached))
    setError('')
    loadProfileCore()
      .then(async (core) => {
        if (!live) return
        setData(core)
        writeProfileCache(session.authUserId, core)
        const full = await enrichProfile(core)
        if (!live) return
        setData(full)
        writeProfileCache(session.authUserId, full)
      })
      .catch((err: Error) => {
        if (live && !cached) setError(err.message || 'Your profile could not be loaded.')
      })
      .finally(() => { if (live) setRefreshing(false) })
    return () => { live = false }
  }, [session.status, session.authUserId])

  const extraLinks = useMemo(() => {
    const items = [
      { href: APP_BASE, label: 'My App' },
      { href: '/pets/my', label: 'My Pets' },
      { href: avaPath('desk'), label: 'Ava Work' },
    ]
    if (links.length) items.push({ href: SYSTEMS, label: 'Systems' })
    return items
  }, [links.length])

  if (!session.restored) return <ProfileLoading label="Checking your sign-in…" />
  if (session.status !== 'signed_in') return <Navigate to={signInPath(pathname)} replace />

  if (error) return <p className="bcp-panel" role="alert" style={{ margin: 40 }}>{error}</p>
  if (!data) return <ProfileLoading label={sectionFromPath(pathname) === 'insured-items' ? 'Loading your items…' : 'Loading your profile…'} />

  const actions = profileActions({
    email: session.email ?? data.customer.loginEmail,
    navigate: (to) => navigate(to),
    signOut: () => session.signOut(),
    customer: data.customer,
  })

  return (
    <>
      {refreshing && <div className="bcp"><p className="bcp-refresh" role="status">Updating your profile…</p></div>}
      <ProfilePage
        section={sectionFromPath(pathname)}
        cover={params.get('cover') ?? undefined}
        mailBox={params.get('box') === 'sent' || params.get('box') === 'archive' || params.get('box') === 'folder' ? params.get('box') as 'sent' | 'archive' | 'folder' : undefined}
        mailFolder={params.get('folder') ?? undefined}
        initialData={data}
        actions={actions}
        catalogue={vehicleCatalogue}
        Link={RouterLink}
        navigate={(to) => navigate(to)}
        workHref={avaPath('desk')}
        extraLinks={extraLinks}
        allInOneVisible={data.allInOneVisible}
        canPublishCommunity={access.can('website_admin')}
      />
    </>
  )
}
