import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader, LoadingState, ErrorState } from '@/broker/PageHeader'
import { useDataCategory } from '@/lib/supabase/category'
import { growthListOauth } from '../api'

const PROVIDER_HELP: Record<string, string> = {
  gsc: 'Search impressions and queries',
  ga4: 'Website visitors and conversions',
  google_ads: 'Paid campaigns and acquisition cost',
  keyword_planner: 'Keyword volumes where licensed',
  gbp: 'Google Business Profile — subject to API eligibility',
}

export default function GrowthConnectionsPage() {
  const category = useDataCategory()
  const cat = category === 'live' ? 'live' : 'sample'
  const q = useQuery({
    queryKey: ['growth-oauth', cat],
    queryFn: () => growthListOauth(cat),
  })

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        title="Growth Google connections"
        description="Authorised OAuth for Search Console, Analytics, Ads, Keyword Planner and Business Profile. Tokens stay in Edge secrets."
      />
      <p className="text-sm text-navy-600">
        Sample mode shows connection placeholders. Live connections require Google Cloud OAuth client credentials on the
        Edge Function. <Link to="/broker/growth-radar" className="text-brand-800 underline-offset-2 hover:underline">Back to Radar</Link>
      </p>
      {q.isLoading ? <LoadingState label="Loading connections…" /> : null}
      {q.error ? <ErrorState message={q.error instanceof Error ? q.error.message : 'Failed to load connections'} /> : null}
      <ul className="grid gap-3 sm:grid-cols-2">
        {(q.data ?? []).map((c) => (
          <li key={String(c.id)} className="rounded-xl border border-navy-100 bg-white p-4">
            <p className="font-semibold text-navy-900">{String(c.account_label ?? c.provider)}</p>
            <p className="mt-1 text-xs uppercase tracking-wide text-navy-500">{String(c.provider)}</p>
            <p className="mt-2 text-sm text-navy-700">{PROVIDER_HELP[String(c.provider)] ?? ''}</p>
            <p className="mt-3 inline-flex rounded-full bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy-800">
              Status: {String(c.status)}
            </p>
            {c.last_error ? <p className="mt-2 text-xs text-rose-700">{String(c.last_error)}</p> : null}
            <button type="button" className="btn-dark mt-4 text-xs" disabled>
              Connect (Phase C Edge OAuth)
            </button>
          </li>
        ))}
      </ul>
      <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-950">
        Permission management: only staff can view connections. Revoke removes the secret_ref and sets status to revoked.
        GBP remains unavailable until Google grants API access for the brokerage.
      </div>
    </div>
  )
}
