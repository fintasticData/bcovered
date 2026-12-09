import type { BulkJob, BulkJobRecord } from '../types/surfaceSpec'

const jobs = new Map<string, BulkJob>()
const usedKeys = new Set<string>()

function id(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export function createBulkPreview(input: {
  capabilityKey: string
  title: string
  records: Array<{ id: string; label: string; preview?: Record<string, unknown> }>
  idempotencyKey: string
  dryRun?: boolean
  pursuitId?: string
}): BulkJob | { error: string; existing?: BulkJob } {
  if (usedKeys.has(input.idempotencyKey)) {
    const existing = [...jobs.values()].find((j) => j.idempotencyKey === input.idempotencyKey)
    return { error: 'Duplicate execution blocked by idempotency key', existing }
  }
  if (!input.records.length) return { error: 'No records selected for bulk preview' }

  const now = new Date().toISOString()
  const job: BulkJob = {
    id: id('bulk'),
    capabilityKey: input.capabilityKey,
    title: input.title,
    status: 'preview',
    createdAt: now,
    updatedAt: now,
    idempotencyKey: input.idempotencyKey,
    dryRun: input.dryRun ?? true,
    pursuitId: input.pursuitId,
    records: input.records.map(
      (r): BulkJobRecord => ({
        id: r.id,
        label: r.label,
        status: 'validated',
        preview: r.preview,
        message: 'Validated against business rules (demo)',
      }),
    ),
    summary: `Preview ${input.records.length} record(s). Dry run: ${input.dryRun !== false}.`,
  }
  jobs.set(job.id, job)
  return job
}

export function requestBulkApproval(jobId: string): BulkJob | { error: string } {
  const job = jobs.get(jobId)
  if (!job) return { error: 'Bulk job not found' }
  if (job.status !== 'preview') return { error: `Cannot approve from status ${job.status}` }
  const next: BulkJob = {
    ...job,
    status: 'awaiting_approval',
    updatedAt: new Date().toISOString(),
    records: job.records.map((r) => ({ ...r, status: 'approved' })),
    summary: 'Awaiting explicit broker approval before execution.',
  }
  jobs.set(jobId, next)
  return next
}

/** Level-4 gate — requires explicit approve; never silent. */
export function executeBulkJob(jobId: string, approved: boolean): BulkJob | { error: string } {
  const job = jobs.get(jobId)
  if (!job) return { error: 'Bulk job not found' }
  if (!approved) return { error: 'Execution refused — explicit approval required' }
  if (job.status !== 'awaiting_approval' && job.status !== 'preview') {
    return { error: `Cannot execute from status ${job.status}` }
  }
  if (usedKeys.has(job.idempotencyKey) && job.status === 'completed') {
    return { error: 'Duplicate execution blocked', existing: job } as { error: string }
  }

  usedKeys.add(job.idempotencyKey)
  const running: BulkJob = {
    ...job,
    status: 'running',
    dryRun: false,
    updatedAt: new Date().toISOString(),
    summary: 'Executing authorised changes…',
  }
  jobs.set(jobId, running)

  const records: BulkJobRecord[] = job.records.map((r, i) => {
    // Deterministic demo: last record fails to show partial outcomes
    if (i === job.records.length - 1 && job.records.length > 1) {
      return {
        ...r,
        status: 'failed',
        message: 'Demo failure — insurer endpoint unavailable for this item',
      }
    }
    return {
      ...r,
      status: 'succeeded',
      message: 'Draft endorsement prepared (demo — no live write)',
    }
  })

  const completed: BulkJob = {
    ...running,
    status: 'completed',
    updatedAt: new Date().toISOString(),
    records,
    summary: `${records.filter((r) => r.status === 'succeeded').length} succeeded, ${
      records.filter((r) => r.status === 'failed').length
    } failed. Demo mode — production data untouched.`,
  }
  jobs.set(jobId, completed)
  return completed
}

export function cancelBulkJob(jobId: string): BulkJob | { error: string } {
  const job = jobs.get(jobId)
  if (!job) return { error: 'Bulk job not found' }
  if (job.status === 'completed' || job.status === 'running') {
    return { error: 'Cannot cancel a completed or in-flight job in this demo slice' }
  }
  const next: BulkJob = {
    ...job,
    status: 'cancelled',
    updatedAt: new Date().toISOString(),
    summary: 'Cancelled before execution',
  }
  jobs.set(jobId, next)
  return next
}

export function getBulkJob(jobId: string): BulkJob | undefined {
  return jobs.get(jobId)
}

export function listBulkJobs(): BulkJob[] {
  return [...jobs.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** Test helper */
export function __resetBulkJobsForTests() {
  jobs.clear()
  usedKeys.clear()
}
