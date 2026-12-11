import { CopilotError } from '@/copilot/api'
import type { DataCategory } from '@/lib/supabase/category'
import { supabase } from '@/lib/supabase/client'
import type { JobView } from '../components/JobMonitor'

function requireClient() {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  return supabase
}

export async function listRecentJobs(category: DataCategory, limit = 20): Promise<JobView[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('automation_jobs')
    .select('id, job_type, status, progress, inputs, outputs, collection_id, created_at, updated_at')
    .eq('data_category', category)
    .order('created_at', { ascending: false })
    .limit(limit)
    .setHeader('x-data-category', category)
  if (error) throw new CopilotError(400, error.message)
  return (data ?? []).map((row) => mapJob(row as Record<string, unknown>))
}

export async function getJob(category: DataCategory, jobId: string): Promise<JobView | null> {
  const client = requireClient()
  const { data, error } = await client
    .from('automation_jobs')
    .select('id, job_type, status, progress, inputs, outputs, collection_id, created_at, updated_at')
    .eq('id', jobId)
    .eq('data_category', category)
    .maybeSingle()
    .setHeader('x-data-category', category)
  if (error) throw new CopilotError(400, error.message)
  if (!data) return null
  return mapJob(data as Record<string, unknown>)
}

export async function requestCancelJob(category: DataCategory, jobId: string) {
  const client = requireClient()
  const { error } = await client
    .from('automation_jobs')
    .update({ cancel_requested: true, updated_at: new Date().toISOString() })
    .eq('id', jobId)
    .eq('data_category', category)
    .setHeader('x-data-category', category)
  if (error) throw new CopilotError(400, error.message)
}

function mapJob(row: Record<string, unknown>): JobView {
  const progress = (row.progress ?? {}) as Record<string, unknown>
  const complete = Number(progress.complete ?? progress.done ?? 0)
  const total = Number(progress.total ?? progress.target ?? 0) || Math.max(complete, 1)
  const stepsRaw = Array.isArray(progress.steps) ? progress.steps : []
  const steps =
    stepsRaw.length > 0
      ? stepsRaw.map((s, i) => {
          const step = s as Record<string, unknown>
          return {
            key: String(step.key ?? i),
            name: String(step.name ?? step.key ?? `Step ${i + 1}`),
            status: String(step.status ?? 'pending'),
            done: step.done != null ? Number(step.done) : undefined,
            total: step.total != null ? Number(step.total) : undefined,
          }
        })
      : [
          {
            key: 'run',
            name: String(row.job_type ?? 'Job'),
            status: String(row.status ?? 'queued'),
            done: complete,
            total,
          },
        ]

  return {
    id: String(row.id),
    title: String((row.inputs as Record<string, unknown> | undefined)?.title ?? row.job_type ?? 'Process'),
    jobType: String(row.job_type ?? ''),
    status: String(row.status ?? 'queued'),
    complete,
    total,
    review: Number(progress.review ?? 0),
    running: Number(progress.running ?? (String(row.status) === 'running' ? 1 : 0)),
    queued: Number(progress.queued ?? (String(row.status) === 'queued' ? 1 : 0)),
    steps,
  }
}
