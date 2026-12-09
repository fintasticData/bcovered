import type { AnalyticalSkillId } from './analyticalSkills'
import type { VarianceResult, DescriptiveResult, JoinValidateResult } from './runners'

export type SmartQuerySpec = {
  id: string
  title: string
  skill: AnalyticalSkillId
  datasetId: string
  params: Record<string, string>
  createdAt: string
  lastRunAt?: string
  audiences: Array<'broker' | 'ceo' | 'sales'>
  interestTags: string[]
}

export type SmartQueryRun = {
  id: string
  queryId: string
  ranAt: string
  result: VarianceResult | DescriptiveResult | JoinValidateResult
}

const QKEY = 'bcovered_az_smart_queries_v1'
const RKEY = 'bcovered_az_smart_query_runs_v1'

function load<T>(key: string): T[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(key)
    if (raw) return JSON.parse(raw) as T[]
  } catch {
    /* empty */
  }
  return []
}

let queries = load<SmartQuerySpec>(QKEY)
let runs = load<SmartQueryRun>(RKEY)

function persist() {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(QKEY, JSON.stringify(queries.slice(0, 50)))
    localStorage.setItem(RKEY, JSON.stringify(runs.slice(0, 80)))
  } catch {
    /* quota */
  }
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

export const smartQueryStore = {
  list(): SmartQuerySpec[] {
    return [...queries]
  },
  get(id: string) {
    return queries.find((q) => q.id === id)
  },
  save(partial: Omit<SmartQuerySpec, 'id' | 'createdAt'> & { id?: string }): SmartQuerySpec {
    const q: SmartQuerySpec = {
      id: partial.id ?? uid('sq'),
      createdAt: new Date().toISOString(),
      ...partial,
    }
    queries = [q, ...queries.filter((x) => x.id !== q.id)]
    persist()
    return q
  },
  recordRun(queryId: string, result: SmartQueryRun['result']): SmartQueryRun {
    const run: SmartQueryRun = {
      id: uid('sqr'),
      queryId,
      ranAt: new Date().toISOString(),
      result,
    }
    runs = [run, ...runs]
    queries = queries.map((q) => (q.id === queryId ? { ...q, lastRunAt: run.ranAt } : q))
    persist()
    return run
  },
  history(queryId?: string): SmartQueryRun[] {
    return queryId ? runs.filter((r) => r.queryId === queryId) : [...runs]
  },
}

export type InterestProfile = {
  userKey: string
  role: string
  interests: string[]
  updatedAt: string
}

const IKEY = 'bcovered_az_interests_v1'

export function loadInterestProfile(userKey: string): InterestProfile {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(IKEY)
      if (raw) {
        const all = JSON.parse(raw) as InterestProfile[]
        const found = all.find((p) => p.userKey === userKey)
        if (found) return found
      }
    }
  } catch {
    /* default */
  }
  return {
    userKey,
    role: 'broker',
    interests: ['renewals', 'valuation variance', 'open quotes'],
    updatedAt: new Date().toISOString(),
  }
}

export function saveInterestProfile(profile: InterestProfile) {
  try {
    if (typeof localStorage === 'undefined') return
    const raw = localStorage.getItem(IKEY)
    const all = raw ? (JSON.parse(raw) as InterestProfile[]) : []
    const next = [profile, ...all.filter((p) => p.userKey !== profile.userKey)]
    localStorage.setItem(IKEY, JSON.stringify(next.slice(0, 20)))
  } catch {
    /* quota */
  }
}
