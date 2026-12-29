import { Code2, Globe, Network, ShieldCheck } from 'lucide-react'
import { useSiteAccess } from '@/lib/access'
import { ACCOUNT, DEV_BASE, MCP_PATH } from '@/lib/routes'

type RestrictedLink = { to: string; label: string; body: string; icon: typeof Network }

/** Restricted areas this login may open. */
export function useRestrictedLinks() {
  const access = useSiteAccess()
  const links = [
    access.can('website_admin') && { to: `${ACCOUNT}/website`, label: 'Website admin', body: 'Handle form submissions and privacy requests, and edit news.', icon: Globe },
    access.can('mcp') && { to: MCP_PATH, label: 'MCP', body: 'Review the connected tools and data Ava can use.', icon: Network },
    access.can('development') && { to: DEV_BASE, label: 'Development', body: 'Open the Development environment.', icon: Code2 },
    access.can('access_admin') && { to: `${ACCOUNT}/access`, label: 'Access roles', body: 'Choose who can open each system.', icon: ShieldCheck },
  ].filter((l): l is RestrictedLink => Boolean(l))
  return { access, links }
}
