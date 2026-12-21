import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'

export type Category = 'sample' | 'live'
export type Copilot = 'ar' | 'ava' | 'russ'
export type Owner = 'shared' | 'ava' | 'russ'

export interface Job {
  name: string
  title: string
  owner: Owner
  write: boolean
  lines: string[]
  description: string
  input: z.ZodObject<z.ZodRawShape>
  run: (db: SupabaseClient, category: Category, args: Record<string, unknown>) => Promise<unknown>
}

export const uuid = z.string().uuid()
export const key = z.string().min(8).max(200).describe('Idempotency key: the same key returns the original receipt instead of writing twice')
export const copilot = z.enum(['ar', 'ava', 'russ']).default('ar').describe('Copilot performing the action')
export const ALL_LINES = ['short_term_personal', 'short_term_commercial', 'individual_life', 'group_risk']
export const PEOPLE = ['short_term_personal', 'individual_life']
export const BUSINESS = ['short_term_commercial', 'group_risk']

export class JobError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export async function call(db: SupabaseClient, fn: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(fn, args)
  if (error) {
    const known = ['forbidden', 'not_found', 'needs_input', 'category_mismatch', 'not_linked', 'validation']
    if (known.includes(error.message)) throw new JobError(error.message, error.details ?? error.message)
    if (error.code === '23503' && /_cat_fk|category/.test(`${error.message} ${error.details ?? ''}`)) {
      throw new JobError('category_mismatch', 'A linked record belongs to the other category. Sample and Live records cannot be linked.')
    }
    if (error.code === '23503') throw new JobError('not_found', 'A linked record does not exist in this category.')
    if (error.code === '42501') throw new JobError('forbidden', 'You are not permitted to do that.')
    throw new JobError('failed', error.message)
  }
  return data
}
