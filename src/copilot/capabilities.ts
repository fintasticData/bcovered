/**
 * Fintastic Connections — browser access to the capability / intention registry.
 * Edge gate lives in supabase/functions/copilot-agent/capabilityRegistry.ts.
 */
export {
  CAPABILITY_SEED,
  INTENTION_SEED,
  STRICT_APPROVAL_HANDLERS,
  authorizeCapabilityLocal,
  capabilityForHandler,
  matchIntention,
  type AuthorizeResult,
  type CapabilityDef,
  type IntentionDef,
} from '../../supabase/functions/copilot-agent/capabilityRegistry'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDataCategory, type DataCategory } from '@/lib/supabase/category'
import { supabase, useSupabaseAuth } from '@/lib/supabase/client'
import { CAPABILITY_SEED, type CapabilityDef } from '../../supabase/functions/copilot-agent/capabilityRegistry'
import { CopilotError } from './api'

export type RegisteredCapability = CapabilityDef & {
  description?: string
  testing_status?: string
  version?: string
}

async function rpcJson<T>(fn: string, args: Record<string, unknown>, category: DataCategory): Promise<T> {
  if (!supabase) throw new CopilotError(503, 'Supabase is not configured for this build.')
  const { data, error } = await supabase.rpc(fn, args).setHeader('x-data-category', category)
  if (error) throw new CopilotError(error.message === 'not_found' ? 404 : error.message === 'forbidden' ? 403 : 400, error.details || error.message)
  return data as T
}

/** List capabilities from DB; fall back to the bundled seed if the RPC is unavailable. */
export async function listCapabilities(category: DataCategory): Promise<RegisteredCapability[]> {
  try {
    const rows = await rpcJson<RegisteredCapability[]>('fc_list_capabilities', { p_category: category }, category)
    if (Array.isArray(rows) && rows.length) return rows
  } catch {
    /* fall through to seed */
  }
  return CAPABILITY_SEED
}

export async function setCapabilityEnabled(capabilityKey: string, enabled: boolean, category: DataCategory) {
  return rpcJson<{ capability_key: string; enabled: boolean }>('fc_set_capability_enabled', { p_capability_key: capabilityKey, p_enabled: enabled }, category)
}

export function useRegisteredCapabilities() {
  const auth = useSupabaseAuth()
  const category = useDataCategory()
  return useQuery({
    queryKey: ['supabase', auth.userId, category, 'fc_capabilities'],
    queryFn: () => listCapabilities(category),
    enabled: auth.status === 'signed_in',
    staleTime: 60_000,
    retry: false,
  })
}

export function useSetCapabilityEnabled() {
  const category = useDataCategory()
  const qc = useQueryClient()
  const auth = useSupabaseAuth()
  return useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) => setCapabilityEnabled(key, enabled, category),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['supabase', auth.userId, category, 'fc_capabilities'] })
    },
  })
}
