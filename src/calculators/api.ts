import { supabase } from '@/lib/supabase/client'
import type { CalculationMode } from './engine/types'

function db() {
  if (!supabase) throw new Error('This build has no Supabase connection.')
  return supabase
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export interface SavedCalculation {
  id: string
  calculator_id: string
  name: string
  description: string | null
  inputs: Record<string, number | null>
  outputs: Record<string, number | null>
  assumptions: Record<string, unknown>
  field_mappings: Record<string, string>
  calculation_mode: CalculationMode
  status: 'draft' | 'saved' | 'archived'
  is_favourite: boolean
  is_pinned: boolean
  person_id: string | null
  updated_at: string
}

export interface CalculationLink {
  id: string
  entity_type: string
  entity_id: string
  relationship_type: string
  field_mappings: Record<string, string>
}

export interface CalculationShare {
  id: string
  calculation_id: string
  shared_by: string
  shared_with: string | null
  permission: 'view' | 'comment' | 'scenario'
  status: 'active' | 'revoked'
}

export interface CalculationGet {
  calculation: SavedCalculation
  links: CalculationLink[]
  scenarios: Array<{ id: string; name: string; inputs: Record<string, number | null>; outputs: Record<string, number | null> }>
  shares: CalculationShare[]
}

export const calculatorApi = {
  list: (category?: 'sample' | 'live') => rpc<SavedCalculation[]>('calculator_list', { p_category: category ?? null }),
  get: (id: string) => rpc<CalculationGet>('calculator_get', { p_id: id }),
  save: (args: {
    id?: string | null
    calculatorId: string
    name: string
    inputs: Record<string, number | null>
    outputs: Record<string, number | null>
    assumptions?: Record<string, unknown>
    fieldMappings?: Record<string, string>
    mode?: CalculationMode
    status?: 'draft' | 'saved' | 'archived'
    links?: Array<{ entity_type: string; entity_id: string; relationship_type?: string; field_mappings?: Record<string, string> }>
    category?: 'sample' | 'live'
  }) =>
    rpc<SavedCalculation>('calculator_save', {
      p_id: args.id ?? null,
      p_calculator_id: args.calculatorId,
      p_name: args.name,
      p_inputs: args.inputs,
      p_outputs: args.outputs,
      p_assumptions: args.assumptions ?? {},
      p_field_mappings: args.fieldMappings ?? {},
      p_mode: args.mode ?? 'snapshot',
      p_status: args.status ?? 'saved',
      p_links: args.links ?? [],
      p_category: args.category ?? null,
    }),
  setStatus: (id: string, status: string | null, favourite?: boolean, pinned?: boolean) =>
    rpc<SavedCalculation>('calculator_set_status', {
      p_id: id,
      p_status: status,
      p_favourite: favourite ?? null,
      p_pinned: pinned ?? null,
    }),
  saveScenario: (calculationId: string, name: string, inputs: Record<string, number | null>, outputs: Record<string, number | null>) =>
    rpc('calculator_save_scenario', {
      p_calculation_id: calculationId,
      p_name: name,
      p_inputs: inputs,
      p_outputs: outputs,
    }),
  share: (calculationId: string, permission: 'view' | 'comment' | 'scenario' = 'view', sharedWith?: string | null) =>
    rpc<CalculationShare>('calculator_share', {
      p_calculation_id: calculationId,
      p_permission: permission,
      p_shared_with: sharedWith ?? null,
    }),
  revokeShare: (shareId: string) => rpc<CalculationShare>('calculator_revoke_share', { p_share_id: shareId }),
  listShared: (personId: string, category?: 'sample' | 'live') =>
    rpc<SavedCalculation[]>('calculator_list_shared', { p_person_id: personId, p_category: category ?? null }),
  toggleFavourite: (calculatorId: string, category?: 'sample' | 'live') =>
    rpc<{ favourite: boolean }>('calculator_toggle_favourite', { p_calculator_id: calculatorId, p_category: category ?? null }),
}
