import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, useAuthRestored, useSupabaseAuth } from '@/lib/supabase/client'
import { errorText, fetchBreeds, fetchCatalogue, fetchMyHousehold, petsApi, type PetsApi } from './api'
import type { Breed, Household, PetProduct } from './types'

type PetsSession = {
  mode: 'loading' | 'none' | 'own' | 'error'
  api: PetsApi | null
  household: Household | null
  error: string | null
  refresh: () => Promise<Household | null>
  products: PetProduct[]
  productsLoading: boolean
  productsError: string | null
  breeds: Breed[]
}

// Vite can serve two copies of this module after HMR (different `?t=` stamps). Pin the
// context on the page so the provider and consumers still share one session.
const petsGlobal = globalThis as typeof globalThis & {
  __bcoveredPetsSessionCtx?: ReturnType<typeof createContext<PetsSession | null>>
}
const Ctx = petsGlobal.__bcoveredPetsSessionCtx ?? createContext<PetsSession | null>(null)
petsGlobal.__bcoveredPetsSessionCtx = Ctx

export function PetsSessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const auth = useSupabaseAuth()
  const restored = useAuthRestored()

  const ownId = auth.status === 'signed_in' && !/\.demo$/i.test(auth.email ?? '') ? auth.userId : null
  const enabled = Boolean(ownId && supabase)

  const householdQ = useQuery({
    queryKey: ['pets', 'household', ownId],
    enabled,
    retry: false,
    staleTime: 30_000,
    queryFn: () => fetchMyHousehold(supabase!),
  })

  const household = enabled ? (householdQ.data ?? null) : null
  const api = useMemo(() => (enabled ? petsApi(supabase!) : null), [enabled])

  const catalogueQ = useQuery({ queryKey: ['pets', 'catalogue'], staleTime: 5 * 60_000, queryFn: fetchCatalogue })
  const breedsQ = useQuery({ queryKey: ['pets', 'breeds'], staleTime: Infinity, queryFn: fetchBreeds })

  const refresh = useCallback(async () => {
    if (!ownId || !supabase) return null
    const h = await fetchMyHousehold(supabase)
    qc.setQueryData(['pets', 'household', ownId], h)
    return h
  }, [qc, ownId])

  const err = enabled ? householdQ.error : null
  let mode: PetsSession['mode']
  if (!restored) mode = 'loading'
  else if (!enabled) mode = 'none'
  else if (household) mode = 'own'
  else if (err || householdQ.data === null) mode = 'error'
  else mode = 'loading'

  const value: PetsSession = {
    mode,
    api: household ? api : null,
    household,
    error: err ? errorText(err) : null,
    refresh,
    products: catalogueQ.data ?? [],
    productsLoading: catalogueQ.isLoading,
    productsError: catalogueQ.error ? errorText(catalogueQ.error) : null,
    breeds: breedsQ.data ?? [],
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePets() {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePets must be used inside PetsSessionProvider')
  return v
}
