import { useMemo } from 'react'
import { useMe } from '@/api/hooks'
import { ADMIN_DEMO_USERS } from './adminDemo'
import { useAdminScopeQuery } from './adminApi'

export type AdminScopeRoot = 'platform' | 'benoni' | 'none'

/**
 * Effective Admin Trix scope from live admin_trix_my_scope when available,
 * else Clinton / platform_admin / demo Benoni heuristics.
 */
export function useAdminScope() {
  const { data: me, isLoading: meLoading } = useMe()
  const scopeQuery = useAdminScopeQuery()

  return useMemo(() => {
    const email = (me as { email?: string } | undefined)?.email?.toLowerCase()
    const platformRole = (me as { platform_role?: string | null } | undefined)?.platform_role
    const role = me?.role
    const live = scopeQuery.data

    let scopeRoot: AdminScopeRoot = 'none'
    let isPlatform = false

    if (live?.can_access) {
      isPlatform = Boolean(live.is_platform)
      if (isPlatform) scopeRoot = 'platform'
      else if (live.roots?.some((r) => r.name === 'Benoni' || r.kind === 'branch')) scopeRoot = 'benoni'
      else if ((live.roots?.length ?? 0) > 0) scopeRoot = 'platform'
    } else if (
      platformRole === 'platform_admin' ||
      email === ADMIN_DEMO_USERS.clinton.email ||
      role === 'admin'
    ) {
      scopeRoot = 'platform'
      isPlatform = true
    } else if (email === ADMIN_DEMO_USERS.benoniAdmin.email || me?.full_name?.includes('Naledi')) {
      scopeRoot = 'benoni'
    }

    return {
      isLoading: meLoading || scopeQuery.isLoading,
      me,
      scopeRoot,
      canAccess: scopeRoot !== 'none',
      isPlatform,
      actorLabel: me?.full_name ?? 'System Admin',
      includeDescendantsDefault: true,
      roots: live?.roots ?? [],
      liveScope: live ?? null,
    }
  }, [me, meLoading, scopeQuery.data, scopeQuery.isLoading])
}
