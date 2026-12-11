import { CopilotError } from '@/copilot/api'
import { useDataCategory, type DataCategory } from '@/lib/supabase/category'
import { supabase, useSupabaseAuth } from '@/lib/supabase/client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export type CollectionKind = 'saved' | 'live' | 'generated' | 'imported'
export type MembershipMode = 'snapshot' | 'live'

export type WorkCollectionRecordRef = {
  id: string
  label?: string
  entity_type?: string
  meta?: Record<string, unknown>
}

export type WorkCollection = {
  id: string
  tenant_id: string
  owner_id: string
  name: string
  collection_kind: CollectionKind
  entity_type: string
  source: Record<string, unknown>
  filters: Record<string, unknown>
  record_refs: WorkCollectionRecordRef[]
  membership_mode: MembershipMode
  data_category: DataCategory
  execution_history: unknown[]
  metrics: Record<string, unknown>
  created_at: string
  updated_at: string
  record_count?: number
}

function requireClient() {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown>, category: DataCategory): Promise<T> {
  const client = requireClient()
  const { data, error } = await client.rpc(fn, { ...args, p_category: category }).setHeader('x-data-category', category)
  if (error) {
    const code = error.message === 'not_found' ? 404 : error.message === 'forbidden' ? 403 : 400
    throw new CopilotError(code, error.details || error.message)
  }
  return data as T
}

export const collectionsApi = {
  list: (category: DataCategory, entityType?: string | null, limit = 50) =>
    rpc<WorkCollection[]>('work_collection_list', { p_entity_type: entityType ?? null, p_limit: limit }, category),

  get: (category: DataCategory, id: string) => rpc<WorkCollection>('work_collection_get', { p_id: id }, category),

  create: (
    category: DataCategory,
    input: {
      name: string
      collection_kind: CollectionKind
      entity_type: string
      membership_mode?: MembershipMode
      source?: Record<string, unknown>
      filters?: Record<string, unknown>
      record_refs?: WorkCollectionRecordRef[]
      metrics?: Record<string, unknown>
    },
  ) =>
    rpc<WorkCollection>(
      'work_collection_create',
      {
        p_name: input.name,
        p_collection_kind: input.collection_kind,
        p_entity_type: input.entity_type,
        p_membership_mode: input.membership_mode ?? 'snapshot',
        p_source: input.source ?? {},
        p_filters: input.filters ?? {},
        p_record_refs: input.record_refs ?? [],
        p_metrics: input.metrics ?? {},
      },
      category,
    ),

  updateMembers: (
    category: DataCategory,
    id: string,
    mode: 'append' | 'replace' | 'remove',
    recordRefs: WorkCollectionRecordRef[],
  ) =>
    rpc<WorkCollection>(
      'work_collection_update_members',
      { p_id: id, p_mode: mode, p_record_refs: recordRefs },
      category,
    ),

  attachJob: (category: DataCategory, collectionId: string, jobId: string) =>
    rpc<{ collection_id: string; job_id: string; ok: boolean }>(
      'work_collection_attach_job',
      { p_collection_id: collectionId, p_job_id: jobId },
      category,
    ),
}

export function useWorkCollections(entityType?: string | null) {
  const auth = useSupabaseAuth()
  const category = useDataCategory()
  return useQuery({
    queryKey: ['migration-app', 'collections', auth.userId, category, entityType ?? 'all'],
    queryFn: () => collectionsApi.list(category, entityType),
    enabled: auth.status === 'signed_in',
    staleTime: 15_000,
  })
}

export function useWorkCollection(id: string | undefined) {
  const auth = useSupabaseAuth()
  const category = useDataCategory()
  return useQuery({
    queryKey: ['migration-app', 'collection', auth.userId, category, id],
    queryFn: () => collectionsApi.get(category, id!),
    enabled: auth.status === 'signed_in' && Boolean(id),
  })
}

export function useCreateWorkCollection() {
  const category = useDataCategory()
  const qc = useQueryClient()
  const auth = useSupabaseAuth()
  return useMutation({
    mutationFn: (input: Parameters<typeof collectionsApi.create>[1]) => collectionsApi.create(category, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['migration-app', 'collections', auth.userId, category] })
    },
  })
}
