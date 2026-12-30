import { describe, expect, it } from 'vitest'
import { canAccess, canAssignSiteRole } from './access'
import {
  appPath,
  avaPath,
  documentTitleFor,
  DEV_TITLE,
  fromLegacyMigration,
  isAvaPath,
  isDevPath,
  isDevSignInRequest,
  normaliseNext,
  signInPath,
  SITE_TITLE,
} from './routes'

describe('route map', () => {
  it('builds live-site paths', () => {
    expect(avaPath()).toBe('/ava')
    expect(avaPath('desk/1')).toBe('/ava/desk/1')
    expect(appPath('/my-day')).toBe('/app/my-day')
    expect(signInPath('/account')).toBe('/sign-in?next=%2Faccount')
  })

  it('separates Development from the live site', () => {
    for (const p of ['/dev', '/dev/business', '/broker/customers', '/my', '/ava/surface', '/about']) expect(isDevPath(p)).toBe(true)
    for (const p of ['/', '/about-us', '/contact-us', '/business', '/sign-in', '/ava', '/app', '/pi', '/mcp']) expect(isDevPath(p)).toBe(false)
    expect(isAvaPath('/ava/desk')).toBe(true)
    expect(isAvaPath('/ava/amazenga')).toBe(false)
    expect(documentTitleFor('/')).toBe(SITE_TITLE)
    expect(documentTitleFor('/broker')).toBe(DEV_TITLE)
  })

  it('redirects legacy /migration addresses', () => {
    expect(fromLegacyMigration('/migration')).toBe('/')
    expect(fromLegacyMigration('/migration/app/demos')).toBe('/app/demos')
    expect(normaliseNext('/migration/ava?x=1#y')).toBe('/ava?x=1#y')
  })

  it('detects Development sign-in requests', () => {
    expect(isDevSignInRequest(new URLSearchParams('zone=client'))).toBe(true)
    expect(isDevSignInRequest(new URLSearchParams('next=/broker'))).toBe(true)
    expect(isDevSignInRequest(new URLSearchParams('next=/account'))).toBe(false)
  })
})

describe('site access roles', () => {
  it('grants areas by role', () => {
    expect(canAccess(null, 'mcp')).toBe(false)
    expect(canAccess('operator', 'mcp')).toBe(true)
    expect(canAccess('operator', 'development')).toBe(false)
    expect(canAccess('developer', 'development')).toBe(true)
    expect(canAccess('developer', 'access_admin')).toBe(false)
    for (const area of ['development', 'mcp', 'access_admin'] as const) expect(canAccess('system_owner', area)).toBe(true)
  })

  it('blocks role changes for yourself and demo accounts', () => {
    expect(canAssignSiteRole({ user_id: 'a', site_role: null, is_demo: false }, 'b')).toBe(true)
    expect(canAssignSiteRole({ user_id: 'a', site_role: 'developer', is_demo: false }, 'b')).toBe(true)
    expect(canAssignSiteRole({ user_id: 'a', site_role: 'system_owner', is_demo: false }, 'b')).toBe(true)
    expect(canAssignSiteRole({ user_id: 'a', site_role: null, is_demo: false }, 'a')).toBe(false)
    expect(canAssignSiteRole({ user_id: 'a', site_role: null, is_demo: true }, 'b')).toBe(false)
  })
})
