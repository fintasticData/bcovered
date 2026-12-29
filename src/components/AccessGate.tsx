import { lazy, type ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Loader2, ShieldAlert } from 'lucide-react'
import { clearPersistentConversations } from '@/api/conversations'
import { useSignOut } from '@/api/hooks'
import { ACCESS_ROLE_LABEL, AREA_LABEL, useSiteAccess, type RestrictedArea } from '@/lib/access'
import { SITE_HOME } from '@/lib/routes'
import { supabaseAuth } from '@/lib/supabase/client'

const AuthForm = lazy(() => import('@/pages/auth/SignInPage').then((m) => ({ default: m.AuthForm })))

function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center bg-mist text-navy-600" role="status" aria-label="Checking access">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  )
}

/** Opens a restricted area only for logins whose site access role includes it. */
export function AccessGate({ area, label = AREA_LABEL[area], children }: { area: RestrictedArea; label?: string; children?: ReactNode }) {
  const access = useSiteAccess()
  const { pathname, search } = useLocation()
  const signOut = useSignOut()

  if (access.loading) return <Loading />
  if (access.can(area)) return <>{children ?? <Outlet />}</>

  const leave = () =>
    signOut.mutate(undefined, {
      onSettled: () => {
        clearPersistentConversations()
        void supabaseAuth.signOut().catch(() => undefined)
      },
    })

  return (
    <div className="grid min-h-dvh place-items-center bg-mist px-5 py-10">
      <div className="card w-full max-w-md p-8">
        <ShieldAlert className="h-9 w-9 text-amber-500" aria-hidden />
        <h1 className="mt-3 font-display text-2xl text-brand-900">{label} {area === 'access_admin' ? 'are' : 'is'} restricted</h1>
        {access.error ? (
          <div className="mt-3 space-y-4 text-sm text-ink/70">
            <p>We couldn’t check your access. {access.error.message}</p>
            <button type="button" className="btn-dark w-full" onClick={access.retry}>
              Try again
            </button>
          </div>
        ) : access.signedIn ? (
          <div className="mt-3 space-y-4 text-sm text-ink/70">
            <p>
              <strong>{access.email}</strong>
              {access.role ? ` (${ACCESS_ROLE_LABEL[access.role]})` : ''} doesn’t have access to this area. Ask the
              system owner for an access role.
            </p>
            <button type="button" className="btn-dark w-full" onClick={leave} disabled={signOut.isPending}>
              Sign in with another account
            </button>
          </div>
        ) : (
          <div className="mt-3">
            <p className="mb-5 text-sm text-ink/70">Sign in with an account that has access to this area.</p>
            <AuthForm
              signInOnly
              forgotHref={`/forgot-password?next=${encodeURIComponent(pathname + search)}`}
              onDone={() => undefined}
            />
          </div>
        )}
        <p className="mt-5 text-center text-sm">
          <Link to={SITE_HOME} className="font-semibold text-brand-600 underline">
            Back to BCovered
          </Link>
        </p>
      </div>
    </div>
  )
}
