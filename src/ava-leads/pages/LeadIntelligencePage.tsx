import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleHelp, ExternalLink, Loader2, Play, Power, RefreshCw, X } from 'lucide-react'
import { PageHeader, LoadingState, ErrorState } from '@/broker/PageHeader'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import { Button } from '@/components/ui/button'
import { useDataCategory } from '@/lib/supabase/category'
import { formatDate, formatDateTime } from '@/lib/utils'
import { avaLeadsApi, PIPELINE_STAGES, type AvaLeadsCategory } from '../api'
import { IntelligenceNewsCards } from '../components/IntelligenceNewsCards'
import { SortableTh, useTableSort } from '../components/SortableTh'
import { ViewModeToggle, usePreferredListView } from '../components/ViewModeToggle'

const TABS = [
  { id: 'work', label: 'Work' },
  { id: 'news', label: 'News & research' },
  { id: 'prospects', label: 'Prospects' },
  { id: 'sources', label: 'Sources' },
  { id: 'engine', label: 'Engine' },
] as const
type TabId = (typeof TABS)[number]['id']

const HOW_TO_STEPS = [
  {
    title: 'Stay in Production',
    body: 'Use workspace Production — BCovered so jobs write live intelligence (not Demo inventions).',
  },
  {
    title: 'Confirm Fleet Hunter is On',
    body: 'Master switch ON, Fleet Hunter Start (not paused). On = waiting; Running = a job is in progress.',
  },
  {
    title: 'Set targets',
    body: 'Pick industries and regions (e.g. Gauteng). Aim for at least 5 prospects per cycle.',
  },
  {
    title: 'Run Fleet Hunter now',
    body: 'Creates an automation job and immediately ticks ava-leads-worker so work does not sit queued.',
  },
  {
    title: 'Watch the pipeline',
    body: 'Stages: news → companies → verify pages → store prospects. Refresh Stored Intelligence when the job completes.',
  },
  {
    title: 'Review and convert',
    body: 'Open a prospect drawer, then Convert to CRM Lead when ready. Browse results under Ava leads in CRM.',
  },
] as const

const INDUSTRIES = [
  'Logistics & transport',
  'Construction',
  'Retail & franchises',
  'Manufacturing',
  'Hospitality',
  'Security',
  'Agriculture',
  'Field services',
  'Professional services',
]

const REGIONS = [
  'Gauteng',
  'Western Cape',
  'KwaZulu-Natal',
  'Eastern Cape',
  'Free State',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
]

const MODES = [
  { id: 'research_only', label: 'Research and discover' },
  { id: 'research_profile', label: 'Research, profile and qualify' },
  { id: 'research_profile_qualify', label: 'Prepare propositions and allocate brokers' },
  { id: 'full_allocate', label: 'Full workflow with contact eligibility and approvals' },
] as const

const ACTIVE_STATUSES = new Set(['queued', 'running', 'claimed', 'leased'])

function jobProgress(job: Record<string, unknown>) {
  const progress = (job.progress ?? {}) as Record<string, unknown>
  return {
    phase: String(progress.phase ?? job.status ?? 'queued'),
    step: String(progress.step ?? (job.status === 'queued' ? 'Waiting for worker…' : 'In progress…')),
    stagesDone: Array.isArray(progress.stages_done) ? (progress.stages_done as string[]) : [],
  }
}

function stageState(
  stagePhase: string,
  activePhase: string,
  status: string,
  stagesDone: string[],
): 'done' | 'active' | 'pending' | 'failed' {
  if (status === 'failed') return activePhase === stagePhase ? 'failed' : stagesDone.includes(stagePhase) ? 'done' : 'pending'
  if (status === 'completed' || stagesDone.includes(stagePhase)) return 'done'
  if (activePhase === stagePhase || (activePhase === 'execute' && stagePhase === 'news')) return 'active'
  if (activePhase === 'done') return 'done'
  const order = PIPELINE_STAGES.map((s) => s.phase)
  const activeIdx = order.indexOf(activePhase as (typeof order)[number])
  const stageIdx = order.indexOf(stagePhase as (typeof order)[number])
  if (activeIdx >= 0 && stageIdx >= 0 && stageIdx < activeIdx) return 'done'
  return 'pending'
}

function strategyLabel(s: Record<string, unknown>, jobInProgress: boolean) {
  if (!s.enabled) return 'off'
  if (String(s.status) === 'paused') return 'paused'
  if (jobInProgress) return 'running'
  return 'on'
}

function dedupeByTitle<T extends Record<string, unknown>>(rows: T[], titleKey = 'title') {
  const map = new Map<string, T & { _count: number }>()
  for (const row of rows) {
    const key = String(row[titleKey] ?? row.id)
    const prev = map.get(key)
    if (!prev) map.set(key, { ...row, _count: 1 })
    else map.set(key, { ...prev, _count: prev._count + 1 })
  }
  return [...map.values()]
}

function profileEntries(profile: unknown): Array<{ key: string; value: string; status?: string }> {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return []
  return Object.entries(profile as Record<string, unknown>).map(([key, raw]) => {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>
      const value = obj.value
      return {
        key,
        value: Array.isArray(value) ? value.map(String).join(', ') : String(value ?? '—'),
        status: obj.status != null ? String(obj.status) : undefined,
      }
    }
    return { key, value: String(raw ?? '—') }
  })
}

