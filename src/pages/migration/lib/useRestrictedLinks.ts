import { Code2, Globe, Network, ShieldCheck } from 'lucide-react'
import { useSiteAccess } from '@/lib/access'
import { ACCOUNT, DEV_BASE, MCP_PATH } from '@/lib/routes'

/** Restricted areas this login may open. */
export function useRestrictedLinks() {
  const access = useSiteAccess()
  const links = [
    access.can('mcp') && { to: MCP_PATH, label: 'MCP', icon: Network },
    access.can('development') && { to: DEV_BASE, label: 'Development', icon: Code2 },
    access.can('website_admin') && { to: `${ACCOUNT}/website`, label: 'Website admin', icon: Globe },
    access.can('access_admin') && { to: `${ACCOUNT}/access`, label: 'Access roles', icon: ShieldCheck },
  ].filter((l): l is { to: string; label: string; icon: typeof Network } => Boolean(l))
  return { access, links }
}
