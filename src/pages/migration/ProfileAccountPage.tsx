import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ACCOUNT, APP_BASE, avaPath, signInPath, SYSTEMS } from '@/lib/routes'
import { useRestrictedLinks } from './lib/useRestrictedLinks'
import { useSiteAccess } from '@/lib/access'
import { useAuthRestored } from '@/lib/supabase/client'
import { useMigrationSession } from './lib/useMigrationSession'
import { ProfilePage } from './profile/ProfilePage'
import type { LinkProps } from './profile/shared'
import { loadProfile, profileActions, vehicleCatalogue } from './profile/profileApi'
import type { ProfileData, SectionId } from './profile/types'
import './profile/profile.css'

const SECTIONS: SectionId[] = ['details', 'inbox', 'community', 'insured-items', 'quotes', 'documents', 'settings']

function RouterLink({ href, children, ...rest }: LinkProps) {
  return <Link to={href} {...rest}>{children}</Link>
}

function sectionFromPath(pathname: string): SectionId {
  const part = pathname.replace(/\/+$/, '').slice(ACCOUNT.length + 1)
  return SECTIONS.includes(part as SectionId) ? (part as SectionId) : 'front'
}

export default function ProfileAccountPage() {
  const session = useMigrationSession()
  const restored = useAuthRestored()
  const { links } = useRestrictedLinks()
  const access = useSiteAccess()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [data, setData] = useState<(ProfileData & { allInOneVisible: boolean }) | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (session.status !== 'signed_in') return
    let live = true
    loadProfile()
      .then((row) => { if (live) setData(row) })
      .catch((err: Error) => { if (live) setError(err.message || 'Your profile could not be loaded.') })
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

  if (!restored) return <p className="bcp-panel" style={{ margin: 40 }}>Checking your sign-in…</p>
  if (session.status !== 'signed_in') return <Navigate to={signInPath(pathname)} replace />

  if (error) return <p className="bcp-panel" role="alert" style={{ margin: 40 }}>{error}</p>
  if (!data) return <p className="bcp-panel" style={{ margin: 40 }}>Loading your profile…</p>

  const actions = profileActions({
    email: session.email ?? data.customer.loginEmail,
    navigate: (to) => navigate(to),
    signOut: () => session.signOut(),
    customer: data.customer,
  })

  return (
    <ProfilePage
      section={sectionFromPath(pathname)}
      cover={params.get('cover') ?? undefined}
      mailBox={params.get('box') === 'sent' ? 'sent' : undefined}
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
  )
}