function brokerBrief(research: unknown): Record<string, unknown> | null {
  if (!research || typeof research !== 'object' || Array.isArray(research)) return null
  const brief = (research as Record<string, unknown>).broker_brief
  if (!brief || typeof brief !== 'object' || Array.isArray(brief)) return null
  return brief as Record<string, unknown>
}

function hasDeepBrief(p: Record<string, unknown>) {
  return Boolean(brokerBrief(p.research))
}

export default function LeadIntelligencePage() {
  const category = useDataCategory()
  const cat: AvaLeadsCategory = category === 'live' ? 'live' : 'sample'
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const focusProspect = params.get('prospect')
  const tabParam = params.get('tab')
  const activeTab: TabId = TABS.some((t) => t.id === tabParam) ? (tabParam as TabId) : 'work'
  const [drainNote, setDrainNote] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(focusProspect)
  const [howToOpen, setHowToOpen] = useState(false)
  const [checkedIds, setCheckedIds] = useState<string[]>([])
  const [prospectView, setProspectView] = usePreferredListView('ava-leads-prospects-view', 'table')
  const [sourceView, setSourceView] = usePreferredListView('ava-leads-sources-view', 'table')
  const intelligenceRef = useRef<HTMLElement | null>(null)

  const setTab = (id: TabId) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (id === 'work') next.delete('tab')
        else next.set('tab', id)
        return next
      },
      { replace: true },
    )
  }

  const status = useQuery({
    queryKey: ['ava-leads-status', cat],
    queryFn: () => avaLeadsApi.getStatus(cat),
    refetchInterval: (q) => {
      const jobs = q.state.data?.recent_jobs ?? []
      return jobs.some((j) => ACTIVE_STATUSES.has(String(j.status))) ? 2500 : false
    },
  })
  const prospects = useQuery({
    queryKey: ['ava-leads-prospects', cat],
    queryFn: () => avaLeadsApi.listProspects(cat, { limit: 40 }),
    refetchInterval: () => ((status.data?.recent_jobs ?? []).some((j) => ACTIVE_STATUSES.has(String(j.status))) ? 4000 : false),
  })
  const intelligence = useQuery({
    queryKey: ['ava-leads-intelligence', cat],
    queryFn: () => avaLeadsApi.listIntelligence(cat, 40),
    refetchInterval: () => ((status.data?.recent_jobs ?? []).some((j) => ACTIVE_STATUSES.has(String(j.status))) ? 4000 : false),
  })
  const briefing = useQuery({
    queryKey: ['ava-leads-briefing', cat],
    queryFn: () => avaLeadsApi.briefing(cat),
    refetchInterval: () => ((status.data?.recent_jobs ?? []).some((j) => ACTIVE_STATUSES.has(String(j.status))) ? 5000 : false),
  })
  const costs = useQuery({
    queryKey: ['ava-leads-costs', cat],
    queryFn: () => avaLeadsApi.costs(cat),
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['ava-leads-status', cat] })
    void qc.invalidateQueries({ queryKey: ['ava-leads-prospects', cat] })
    void qc.invalidateQueries({ queryKey: ['ava-leads-intelligence', cat] })
    void qc.invalidateQueries({ queryKey: ['ava-leads-briefing', cat] })
    void qc.invalidateQueries({ queryKey: ['ava-leads-costs', cat] })
  }

  const configure = useMutation({
    mutationFn: (patch: Record<string, unknown>) => avaLeadsApi.configure(cat, patch),
    onSuccess: invalidate,
  })
  const setStrategy = useMutation({
    mutationFn: (a: { key: string; enabled?: boolean; status?: string }) =>
      avaLeadsApi.setStrategy(cat, a.key, { enabled: a.enabled, status: a.status }),
    onSuccess: invalidate,
  })
  const runNow = useMutation({
    mutationFn: (a: { jobType: string; strategyKey?: string; inputs?: Record<string, unknown> }) =>
      avaLeadsApi.runNow(cat, a.jobType, a.strategyKey, a.inputs ?? {}),
    onSuccess: () => {
      setDrainNote(null)
      setCheckedIds([])
      invalidate()
    },
  })
  const drainQueue = useMutation({
    mutationFn: () => avaLeadsApi.drainQueue(cat, 8),
    onSuccess: (results) => {
      const processed = results.filter((r) => r.processed).length
      setDrainNote(
        processed
          ? `Worker processed ${processed} job${processed === 1 ? '' : 's'}.`
          : 'No queued jobs for the worker to claim.',
      )
      invalidate()
    },
    onError: (err) => setDrainNote((err as Error).message || 'Worker tick failed'),
  })
  const cancelJob = useMutation({
    mutationFn: (id: string) => avaLeadsApi.cancelJob(cat, id),
    onSuccess: invalidate,
  })
  const pauseJob = useMutation({
    mutationFn: (id: string) => avaLeadsApi.pauseJob(cat, id),
    onSuccess: invalidate,
  })
  const convert = useMutation({
    mutationFn: (prospectId: string) => avaLeadsApi.convertToLead(cat, prospectId),
    onSuccess: (res) => {
      invalidate()
      const path = String(res.open_path ?? '')
      if (path.startsWith('/broker/leads/')) navigate(path)
    },
  })

  const engine = status.data?.engine as Record<string, unknown> | null | undefined
  const masterOn = Boolean(status.data?.master_enabled)
  const strategies = status.data?.strategies ?? []
  const jobs = status.data?.recent_jobs ?? []
  const sources = status.data?.sources ?? []

  const activeJobs = useMemo(() => jobs.filter((j) => ACTIVE_STATUSES.has(String(j.status))), [jobs])
  const runningStrategyKeys = useMemo(() => {
    const keys = new Set<string>()
    for (const j of activeJobs) {
      if (j.strategy_key) keys.add(String(j.strategy_key))
    }
    return keys
  }, [activeJobs])
  const focusJob = activeJobs[0] ?? null
  const focusMeta = focusJob ? jobProgress(focusJob) : null

  const selectedProspect = useMemo(
    () => (prospects.data ?? []).find((p) => String(p.id) === selectedId) ?? null,
    [prospects.data, selectedId],
  )

  const [dailyLimit, setDailyLimit] = useState(25)
  const [dailyBudget, setDailyBudget] = useState(100)

  useEffect(() => {
    if (engine) {
      setDailyLimit(Number(engine.daily_prospect_limit ?? 25))
      setDailyBudget(Number(engine.daily_budget_zar ?? 100))
    }
  }, [engine])

  useEffect(() => {
    if (focusProspect) setSelectedId(focusProspect)
  }, [focusProspect])

  useEffect(() => {
    if (!status.data) return
    const queued = (status.data.recent_jobs ?? []).filter((j) => String(j.status) === 'queued')
    if (!queued.length || drainQueue.isPending || drainQueue.isSuccess) return
    drainQueue.mutate()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once when status first loads with queued work
  }, [status.dataUpdatedAt])

  const openProspect = (id: string) => {
    setSelectedId(id)
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('prospect', id)
        return next
      },
      { replace: true },
    )
  }

  const closeProspect = () => {
    setSelectedId(null)
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('prospect')
        return next
      },
      { replace: true },
    )
  }

  const scrollToIntelligence = () => {
    intelligenceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const totals = (briefing.data?.totals ?? {}) as Record<string, unknown>
  const signalCards = dedupeByTitle(intelligence.data?.signals ?? [])
  const opportunityCards = dedupeByTitle(intelligence.data?.opportunities ?? [])
  const prospectRows = prospects.data ?? []
  const prospectGetter = useMemo(
    () => (p: Record<string, unknown>, key: string) => {
      if (key === 'completeness') return Number(p.profile_completeness ?? 0)
      if (key === 'score') return p.opportunity_score != null ? Number(p.opportunity_score) : null
      if (key === 'added') return p.created_at != null ? String(p.created_at) : null
      if (key === 'updated') return p.updated_at != null ? String(p.updated_at) : null
      if (key === 'business') return String(p.business_name ?? '')
      if (key === 'industry') return String(p.industry ?? '')
      if (key === 'stage') return String(p.intelligence_stage ?? '')
      return null
    },
    [],
  )
  const {
    sorted: sortedProspects,
    sortKey: prospectSortKey,
    sortDir: prospectSortDir,
    onSort: onProspectSort,
  } = useTableSort(prospectRows, 'updated', prospectGetter)

  const sourceGetter = useMemo(
    () => (s: Record<string, unknown>, key: string) => {
      if (key === 'reliability') return Number(s.reliability_rating ?? 0)
      if (key === 'last') return s.last_success_at != null ? String(s.last_success_at) : null
      if (key === 'source') return String(s.display_name ?? '')
      if (key === 'category') return String(s.category ?? '')
      return null
    },
    [],
  )
  const {
    sorted: sortedSources,
    sortKey: sourceSortKey,
    sortDir: sourceSortDir,
    onSort: onSourceSort,
  } = useTableSort(sources, 'reliability', sourceGetter)

  const unconvertedCount = prospectRows.filter((p) => !p.lead_open_path).length

  if (status.isLoading) return <LoadingState label="Loading Ava Lead Intelligence…" />
  if (status.error) return <ErrorState message={(status.error as Error).message || 'Failed to load Ava Lead Intelligence'} />

  return (
    <div className="space-y-3 p-3 sm:p-4">
      <PageHeader
        title="Ava Lead Intelligence"
        description="Live research pipeline: web market news → discover real companies → verify public pages → store verified prospects for review and CRM convert."
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            aria-expanded={howToOpen}
            aria-controls="ava-leads-howto"
            onClick={() => setHowToOpen((v) => !v)}
          >
            <CircleHelp className="h-4 w-4" aria-hidden />
            How to
          </Button>
        }
      />

      {howToOpen && (
        <section
          id="ava-leads-howto"
          className="panel space-y-3 border border-navy-200 bg-white p-4"
          aria-label="How to run Fleet Hunter for live leads"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Operator guide</p>
              <h2 className="text-base font-semibold text-navy-900">Get 5 verified live leads</h2>
              <p className="text-sm text-navy-600">
                Server worker <code className="text-xs">ava-leads-worker</code> calls fal with{' '}
                <code className="text-xs">BCOVERED_FAL_API_KEY</code> — no invented companies in Production.
              </p>
            </div>
            <Button type="button" size="sm" variant="ghost" aria-label="Close how to" onClick={() => setHowToOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HOW_TO_STEPS.map((step, idx) => (
              <li key={step.title} className="rounded-md border border-navy-100 bg-navy-50/40 p-3">
                <p className="text-xs font-semibold text-business-800">
                  {idx + 1}. {step.title}
                </p>
                <p className="mt-1 text-sm text-navy-700">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="text-xs text-navy-500">
            Full write-up: <code className="text-[11px]">docs/fintastic/AVA_LEADS.md</code>
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <Link to="/broker/leads" className="text-brand-800 hover:underline">
          Lead Hunter
        </Link>
        <Link to="/broker/leads?source=ava_leads" className="text-brand-800 hover:underline">
          Ava leads in CRM
        </Link>
        <Link to="/broker/routes?group=leads" className="text-brand-800 hover:underline">
          Prospect routes
        </Link>
        <Link to="/ava/amazenga" className="text-brand-800 hover:underline">
          My Day
        </Link>
        {unconvertedCount > 0 && (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-900 ring-1 ring-amber-200">
            {unconvertedCount} prospect{unconvertedCount === 1 ? '' : 's'} ready — convert from Prospects tab (CRM
            stays empty until then)
          </span>
        )}
      </div>

      {activeJobs.length > 0 && (
        <section className="rounded-md border border-business-200 bg-business-50/50 px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-navy-800">
              <Loader2 className="h-4 w-4 animate-spin text-business-700" aria-hidden />
              <span className="font-medium">{activeJobs.length} job active</span>
              <span className="text-xs text-navy-600">{focusMeta?.step}</span>
            </div>
            <Button size="sm" variant="outline" disabled={drainQueue.isPending} onClick={() => drainQueue.mutate()}>
              Process queue
            </Button>
          </div>
          <ol className="mt-2 grid grid-cols-5 gap-1">
            {PIPELINE_STAGES.map((stage) => {
              const state = stageState(
                stage.phase,
                focusMeta?.phase ?? 'queued',
                String(focusJob?.status ?? 'queued'),
                focusMeta?.stagesDone ?? [],
              )
              return (
                <li
                  key={stage.key}
                  className={`rounded px-1.5 py-1 text-[10px] ${
                    state === 'active'
                      ? 'bg-white font-semibold text-navy-900 ring-1 ring-business-400'
                      : state === 'done'
                        ? 'bg-brand-50 text-navy-800'
                        : 'bg-white/70 text-navy-500'
                  }`}
                >
                  {state === 'active' && <Loader2 className="mr-0.5 inline h-2.5 w-2.5 animate-spin" />}
                  {stage.label.replace(/^\d+\.\s*/, '')}
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {drainNote && !activeJobs.length && (
        <p className="text-xs text-navy-700" role="status">
          {drainNote}
        </p>
      )}

      <div className="flex flex-col gap-2 border-b border-navy-200 sm:flex-row sm:items-end sm:justify-between">
        <nav
          className="-mb-px flex gap-0.5 overflow-x-auto pb-px [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Lead Intelligence sections"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 cursor-pointer border-b-2 px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                activeTab === t.id ? 'border-brand-700 text-brand-900' : 'border-transparent text-navy-600 hover:text-navy-900'
              }`}
            >
              {t.label}
              {t.id === 'prospects' ? ` (${prospectRows.length})` : ''}
              {t.id === 'news' ? ` (${signalCards.length})` : ''}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-1 pb-1">
          <Button size="sm" variant="ghost" onClick={invalidate} aria-label="Refresh">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 sm:flex-none"
            disabled={runNow.isPending}
            onClick={() => runNow.mutate({ jobType: 'fleet_hunter_cycle', strategyKey: 'fleet_hunter' })}
          >
            {runNow.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Run Fleet Hunter
          </Button>
        </div>
      </div>

      {activeTab === 'work' && (
        <div className="grid gap-3 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="panel space-y-2 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-navy-900">Strategies</h3>
                <p className="text-[11px] text-navy-600">
                  Engine {masterOn ? 'ON' : 'OFF'} · On = waiting · Running = job in progress
                </p>
              </div>
              <Button
                size="sm"
                variant={masterOn ? 'outline' : 'default'}
                disabled={configure.isPending}
                onClick={() => {
                  if (!engine) {
                    configure.mutate({
                      master_enabled: true,
                      operating_mode: 'research_profile',
                      daily_prospect_limit: dailyLimit,
                      daily_budget_zar: dailyBudget,
                    })
                  } else configure.mutate({ master_enabled: !masterOn })
                }}
              >
                <Power className="h-3.5 w-3.5" /> {masterOn ? 'Off' : 'On'}
              </Button>
            </div>
            <div className="max-h-[16rem] overflow-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="sticky top-0 bg-white text-[11px] uppercase text-navy-600">
                  <tr>
                    <th className="py-1.5 pr-2">Strategy</th>
                    <th className="py-1.5 pr-2">Status</th>
                    <th className="py-1.5">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {strategies.map((s) => {
                    const key = String(s.strategy_key)
                    const jobInProgress = runningStrategyKeys.has(key)
                    const label = strategyLabel(s, jobInProgress)
                    return (
                      <tr key={String(s.id)} className="border-t border-navy-100">
                        <td className="py-1.5 pr-2">
                          <div className="font-medium text-navy-900">{String(s.display_name)}</div>
                        </td>
                        <td className="py-1.5 pr-2 text-xs">
                          {jobInProgress && <Loader2 className="mr-1 inline h-3 w-3 animate-spin text-business-700" />}
                          <span className={jobInProgress ? 'font-medium text-business-800' : 'text-navy-600'}>{label}</span>
                        </td>
                        <td className="py-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setStrategy.mutate({
                                key,
                                enabled: !s.enabled,
                                status: !s.enabled ? 'running' : 'stopped',
                              })
                            }
                          >
                            {s.enabled ? 'Stop' : 'Start'}
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                  {!strategies.length && (
                    <tr>
                      <td colSpan={3} className="py-2 text-xs text-navy-600">
                        Switch engine on to seed strategies.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" disabled={runNow.isPending} onClick={() => runNow.mutate({ jobType: 'market_research' })}>
                Market research
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={runNow.isPending}
                title="Uses fal web search for company brief, insurance outlook and competitors (up to 5)"
                onClick={() =>
                  runNow.mutate({
                    jobType: 'enrich_profiles',
                    strategyKey: 'fleet_hunter',
                    inputs: { limit: 5 },
                  })
                }
              >
                Deep enrich (AI)
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={runNow.isPending}
                onClick={() => runNow.mutate({ jobType: 'score_and_propose', strategyKey: 'fleet_hunter' })}
              >
                Score & propose
              </Button>
            </div>
          </section>
          <div className="space-y-3">
            <section className="panel space-y-2 p-3">
              <h3 className="text-sm font-semibold text-navy-900">Today (SAST)</h3>
              <div className="grid grid-cols-2 gap-1.5 text-center text-sm sm:grid-cols-4">
                {[
                  ['Signals', briefing.data?.new_signals ?? 0],
                  ['Prospects', briefing.data?.new_prospects ?? 0],
                  ['Qualified', briefing.data?.qualified ?? 0],
                  ['Props', briefing.data?.propositions_prepared ?? 0],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded bg-navy-50 px-1 py-2">
                    <div className="text-[10px] text-navy-600">{k}</div>
                    <div className="text-lg font-semibold text-navy-900">{String(v)}</div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-navy-600">
                Stored · {String(totals.signals ?? 0)} signals · {String(totals.prospects ?? 0)} prospects
              </p>
            </section>
            <section className="panel space-y-1.5 p-3">
              <h3 className="text-sm font-semibold text-navy-900">Recent jobs</h3>
              <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">
                {jobs.slice(0, 8).map((j) => {
                  const meta = jobProgress(j)
                  const active = ACTIVE_STATUSES.has(String(j.status))
                  return (
                    <li key={String(j.id)} className="flex justify-between gap-2 border-b border-navy-50 pb-1">
                      <div>
                        <span className="font-medium text-navy-900">{String(j.job_type)}</span>
                        <span className="text-navy-500"> · {String(j.status)}</span>
                        <div className="text-[10px] text-navy-500">{meta.step}</div>
                      </div>
                      {String(j.status) === 'completed' && (
                        <button
                          type="button"
                          className="text-brand-800 hover:underline"
                          onClick={() => {
                            setTab('news')
                            scrollToIntelligence()
                          }}
                        >
                          View
                        </button>
                      )}
                      {active && <Loader2 className="h-3 w-3 animate-spin text-business-700" />}
                    </li>
                  )
                })}
                {!jobs.length && <li className="text-navy-600">No jobs yet.</li>}
              </ul>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'news' && (
        <section ref={intelligenceRef} className="space-y-2">
          <IntelligenceNewsCards
            signals={signalCards}
            evidence={intelligence.data?.evidence ?? []}
            opportunities={opportunityCards}
          />
        </section>
      )}

      {activeTab === 'prospects' && (
        <section className="panel space-y-2 p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-navy-900">Prospect pool</h3>
              <p className="text-[11px] text-navy-600">
                Select → <strong>Deep enrich</strong> for AI company brief, insurance outlook and competitors. Open for
                drawer. CRM only after Convert.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ViewModeToggle value={prospectView} onChange={setProspectView} />
              <Button
                size="sm"
                variant="outline"
                className="flex-1 sm:flex-none"
                disabled={runNow.isPending || checkedIds.length === 0}
                onClick={() =>
                  runNow.mutate({
                    jobType: 'enrich_profiles',
                    strategyKey: 'fleet_hunter',
                    inputs: { prospect_ids: checkedIds.slice(0, 8), limit: Math.min(8, checkedIds.length) },
                  })
                }
              >
                {runNow.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Deep enrich ({Math.min(8, checkedIds.length)})
              </Button>
              <Link to="/broker/leads?source=ava_leads" className="text-xs text-brand-800 hover:underline">
                CRM →
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-navy-600">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                aria-label="Select visible prospects"
                checked={sortedProspects.length > 0 && checkedIds.length === sortedProspects.length}
                onChange={(e) => {
                  if (e.target.checked) setCheckedIds(sortedProspects.map((p) => String(p.id)))
                  else setCheckedIds([])
                }}
              />
              Select all visible
            </label>
            {checkedIds.length > 0 && <span>{checkedIds.length} selected</span>}
          </div>

          {prospectView === 'cards' ? (
            <div className="grid max-h-[32rem] gap-2 overflow-auto sm:grid-cols-2 xl:grid-cols-3">
              {sortedProspects.map((p) => {
                const id = String(p.id)
                const checked = checkedIds.includes(id)
                return (
                  <article
                    key={id}
                    className={`rounded-lg border p-3 transition ${
                      selectedId === id ? 'border-brand-400 bg-brand-50/60' : 'border-navy-100 bg-white hover:border-brand-200'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-1"
                        aria-label={`Select ${String(p.business_name)}`}
                        checked={checked}
                        onChange={() =>
                          setCheckedIds((prev) => (checked ? prev.filter((x) => x !== id) : [...prev, id]))
                        }
                      />
                      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openProspect(id)}>
                        <p className="truncate text-sm font-semibold text-brand-900">{String(p.business_name)}</p>
                        <p className="mt-0.5 text-[11px] text-navy-600">
                          {String(p.industry ?? '—')}
                          {p.area ? ` · ${String(p.area)}` : ''}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                          {hasDeepBrief(p) ? (
                            <span className="rounded bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-900">Brief ready</span>
                          ) : (
                            <span className="rounded bg-navy-50 px-1.5 py-0.5 text-navy-600">No brief</span>
                          )}
                          <span className="rounded bg-navy-50 px-1.5 py-0.5 text-navy-700">
                            Score {p.opportunity_score != null ? String(p.opportunity_score) : '—'}
                          </span>
                          <span className="rounded bg-navy-50 px-1.5 py-0.5 text-navy-700">
                            {String(p.profile_completeness ?? 0)}%
                          </span>
                          <span className="rounded bg-navy-50 px-1.5 py-0.5 text-navy-700">{String(p.intelligence_stage)}</span>
                        </div>
                        <p className="mt-2 text-[10px] text-navy-500">
                          Updated {formatDateTime(p.updated_at != null ? String(p.updated_at) : null)}
                        </p>
                      </button>
                    </div>
                  </article>
                )
              })}
              {!sortedProspects.length && (
                <p className="col-span-full py-6 text-center text-sm text-navy-600">No researched prospects yet.</p>
              )}
            </div>
          ) : (
            <div className="-mx-3 overflow-x-auto sm:mx-0">
              <div className="max-h-[28rem] min-w-[40rem] overflow-auto px-3 sm:min-w-0 sm:px-0">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr>
                      <th className="w-8 py-1.5 pr-1">
                        <span className="sr-only">Select</span>
                      </th>
                      <SortableTh label="Business" col="business" sortKey={prospectSortKey} sortDir={prospectSortDir} onSort={onProspectSort} />
                      <SortableTh label="Industry" col="industry" sortKey={prospectSortKey} sortDir={prospectSortDir} onSort={onProspectSort} />
                      <th className="py-1.5 pr-3 text-[11px] font-semibold tracking-wide text-navy-600 uppercase">Brief</th>
                      <SortableTh label="Score" col="score" sortKey={prospectSortKey} sortDir={prospectSortDir} onSort={onProspectSort} />
                      <SortableTh label="Complete" col="completeness" sortKey={prospectSortKey} sortDir={prospectSortDir} onSort={onProspectSort} />
                      <SortableTh label="Stage" col="stage" sortKey={prospectSortKey} sortDir={prospectSortDir} onSort={onProspectSort} />
                      <SortableTh label="Updated" col="updated" sortKey={prospectSortKey} sortDir={prospectSortDir} onSort={onProspectSort} />
                    </tr>
                  </thead>
                  <tbody>
                    {sortedProspects.map((p) => {
                      const id = String(p.id)
                      const checked = checkedIds.includes(id)
                      return (
                        <tr
                          key={id}
                          className={`border-t border-navy-100 hover:bg-brand-50/40 ${selectedId === id ? 'bg-brand-50' : ''}`}
                        >
                          <td className="py-1.5 pr-1" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`Select ${String(p.business_name)}`}
                              checked={checked}
                              onChange={() =>
                                setCheckedIds((prev) => (checked ? prev.filter((x) => x !== id) : [...prev, id]))
                              }
                            />
                          </td>
                          <td
                            className="cursor-pointer py-1.5 pr-2 font-medium text-brand-900"
                            onClick={() => openProspect(id)}
                          >
                            {String(p.business_name)}
                          </td>
                          <td className="cursor-pointer py-1.5 pr-2 text-xs" onClick={() => openProspect(id)}>
                            {String(p.industry ?? '—')}
                          </td>
                          <td className="py-1.5 pr-2 text-xs">
                            {hasDeepBrief(p) ? (
                              <span className="rounded bg-brand-50 px-1.5 py-0.5 font-medium text-brand-900">Ready</span>
                            ) : (
                              <span className="text-navy-500">—</span>
                            )}
                          </td>
                          <td className="cursor-pointer py-1.5 pr-2 text-xs" onClick={() => openProspect(id)}>
                            {p.opportunity_score != null ? String(p.opportunity_score) : '—'}
                          </td>
                          <td className="cursor-pointer py-1.5 pr-2 text-xs" onClick={() => openProspect(id)}>
                            {String(p.profile_completeness ?? 0)}%
                          </td>
                          <td className="cursor-pointer py-1.5 pr-2 text-xs" onClick={() => openProspect(id)}>
                            {String(p.intelligence_stage)}
                          </td>
                          <td className="cursor-pointer py-1.5 text-xs" onClick={() => openProspect(id)}>
                            {formatDateTime(p.updated_at != null ? String(p.updated_at) : null)}
                          </td>
                        </tr>
                      )
                    })}
                    {!sortedProspects.length && (
                      <tr>
                        <td colSpan={8} className="py-3 text-sm text-navy-600">
                          No researched prospects yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'sources' && (
        <section className="panel space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-navy-900">Research source registry</h3>
            <ViewModeToggle value={sourceView} onChange={setSourceView} />
          </div>
          {sourceView === 'cards' ? (
            <div className="grid max-h-[28rem] gap-2 overflow-auto sm:grid-cols-2 lg:grid-cols-3">
              {sortedSources.map((s) => (
                <article key={String(s.id)} className="rounded-lg border border-navy-100 bg-white p-3">
                  <p className="text-sm font-semibold text-navy-900">{String(s.display_name)}</p>
                  <p className="text-[10px] text-navy-500">{String(s.source_key)}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                    <span className="rounded bg-navy-50 px-1.5 py-0.5 text-navy-700">{String(s.category)}</span>
                    <span className="rounded bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-900">
                      {Number(s.reliability_rating ?? 0).toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-2 text-[10px] text-navy-500">
                    Last success {s.last_success_at ? formatDateTime(String(s.last_success_at)) : '—'}
                  </p>
                </article>
              ))}
              {!sortedSources.length && (
                <p className="col-span-full py-6 text-center text-sm text-navy-600">No sources registered.</p>
              )}
            </div>
          ) : (
            <div className="-mx-3 overflow-x-auto sm:mx-0">
              <div className="max-h-[28rem] min-w-[32rem] overflow-auto px-3 sm:min-w-0 sm:px-0">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr>
                      <SortableTh label="Source" col="source" sortKey={sourceSortKey} sortDir={sourceSortDir} onSort={onSourceSort} />
                      <SortableTh label="Category" col="category" sortKey={sourceSortKey} sortDir={sourceSortDir} onSort={onSourceSort} />
                      <SortableTh label="Reliability" col="reliability" sortKey={sourceSortKey} sortDir={sourceSortDir} onSort={onSourceSort} />
                      <SortableTh label="Last success" col="last" sortKey={sourceSortKey} sortDir={sourceSortDir} onSort={onSourceSort} />
                    </tr>
                  </thead>
                  <tbody>
                    {sortedSources.map((s) => (
                      <tr key={String(s.id)} className="border-t border-navy-100">
                        <td className="py-1.5 pr-2">
                          <div className="font-medium">{String(s.display_name)}</div>
                          <div className="text-[10px] text-navy-500">{String(s.source_key)}</div>
                        </td>
                        <td className="py-1.5 pr-2 text-xs">{String(s.category)}</td>
                        <td className="py-1.5 pr-2 text-xs">{Number(s.reliability_rating ?? 0).toFixed(2)}</td>
                        <td className="py-1.5 text-xs">{s.last_success_at ? formatDateTime(String(s.last_success_at)) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'engine' && (
        <section className="panel space-y-3 p-3">
          <h3 className="text-sm font-semibold text-navy-900">Engine settings</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-navy-800">Operating mode</span>
              <select
                className="field w-full py-1.5 text-xs"
                value={String(engine?.operating_mode ?? 'research_profile')}
                onChange={(e) => configure.mutate({ operating_mode: e.target.value })}
              >
                {MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-navy-800">Prospects / day</span>
              <input
                type="number"
                className="field w-full py-1.5 text-xs"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(Number(e.target.value))}
                onBlur={() => configure.mutate({ daily_prospect_limit: dailyLimit })}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-navy-800">Daily budget (R)</span>
              <input
                type="number"
                className="field w-full py-1.5 text-xs"
                value={dailyBudget}
                onChange={(e) => setDailyBudget(Number(e.target.value))}
                onBlur={() => configure.mutate({ daily_budget_zar: dailyBudget })}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-navy-800">Morning briefing</span>
              <input
                className="field w-full py-1.5 text-xs"
                defaultValue={String(engine?.morning_briefing_time ?? '07:30')}
                onBlur={(e) => configure.mutate({ morning_briefing_time: e.target.value })}
              />
            </label>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-navy-800">Target industries</p>
            <div className="flex flex-wrap gap-1">
              {INDUSTRIES.map((i) => {
                const selected = ((engine?.target_industries as string[]) ?? []).some((x) =>
                  x.toLowerCase().includes(i.split(' ')[0]!.toLowerCase()),
                )
                return (
                  <button
                    key={i}
                    type="button"
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${
                      selected ? 'border-brand-600 bg-brand-50 text-brand-900' : 'border-navy-200 text-navy-700'
                    }`}
                    onClick={() => {
                      const current = new Set((engine?.target_industries as string[]) ?? [])
                      const key = i.split('&')[0]!.trim().toLowerCase().replace(/\s+/g, '_')
                      if (current.has(key)) current.delete(key)
                      else current.add(key)
                      configure.mutate({ target_industries: [...current] })
                    }}
                  >
                    {i}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-navy-800">Target regions</p>
            <div className="flex flex-wrap gap-1">
              {REGIONS.map((r) => {
                const selected = ((engine?.target_regions as string[]) ?? []).includes(r)
                return (
                  <button
                    key={r}
                    type="button"
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${
                      selected ? 'border-brand-600 bg-brand-50 text-brand-900' : 'border-navy-200 text-navy-700'
                    }`}
                    onClick={() => {
                      const current = new Set((engine?.target_regions as string[]) ?? [])
                      if (current.has(r)) current.delete(r)
                      else current.add(r)
                      configure.mutate({ target_regions: [...current] })
                    }}
                  >
                    {r}
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      )}


      <RightSlideout
        open={Boolean(selectedProspect)}
        onClose={closeProspect}
        size="wide"
        title={selectedProspect ? String(selectedProspect.business_name) : 'Prospect'}
        subtitle={
          selectedProspect ? (
            <span className="text-sm text-navy-600">
              {String(selectedProspect.industry ?? '—')}
              {selectedProspect.area ? ` · ${String(selectedProspect.area)}` : ''}
              {' · '}
              Updated {formatDateTime(selectedProspect.updated_at != null ? String(selectedProspect.updated_at) : null)}
            </span>
          ) : undefined
        }
        footer={
          selectedProspect ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={runNow.isPending}
                onClick={() =>
                  runNow.mutate({
                    jobType: 'enrich_profiles',
                    strategyKey: 'fleet_hunter',
                    inputs: { prospect_ids: [String(selectedProspect.id)], limit: 1 },
                  })
                }
              >
                {runNow.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {hasDeepBrief(selectedProspect) ? 'Refresh AI brief' : 'Deep enrich (AI)'}
              </Button>
              {selectedProspect.lead_open_path ? (
                <Button size="sm" asChild>
                  <Link to={String(selectedProspect.lead_open_path)}>Open CRM lead</Link>
                </Button>
              ) : (
                <Button size="sm" disabled={convert.isPending} onClick={() => convert.mutate(String(selectedProspect.id))}>
                  {convert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Convert to CRM lead
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={closeProspect}>
                Close
              </Button>
            </div>
          ) : null
        }
      >
        {selectedProspect && (
          <div className="space-y-4 text-sm">
            {convert.isError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-800">{(convert.error as Error).message}</p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <div className="text-xs text-navy-600">Score</div>
                <div className="font-medium">{selectedProspect.opportunity_score != null ? String(selectedProspect.opportunity_score) : '—'}</div>
              </div>
              <div>
                <div className="text-xs text-navy-600">Completeness</div>
                <div className="font-medium">{String(selectedProspect.profile_completeness ?? 0)}%</div>
              </div>
              <div>
                <div className="text-xs text-navy-600">Stage</div>
                <div className="font-medium">{String(selectedProspect.intelligence_stage)}</div>
              </div>
              <div>
                <div className="text-xs text-navy-600">Strategy</div>
                <div className="font-medium">{String(selectedProspect.source_strategy_key ?? '—')}</div>
              </div>
            </div>

            <div className="space-y-1">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700">Contact & web</h4>
              <p className="text-xs text-navy-700">Email: {String(selectedProspect.email ?? '—')}</p>
              <p className="text-xs text-navy-700">Phone: {String(selectedProspect.phone ?? '—')}</p>
              {selectedProspect.website ? (
                <a
                  href={String(selectedProspect.website)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" /> {String(selectedProspect.website)}
                </a>
              ) : (
                <p className="text-xs text-navy-700">Website: —</p>
              )}
            </div>

            {(() => {
              const brief = brokerBrief(selectedProspect.research)
              if (!brief) {
                return (
                  <div className="rounded-md border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-950">
                    No deep AI brief yet. Use <strong>Deep enrich (AI)</strong> to pull company overview, insurance
                    outlook, market context and competitors via fal.
                  </div>
                )
              }
              const covers = Array.isArray(brief.recommended_covers) ? (brief.recommended_covers as unknown[]) : []
              const points = Array.isArray(brief.broker_talking_points) ? (brief.broker_talking_points as unknown[]) : []
              const competitors = Array.isArray(brief.competitors) ? (brief.competitors as Array<Record<string, unknown>>) : []
              const citations = Array.isArray(brief.citations) ? (brief.citations as unknown[]) : []
              return (
                <div className="space-y-3">
                  <div className="rounded-md border border-business-200 bg-business-50/40 px-3 py-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-business-800">Company overview</h4>
                    <p className="mt-1 text-sm text-navy-900">{String(brief.company_overview ?? '—')}</p>
                    <p className="mt-2 text-xs text-navy-700">
                      <span className="font-medium">What they do:</span> {String(brief.what_they_do ?? '—')}
                    </p>
                    <p className="mt-1 text-xs text-navy-700">
                      <span className="font-medium">Fleet / assets:</span> {String(brief.fleet_or_assets ?? '—')}
                    </p>
                    <p className="mt-1 text-xs text-navy-700">
                      <span className="font-medium">Locations:</span> {String(brief.locations ?? '—')}
                    </p>
                  </div>
                  <div className="rounded-md border border-navy-100 px-3 py-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700">Insurance outlook</h4>
                    <p className="mt-1 text-sm text-navy-900">{String(brief.insurance_outlook ?? '—')}</p>
                    {covers.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {covers.map((c) => (
                          <span key={String(c)} className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-900">
                            {String(c)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="rounded-md border border-navy-100 px-3 py-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700">Market & competitors</h4>
                    <p className="mt-1 text-sm text-navy-900">{String(brief.market_summary ?? '—')}</p>
                    {competitors.length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs text-navy-700">
                        {competitors.map((c, i) => (
                          <li key={`${String(c.name)}-${i}`}>
                            <span className="font-medium text-navy-900">{String(c.name)}</span>
                            {c.note ? ` — ${String(c.note)}` : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {points.length > 0 && (
                    <div className="rounded-md border border-navy-100 px-3 py-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700">Broker talking points</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-navy-900">
                        {points.map((pt) => (
                          <li key={String(pt)}>{String(pt)}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {citations.length > 0 && (
                    <div className="space-y-1">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700">Citations</h4>
                      <ul className="space-y-0.5 text-xs">
                        {citations.slice(0, 6).map((u) => (
                          <li key={String(u)}>
                            <a href={String(u)} target="_blank" rel="noreferrer" className="text-brand-800 hover:underline">
                              {String(u)}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            })()}

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700">Collected profile fields</h4>
              {profileEntries(selectedProspect.profile).length ? (
                <ul className="space-y-1.5">
                  {profileEntries(selectedProspect.profile).map((row) => (
                    <li key={row.key} className="rounded-md border border-navy-100 px-2.5 py-1.5">
                      <div className="text-[11px] font-medium text-navy-800">{row.key.replace(/_/g, ' ')}</div>
                      <div className="text-xs text-navy-900">{row.value}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-navy-600">No profile fields yet.</p>
              )}
            </div>
          </div>
        )}
      </RightSlideout>
    </div>
  )
}
