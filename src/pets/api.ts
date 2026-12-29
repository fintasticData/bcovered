import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'
import type { Breed, Comparison, Household, Pet, PetInput, PetProduct, ServiceProvider } from './types'

export type Category = 'sample' | 'live'

export class PetError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

async function rpc<T>(client: SupabaseClient, fn: string, args: Record<string, unknown>, category: Category): Promise<T> {
  const { data, error } = await client.rpc(fn, { p_category: category, ...args }).setHeader('x-data-category', category)
  if (error) throw new PetError(error.message, error.details || 'Something went wrong. Please try again.')
  return data as T
}

export async function fetchCatalogue(): Promise<PetProduct[]> {
  if (!supabase) return []
  return rpc<PetProduct[]>(supabase, 'pet_catalogue', {}, 'live')
}

/** The signed-in user's own household. */
export async function fetchMyHousehold(client: SupabaseClient): Promise<Household | null> {
  const { data, error } = await client.rpc('pet_my_household')
  if (error) throw new PetError(error.message, error.details || 'Your pets could not be loaded. Please try again.')
  return (data as Household | null) ?? null
}

export async function fetchBreeds(): Promise<Breed[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('pet_breeds').select('species,name,size_class').eq('active', true).order('name')
  if (error) throw new PetError(error.code, 'Breeds could not be loaded.')
  return (data ?? []) as Breed[]
}

export const PET_BUCKET = 'media-docs'
export const PHOTO_TYPES = ['image/jpeg', 'image/png']
export const DOC_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/csv',
]
const MAX_FILE = 25 * 1024 * 1024

export function validateFile(file: File, purpose: 'photo' | 'document'): string | null {
  const allowed = purpose === 'photo' ? PHOTO_TYPES : DOC_TYPES
  if (!allowed.includes(file.type)) return purpose === 'photo' ? 'Use a JPG or PNG photo.' : 'Upload a PDF, Word, text, JPG or PNG file.'
  if (file.size > MAX_FILE) return 'Files must be smaller than 25 MB.'
  return null
}

export function newKey() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export type QuoteRequest = { id: string; reference: string; comparison: Comparison }

export type RecordKind = 'medical' | 'vaccination' | 'reminder' | 'reminder_done' | 'vet' | 'document' | 'cover' | 'service'
export type RemoveKind = 'medical' | 'vaccination' | 'reminder' | 'vet' | 'document' | 'photo' | 'cover' | 'quote' | 'service' | 'claim'

export function petsApi(client: SupabaseClient) {
  const call = <T>(fn: string, args: Record<string, unknown> = {}) => rpc<T>(client, fn, args, 'live')
  return {
    save: (pet: PetInput) => call<Pet>('pet_save', { p_pet: pet }),
    remove: (petId: string) => call<{ id: string; removed: boolean }>('pet_remove', { p_pet_id: petId }),
    /** Adds a record, or updates it when `record.id` is set. */
    saveRecord: (petId: string, kind: RecordKind, record: Record<string, unknown>) =>
      call<Pet>('pet_add_record', { p_pet_id: petId, p_kind: kind, p_record: record }),
    removeRecord: (petId: string, kind: RemoveKind, id: string | null = null) =>
      call<Pet>('pet_remove_record', { p_pet_id: petId, p_kind: kind, p_id: id }),
    requestQuotes: (petIds: string[], tier: string | null, addons: string[], key: string) =>
      call<QuoteRequest>('pet_request_quotes', { p_pet_ids: petIds, p_key: key, p_tier: tier, p_addons: addons }),
    assist: (petId: string, topic: string, message: string) =>
      call<{ reference: string; replayed: boolean }>('pet_broker_assist', { p_pet_id: petId, p_topic: topic, p_message: message }),
    reportClaim: (petId: string, claim: Record<string, string>, key: string) =>
      call<{ id: string; reference: string }>('pet_report_claim', { p_pet_id: petId, p_claim: claim, p_key: key }),
    providers: (trade: string | null, area: string | null) =>
      call<ServiceProvider[]>('pet_service_providers', { p_trade: trade, p_area: area }),
    requestService: (petId: string, service: Record<string, string | null>) =>
      call<{ id: string; reference: string }>('pet_request_service', { p_pet_id: petId, p_service: service }),
    async upload(tenantId: string, petId: string, file: File, purpose: 'photo' | 'document', meta: { title?: string; category?: string } = {}) {
      const invalid = validateFile(file, purpose)
      if (invalid) throw new PetError('validation', invalid)
      const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(-80) || 'file'
      const path = `${tenantId}/pets/${petId}/${newKey()}-${safe}`
      const { error } = await client.storage.from(PET_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
      if (error) throw new PetError('upload', 'The upload failed. Please try again.')
      return call<Pet>('pet_register_file', {
        p_pet_id: petId,
        p_file: { storage_path: path, purpose, file_name: file.name, ...meta },
      })
    },
    async signedUrl(path: string, bucket = PET_BUCKET) {
      const { data, error } = await client.storage.from(bucket).createSignedUrl(path, 600)
      if (error || !data) throw new PetError('storage', 'This file could not be opened.')
      return data.signedUrl
    },
  }
}

export type PetsApi = ReturnType<typeof petsApi>

export function errorText(e: unknown) {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.'
}
