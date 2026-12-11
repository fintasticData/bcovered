import type { AgentActivitySummary, AgentState, AiHelperKey } from './types'
import { AI_HELPER_LIST, AGENT_STATE_LABEL, resolveHelperForJobType } from './registry'

export type JobSignal = {
  id: string
  title?: string
  jobType?: string
  status: string
  complete?: number
  total?: number
  updatedAt?: string
}

export type ApprovalSignal = {
  id: string
  title?: string
  status?: string
}

const ACTIVE = new Set(['queued', 'running', 'in_progress', 'processing', 'active', 'pending'])
const WAITING = new Set(['awaiting_approval', 'needs_approval', 'waiting', 'paused'])
const DONE = new Set(['completed', 'succeeded', 'success', 'done'])
const FAIL = new Set(['failed', 'error', 'cancelled', 'canceled'])

function normalizeStatus(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, '_')
}

function jobState(status: string): AgentState {
  const s = normalizeStatus(status)
  if (WAITING.has(s) || s.includes('approval')) return 'waiting_approval'
  if (FAIL.has(s)) return 'error'
  if (DONE.has(s)) return 'celebrating'
  if (s.includes('research') || s.includes('discover')) return 'researching'
  if (ACTIVE.has(s) || s.includes('run')) return 'working'
  return 'idle'
}

function progressLabel(job: JobSignal): string | undefined {
  if (job.complete == null || job.total == null || job.total <= 0) return undefined
  return `${job.complete}/${job.total}`
}

/**
 * Build per-character activity from real job/approval signals.
 * Never invents work — idle when nothing matches.
 */
export function buildTeamActivity(input: {
  jobs?: JobSignal[]
  approvals?: ApprovalSignal[]
  helping?: boolean
  thinking?: boolean
}): AgentActivitySummary[] {
  const jobs = input.jobs ?? []
  const approvals = (input.approvals ?? []).filter((a) => {
    const s = normalizeStatus(a.status ?? 'pending')
    return !DONE.has(s) && !FAIL.has(s)
  })

  const byHelper = new Map<AiHelperKey, JobSignal[]>()
  for (const helper of AI_HELPER_LIST) byHelper.set(helper.key, [])

  for (const job of jobs) {
    const key = resolveHelperForJobType(job.jobType ?? job.title)
    byHelper.get(key)!.push(job)
  }

  // Approvals without a job attribution go to Ava (orchestrator / needs you).
  const approvalCount = approvals.length

  return AI_HELPER_LIST.map((helper) => {
    const mine = byHelper.get(helper.key) ?? []
    const active = mine.filter((j) => {
      const st = jobState(j.status)
      return st === 'working' || st === 'researching' || st === 'waiting_approval' || st === 'error'
    })
    const recentDone = mine.filter((j) => jobState(j.status) === 'celebrating').slice(0, 3)
    const waitingMine = mine.filter((j) => jobState(j.status) === 'waiting_approval')
    const failed = mine.filter((j) => jobState(j.status) === 'error')

    let state: AgentState = 'idle'
    let headline = helper.key === 'ava' ? 'Available to help' : `Available for ${helper.roleLabel.toLowerCase()}`
    let detail: string | undefined
    let progress: string | undefined
    let deepLink: string | undefined
    const jobIds = active.map((j) => j.id)
    let helperApprovals = 0

    if (helper.key === 'ava' && approvalCount > 0 && active.length === 0 && !input.thinking) {
      state = 'waiting_approval'
      helperApprovals = approvalCount
      headline =
        approvalCount === 1 ? '1 decision waiting for you' : `${approvalCount} decisions waiting for you`
      detail = approvals[0]?.title
      deepLink = '/migration/app/processes'
    } else if (failed.length > 0) {
      state = 'error'
      headline = failed[0].title ?? 'Something needs attention'
      detail = 'Open the job to recover'
      deepLink = `/migration/app/processes/${failed[0].id}`
      jobIds.push(...failed.map((j) => j.id))
    } else if (waitingMine.length > 0) {
      state = 'waiting_approval'
      helperApprovals = waitingMine.length
      headline = waitingMine[0].title ?? 'Needs your approval'
      progress = progressLabel(waitingMine[0])
      deepLink = `/migration/app/processes/${waitingMine[0].id}`
    } else if (active.length > 0) {
      const top = active[0]
      state = jobState(top.status)
      if (state === 'idle') state = 'working'
      if ((top.jobType ?? '').toLowerCase().includes('research') || (top.jobType ?? '').toLowerCase().includes('discover')) {
        state = 'researching'
      }
      headline = top.title ?? 'Working on a job'
      progress = progressLabel(top)
      if (active.length > 1) detail = `+${active.length - 1} more active`
      deepLink = `/migration/app/processes/${top.id}`
    } else if (helper.key === 'ava' && input.thinking) {
      state = 'thinking'
      headline = 'Analysing your request'
    } else if (helper.key === 'ava' && input.helping) {
      state = 'helping'
      headline = 'Guiding you'
    } else if (recentDone.length > 0 && Date.now() - Date.parse(recentDone[0].updatedAt ?? '') < 120_000) {
      state = 'celebrating'
      headline = recentDone[0].title ?? 'Just finished'
      deepLink = `/migration/app/processes/${recentDone[0].id}`
    } else if (mine.length === 0 && helper.key !== 'ava') {
      state = 'idle'
      headline = `Available for ${helper.roleLabel.toLowerCase()}`
    }

    // Dino prefers process monitoring language when idle with open approvals elsewhere
    if (helper.key === 'dino' && state === 'idle' && approvalCount > 0 && active.length === 0) {
      state = 'waiting_approval'
      helperApprovals = approvalCount
      headline =
        approvalCount === 1 ? '1 record awaiting approval' : `${approvalCount} records awaiting approval`
      deepLink = '/migration/app/processes'
    }

    return {
      characterKey: helper.key,
      state,
      headline,
      detail,
      progressLabel: progress,
      jobIds: [...new Set(jobIds)],
      approvalCount: helperApprovals,
      deepLink,
    } satisfies AgentActivitySummary
  })
}

export function statusChipLabel(state: AgentState): string {
  return AGENT_STATE_LABEL[state] ?? state
}
