/**
 * Stable Demo identities for Ava view persistence.
 * Matches src/server/db/seed.ts so Demo-as Lerato/Priya write under real UUIDs.
 */
export const DEMO_TENANT_ID = 'a0000000-0000-4000-8000-000000000001'

export const DEMO_USER_IDS = {
  broker: 'a0000000-0000-4000-8000-000000000201',
  manager: 'a0000000-0000-4000-8000-000000000202',
  leratoMolefe: 'a0000000-0000-4000-8000-000000000215',
  priyaNaidoo: 'a0000000-0000-4000-8000-000000000216',
} as const

const EMAIL_TO_USER: Record<string, string> = {
  'lerato.molefe@bcovered.demo': DEMO_USER_IDS.leratoMolefe,
  'priya.naidoo@bcovered.demo': DEMO_USER_IDS.priyaNaidoo,
  'broker@bcovered.demo': DEMO_USER_IDS.broker,
  'manager@bcovered.demo': DEMO_USER_IDS.manager,
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Resolve a UUID suitable for ava_* owner/user columns (never "local-user"). */
export function resolveDemoActorUserId(args: {
  authUserId?: string | null
  meId?: string | null
  email?: string | null
  fullName?: string | null
  role?: string | null
}): string {
  if (args.authUserId && UUID_RE.test(args.authUserId)) return args.authUserId
  if (args.meId && UUID_RE.test(args.meId)) return args.meId
  const email = args.email?.toLowerCase()
  if (email && EMAIL_TO_USER[email]) return EMAIL_TO_USER[email]
  if (/lerato/i.test(args.fullName ?? '')) return DEMO_USER_IDS.leratoMolefe
  if (/priya/i.test(args.fullName ?? '')) return DEMO_USER_IDS.priyaNaidoo
  if (args.role === 'manager' || args.role === 'admin') return DEMO_USER_IDS.manager
  return DEMO_USER_IDS.leratoMolefe
}

/** Prefer organisation id; fall back to seeded sample brokerage for Demo. */
export function resolveDemoTenantId(organisationId?: string | null): string {
  if (organisationId && UUID_RE.test(organisationId) && organisationId !== 'sample-tenant') return organisationId
  return DEMO_TENANT_ID
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value)
}
