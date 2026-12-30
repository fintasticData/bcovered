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

export type SiteUserFilter = 'all' | 'member' | 'developer' | 'operator' | 'system_owner' | 'demo'

export type SiteUser = {
  user_id: string
  email: string
  full_name: string | null
  account_role: string | null
  site_role: AccessRole | null
  platform_role: string | null
  membership_role: string | null
  brokerage_name: string | null
  is_demo: boolean
  created_at: string
}

export type AccessBulkResult = { user_id: string; email: string | null; ok: boolean; message: string }

export const SITE_ROLE_LABEL: Record<AccessRole | 'member', string> = {
  ...ACCESS_ROLE_LABEL,
  member: 'Member',
}

export type AssignableSiteRole = AccessRole | 'member'

export function canAssignSiteRole(user: Pick<SiteUser, 'user_id' | 'site_role' | 'is_demo'>, selfId?: string | null) {
  if (selfId && user.user_id === selfId) return false
  return !user.is_demo
}

export async function listSiteUsers(query = '', filter: SiteUserFilter = 'all'): Promise<SiteUser[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('site_users_list', { p_query: query, p_filter: filter })
  if (error) throw new Error(error.message)
  return ((data ?? []) as SiteUser[]).map((row) => ({
    ...row,
    site_role: isAccessRole(row.site_role) ? row.site_role : null,
    is_demo: Boolean(row.is_demo),
  }))
}

export async function setSiteAccessMany(userIds: string[], role: AssignableSiteRole | null) {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  const { data, error } = await supabase.rpc('site_access_set_many', {
    p_user_ids: userIds,
    p_role: role === 'member' || role == null ? 'member' : role,
  })
  if (error) throw new Error(error.message)
  return (data ?? []) as AccessBulkResult[]
}
