import { useQuery } from '@tanstack/react-query'
import { supabase, useAuthRestored, useSupabaseAuth } from './supabase/client'

/** Site access roles stored in `site_access_roles`. No row means a regular member. */
export type AccessRole = 'system_owner' | 'developer' | 'operator'

/** Restricted areas. The public site, Ava and My App are open to everyone. */
export type RestrictedArea = 'development' | 'mcp' | 'access_admin' | 'website_admin'

export const ACCESS_ROLE_LABEL: Record<AccessRole, string> = {
  system_owner: 'System owner',
  developer: 'Developer',
  operator: 'Operator',
}

export const ACCESS_ROLE_SUMMARY: Record<AccessRole, string> = {
  system_owner: 'Sees every area and assigns access roles.',
  developer: 'Opens the Development environment, MCP and Website admin.',
  operator: 'Opens MCP.',
}

export const AREA_LABEL: Record<RestrictedArea, string> = {
  development: 'Development environment',
  mcp: 'MCP',
  access_admin: 'Access roles',
  website_admin: 'Website admin',
}

const GRANTS: Record<AccessRole, readonly RestrictedArea[]> = {
  system_owner: ['development', 'mcp', 'access_admin', 'website_admin'],
  developer: ['development', 'mcp', 'website_admin'],
  operator: ['mcp'],
}

export function canAccess(role: AccessRole | null | undefined, area: RestrictedArea) {
  return Boolean(role && GRANTS[role]?.includes(area))
}

export function isAccessRole(value: unknown): value is AccessRole {
  return typeof value === 'string' && value in GRANTS
}

async function fetchAccessRole(userId: string): Promise<AccessRole | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('site_access_roles').select('role').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  return isAccessRole(data?.role) ? data.role : null
}

/** Access role of the Supabase login. Demo personas in the browser never grant access. */
export function useSiteAccess() {
  const auth = useSupabaseAuth()
  const restored = useAuthRestored()
  const userId = auth.status === 'signed_in' ? auth.userId : null
  const query = useQuery({
    queryKey: ['supabase', 'site_access_role', userId],
    queryFn: () => fetchAccessRole(userId!),
    enabled: Boolean(userId),
    staleTime: 60_000,
    retry: 1,
  })
  const role = userId ? (query.data ?? null) : null
  return {
    role,
    email: auth.email,
    signedIn: Boolean(userId),
    loading: !restored || (Boolean(userId) && query.isPending),
    error: query.error as Error | null,
    retry: () => void query.refetch(),
    can: (area: RestrictedArea) => canAccess(role, area),
  }
}

export type AccessGrant = { user_id: string; email: string; full_name: string | null; role: AccessRole; updated_at: string }

export async function listAccessGrants(): Promise<AccessGrant[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('site_access_list')
  if (error) throw new Error(error.message)
  return (data ?? []) as AccessGrant[]
}

export async function setAccessGrant(email: string, role: Exclude<AccessRole, 'system_owner'> | null) {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  const { error } = await supabase.rpc('site_access_set', { p_email: email.trim(), p_role: role })
  if (error) throw new Error(error.message)
}
