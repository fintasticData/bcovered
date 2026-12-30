import { ClipboardList, Code2, Globe, Inbox, Network, ShieldCheck } from 'lucide-react'
import { useSiteAccess } from '@/lib/access'
import { ACCOUNT, DEV_BASE, MCP_PATH } from '@/lib/routes'

type RestrictedLink = { to: string; label: string; body: string; icon: typeof Network }

/** Restricted areas this login may open. */
export function useRestrictedLinks() {
  const access = useSiteAccess()
  const links = [
    access.can('website_admin') && { to: `${ACCOUNT}/website`, label: 'Website admin', body: 'Handle form submissions and privacy requests, and edit news.', icon: Globe },
    access.can('website_admin') && { to: `${ACCOUNT}/mail`, label: 'Desk mail', body: 'Read and reply to classified work mail. Personal member mail stays private.', icon: Inbox },
    access.can('website_admin') && { to: `${ACCOUNT}/profile-ops`, label: 'Profile records', body: 'Quote requests, picks, closed cover, catalogues and customer documents.', icon: ClipboardList },
    access.can('mcp') && { to: MCP_PATH, label: 'MCP', body: 'Review the connected tools and data Ava can use.', icon: Network },
    access.can('development') && { to: DEV_BASE, label: 'Development', body: 'Open the Development environment.', icon: Code2 },
    access.can('access_admin') && { to: `${ACCOUNT}/settings?panel=users`, label: 'Users and access', body: 'See every account and assign site roles.', icon: ShieldCheck },
  ].filter((l): l is RestrictedLink => Boolean(l))
  return { access, links }
}
