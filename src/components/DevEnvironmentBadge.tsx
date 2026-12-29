import { Link, useLocation } from 'react-router-dom'
import { DEV_BASE, isUnder, SITE_HOME } from '@/lib/routes'

const WORKSPACES = ['/broker', '/platform', '/onboarding', '/my', '/demo/my', '/ava/surface', '/ava/amazenga']

/** Marks Development workspaces that have no Development top bar. */
export function DevEnvironmentBadge() {
  const { pathname } = useLocation()
  if (!WORKSPACES.some((w) => isUnder(pathname, w))) return null
  return (
    <div
      className="fixed bottom-2 left-2 z-[60] flex items-center gap-2 rounded-full bg-brand-900 px-3 py-1 text-[11px] font-semibold text-white shadow-lg print:hidden"
      role="note"
      aria-label="Development environment"
    >
      <Link to={DEV_BASE} className="text-gold-300 hover:underline">
        Development
      </Link>
      <span aria-hidden className="text-white/40">
        ·
      </span>
      <Link to={SITE_HOME} className="hover:underline">
        Live site
      </Link>
    </div>
  )
}
