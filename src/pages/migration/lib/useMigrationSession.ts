import { useCallback, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { clearPersistentConversations } from '@/api/conversations'
import { useMe, useSignOut } from '@/api/hooks'
import { humanise } from '@/components/StatusBadge'
import { normaliseNext, SITE_HOME } from '@/lib/routes'
import { supabaseAuth, useAuthRestored, useSupabaseAuth } from '@/lib/supabase/client'
import { PLATFORM_ROLE_LABEL, ROLE_LABEL } from '@/server/onboarding/config'

const GUEST_KEY = 'bc-mig-guest'
const listeners = new Set<() => void>()

function readGuest(): boolean {
  try {
    return window.sessionStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false
  }
}

export const migrationGuest = {
  get: readGuest,
  set(on: boolean) {
    try {
      if (on) window.sessionStorage.setItem(GUEST_KEY, '1')
      else window.sessionStorage.removeItem(GUEST_KEY)
    } catch {
      /* storage blocked — guest mode lasts for this render only */
    }
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

/** Only same-site paths are accepted as post-auth destinations. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? normaliseNext(next) : fallback
}

export type MigrationSessionStatus = 'signed_in' | 'guest' | 'signed_out'

export function initials(name: string | null | undefined): string {
  return (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

/** Login state for the migration site: real Supabase login, browser-session guest, or signed out. */
export function useMigrationSession() {
  const auth = useSupabaseAuth()
  const restored = useAuthRestored()
  const guest = useSyncExternalStore(migrationGuest.subscribe, readGuest, () => false)
  const { data: me } = useMe()
  const signOutMutation = useSignOut()
  const navigate = useNavigate()

  const status: MigrationSessionStatus = auth.status === 'signed_in' ? 'signed_in' : guest ? 'guest' : 'signed_out'
  const roleLabel = me?.platform_role
    ? PLATFORM_ROLE_LABEL[me.platform_role]
    : me?.member_role
      ? ROLE_LABEL[me.member_role]
      : me
        ? humanise(me.role)
        : null

  const signOut = useCallback(
    (to = SITE_HOME) => {
      signOutMutation.mutate(undefined, {
        onSettled: () => {
          clearPersistentConversations()
          migrationGuest.set(false)
          void supabaseAuth.signOut().catch(() => undefined)
          navigate(to)
        },
      })
    },
    [navigate, signOutMutation],
  )

  return {
    status,
    restored,
    configured: auth.status !== 'unconfigured',
    email: auth.email ?? (me as { email?: string } | undefined)?.email ?? null,
    authUserId: auth.userId,
    me: me ?? null,
    name: me?.full_name ?? auth.email ?? null,
    roleLabel,
    signOut,
    signingOut: signOutMutation.isPending,
  }
}
