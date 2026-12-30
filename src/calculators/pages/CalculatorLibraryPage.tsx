import { useSearchParams } from 'react-router-dom'
import { useHasBusinessPage } from '@/api/businessPage'
import { useMe } from '@/api/hooks'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { CalculatorWorkspace } from '../components/CalculatorWorkspace'
import type { CalculatorRole } from '../engine/types'
import '../calculators.css'

function libraryRole(signedIn: boolean, role: string | undefined, hasBusiness: boolean): CalculatorRole {
  if (!signedIn) return 'guest'
  if (role === 'admin' || role === 'manager' || role === 'platform_admin' || role === 'broker') return role === 'broker' ? 'broker' : 'staff'
  if (hasBusiness) return 'business'
  return 'customer'
}

export default function CalculatorLibraryPage() {
  const auth = useSupabaseAuth()
  const { data: me } = useMe()
  const hasBusiness = useHasBusinessPage()
  const [params] = useSearchParams()
  const signedIn = auth.status === 'signed_in'
  return (
    <div className="bc-calc bc-calc-page">
      <header className="bc-calc-hero">
        <h1>Calculators</h1>
        <p>Work through insurance and money questions with sliders. Guests can calculate. Save needs a sign-in and restores your inputs.</p>
      </header>
      <CalculatorWorkspace
        role={libraryRole(signedIn, me?.role, hasBusiness.data === true)}
        signedIn={signedIn}
        category="live"
        initialCalculatorId={params.get('c') ?? undefined}
      />
    </div>
  )
}
