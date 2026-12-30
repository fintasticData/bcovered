import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { rememberLoginEmail, rememberedLoginEmail } from './rememberedLogin'

const store = new Map<string, string>()

beforeAll(() => {
  if (typeof globalThis.localStorage !== 'undefined') return
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, String(value))
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
    },
  })
})

afterEach(() => {
  store.clear()
  try {
    localStorage.removeItem('bcovered_last_login_email')
  } catch {
    /* ignore */
  }
})

describe('remembered login email', () => {
  it('saves a live login email for the next sign-in form', () => {
    rememberLoginEmail('  Clinton@FintasticData.com ')
    expect(rememberedLoginEmail()).toBe('clinton@fintasticdata.com')
  })

  it('ignores seeded demo identities', () => {
    rememberLoginEmail('owner@umhlangabrokers.example.demo')
    expect(rememberedLoginEmail()).toBe('')
  })
})
