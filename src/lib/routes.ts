/**
 * Canonical route map.
 * The live B-Covered site owns `/`; the former InsureFlow demo is the Development environment at `/dev`.
 */

export const SITE_HOME = '/'
export const SIGN_IN = '/sign-in'
export const ACCOUNT = '/account'
export const SYSTEMS = '/account/systems'
export const AVA_BASE = '/ava'
export const APP_BASE = '/app'
export const MCP_PATH = '/mcp'
export const DEV_BASE = '/dev'
export const LEGACY_MIGRATION_BASE = '/migration'

const join = (base: string, path = '') => (path ? `${base}/${path.replace(/^\//, '')}` : base)

export const avaPath = (path?: string) => join(AVA_BASE, path)
export const appPath = (path?: string) => join(APP_BASE, path)
export const devPath = (path?: string) => join(DEV_BASE, path)

export const DEV_SIGN_IN = devPath('sign-in')
export const DEV_BUSINESS = devPath('business')

export function signInPath(next?: string, mode?: 'sign_up') {
  const q = new URLSearchParams()
  if (mode) q.set('mode', mode)
  if (next) q.set('next', next)
  const s = q.toString()
  return s ? `${SIGN_IN}?${s}` : SIGN_IN
}

export function isUnder(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`)
}

/** Former InsureFlow routes that keep their original addresses inside the Development environment. */
const DEV_ROOTS = [
  DEV_BASE,
  '/insurance',
  '/assist',
  '/quote',
  '/claims',
  '/about',
  '/contact',
  '/demo',
  '/help',
  '/faq',
  '/updates',
  '/legal',
  '/my',
  '/partner',
  '/partners',
  '/p',
  '/brokers',
  '/team',
  '/r',
  '/enquire',
  '/invite',
  '/outlet',
  '/portal',
  '/onboarding',
  '/platform',
  '/broker',
  '/ava/surface',
  '/ava/amazenga',
]

export function isDevPath(pathname: string) {
  const path = pathname.split(/[?#]/)[0]
  return DEV_ROOTS.some((root) => isUnder(path, root))
}

export function isAvaPath(pathname: string) {
  return isUnder(pathname, AVA_BASE) && !isDevPath(pathname)
}

export function isAppPath(pathname: string) {
  return isUnder(pathname, APP_BASE)
}

export const SITE_TITLE = 'BCovered | Insurance made simple'
export const DEV_TITLE = 'Development · BCovered on InsureFlow AI'

export function documentTitleFor(pathname: string) {
  if (isDevPath(pathname)) return DEV_TITLE
  if (isAvaPath(pathname)) return 'Ava · BCovered'
  if (isAppPath(pathname)) return 'My App · BCovered'
  if (isUnder(pathname, MCP_PATH)) return 'MCP · BCovered'
  if (isUnder(pathname, '/pets')) return 'Pet Insurance · BCovered'
  if (pathname === SYSTEMS) return 'Systems · BCovered'
  if (pathname === '/calculators') return 'Calculators · BCovered'
  if (pathname === ACCOUNT || pathname.startsWith(`${ACCOUNT}/`)) return 'Profile · BCovered'
  return SITE_TITLE
}

/** Maps an old `/migration/...` address onto the live site. */
export function fromLegacyMigration(pathname: string) {
  if (!isUnder(pathname, LEGACY_MIGRATION_BASE)) return pathname
  return pathname.slice(LEGACY_MIGRATION_BASE.length) || SITE_HOME
}

/** Rewrites a legacy `/migration` destination carried in a `next` query value. */
export function normaliseNext(next: string) {
  const cut = next.search(/[?#]/)
  const path = cut === -1 ? next : next.slice(0, cut)
  return fromLegacyMigration(path) + (cut === -1 ? '' : next.slice(cut))
}

/** True when a `/sign-in` request was meant for the Development sign-in page. */
export function isDevSignInRequest(params: URLSearchParams) {
  const next = params.get('next')
  return params.has('zone') || Boolean(next && isDevPath(next))
}
