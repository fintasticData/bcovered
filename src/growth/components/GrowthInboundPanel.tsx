import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useDataCategory } from '@/lib/supabase/category'
import { LoadingState, ErrorState } from '@/broker/PageHeader'
import { growthListInbound } from '../api'

/** Lead Hunter inbound channel — Growth microsite / landing / tool enquiries. */
export function GrowthInboundPanel() {
  const category = useDataCategory()
  const cat = category === 'live' ? 'live' : 'sample'
  const q = useQuery({
    queryKey: ['growth-inbound-leads', cat],
    queryFn: () => growthListInbound(cat, 80),
  })

  return (
    <section className="panel mb-4 space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Growth Radar · inbound</p>
          <h2 className="text-base font-semibold text-navy-900">Digital enquiries from public Growth pages</h2>
          <p className="text-sm text-navy-700">
            Source, campaign, broker and page attribution are stored on each enquiry. Outbound Russ searches stay under
            other Lead Hunter views.
          </p>
        </div>
        <Link to="/broker/growth-radar" className="text-sm font-semibold text-brand-800 underline-offset-2 hover:underline">
          Open Growth Radar
        </Link>
      </div>
      {q.isLoading ? <LoadingState label="Loading inbound enquiries…" /> : null}
      {q.error ? (
        <ErrorState message={q.error instanceof Error ? q.error.message : 'Could not load inbound enquiries'} />
      ) : null}
      <div className="overflow-x-auto rounded-xl border border-navy-100">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-navy-50 text-xs uppercase text-navy-600">
            <tr>
              <th className="px-3 py-2">Reference</th>
              <th className="px-3 py-2">Person</th>
              <th className="px-3 py-2">Source</th>
              <th className="px-3 py-2">Attribution</th>
              <th className="px-3 py-2">Interest</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {(q.data ?? []).map((e) => {
              const utm = (e.utm ?? {}) as Record<string, string>
              return (
                <tr key={String(e.id)} className="border-t border-navy-50">
                  <td className="px-3 py-2 font-mono text-xs">{String(e.reference)}</td>
                  <td className="px-3 py-2">
                    {String(e.first_names)} {String(e.surname)}
                    <div className="text-xs text-navy-500">{String(e.email || e.phone || '')}</div>
                  </td>
                  <td className="px-3 py-2 text-xs">{String(e.growth_source ?? e.source)}</td>
                  <td className="px-3 py-2 text-xs">
                    <div>{String(e.growth_page_path ?? e.growth_tool_slug ?? '—')}</div>
                    {utm.utm_campaign ? <div>Campaign: {utm.utm_campaign}</div> : null}
                    {e.growth_keyword ? <div>Keyword: {String(e.growth_keyword)}</div> : null}
                  </td>
                  <td className="px-3 py-2">{String(e.interest ?? '—')}</td>
                  <td className="px-3 py-2 text-right">
                    {e.open_path ? (
                      <Link to={String(e.open_path)} className="text-brand-800 underline-offset-2 hover:underline">
                        Customer Area
                      </Link>
                    ) : null}
                  </td>
                </tr>
              )
            })}
            {!q.isLoading && !(q.data ?? []).length ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-navy-500">
                  No Growth enquiries yet.{' '}
                  <Link to="/growth/b/naledi" className="text-brand-800 underline-offset-2 hover:underline" target="_blank">
                    Open Naledi microsite
                  </Link>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  )
}
