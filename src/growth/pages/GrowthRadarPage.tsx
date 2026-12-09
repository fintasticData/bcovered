import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader, LoadingState, ErrorState } from '@/broker/PageHeader'
import { useDataCategory } from '@/lib/supabase/category'
import {
  growthListInbound,
  growthListRecommendations,
  growthRadarMetrics,
  growthSetRecommendationStatus,
} from '../api'
import { GrowthRadarWidget } from '../components/GrowthRadarWidget'
import { GrowthRecommendationsPanel } from '../components/GrowthRecommendationsPanel'

export default function GrowthRadarPage() {
  const category = useDataCategory()
  const cat = category === 'live' ? 'live' : 'sample'
  const qc = useQueryClient()
  const [geo, setGeo] = useState('')
  const [product, setProduct] = useState('')
  const [campaign, setCampaign] = useState('')

  const metrics = useQuery({
    queryKey: ['growth-radar', cat, geo, product, campaign],
    queryFn: () =>
      growthRadarMetrics({
        category: cat,
        geo: geo || null,
        product: product || null,
        campaign: campaign || null,
      }),
  })
  const inbound = useQuery({
    queryKey: ['growth-inbound', cat],
    queryFn: () => growthListInbound(cat, 40),
  })
  const recs = useQuery({
    queryKey: ['growth-recs', cat],
    queryFn: () => growthListRecommendations(cat),
  })
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => growthSetRecommendationStatus(id, status, cat),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['growth-recs', cat] })
    },
  })

  const filterOptions = useMemo(() => {
    const rows = metrics.data?.rows ?? []
    return {
      geos: [...new Set(rows.map((r) => String(r.dim_geo ?? '')).filter(Boolean))],
      products: [...new Set(rows.map((r) => String(r.dim_product ?? '')).filter(Boolean))],
      campaigns: [...new Set(rows.map((r) => String(r.dim_campaign ?? '')).filter(Boolean))],
    }
  }, [metrics.data])

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        title="Ava Growth Radar"
        description="Inbound search and website performance, Growth enquiries, and approval-gated recommendations."
      />
      <div className="flex flex-wrap gap-3 text-sm">
        <Link to="/growth/b/naledi" className="text-brand-800 underline-offset-2 hover:underline" target="_blank">
          Public microsite
        </Link>
        <Link to="/broker/growth-connections" className="text-brand-800 underline-offset-2 hover:underline">
          Google connections
        </Link>
        <Link to="/broker/leads?view=inbound" className="text-brand-800 underline-offset-2 hover:underline">
          Lead Hunter inbound
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <select className="field max-w-[10rem] py-1.5 text-xs" value={geo} onChange={(e) => setGeo(e.target.value)} aria-label="Geography">
          <option value="">Geo: all</option>
          {filterOptions.geos.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <select className="field max-w-[12rem] py-1.5 text-xs" value={product} onChange={(e) => setProduct(e.target.value)} aria-label="Product">
          <option value="">Product: all</option>
          {filterOptions.products.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select className="field max-w-[10rem] py-1.5 text-xs" value={campaign} onChange={(e) => setCampaign(e.target.value)} aria-label="Campaign">
          <option value="">Campaign: all</option>
          {filterOptions.campaigns.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {metrics.isLoading ? <LoadingState label="Loading Growth metrics…" /> : null}
      {metrics.error ? <ErrorState message={metrics.error instanceof Error ? metrics.error.message : 'Failed to load metrics'} /> : null}
      {metrics.data ? <GrowthRadarWidget totals={metrics.data.totals} rows={metrics.data.rows} /> : null}

      <section>
        <h2 className="text-lg font-semibold text-navy-900">Inbound Growth enquiries</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-navy-100 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-navy-50 text-xs uppercase text-navy-600">
              <tr>
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2">Person</th>
                <th className="px-3 py-2">Source</th>
                <th className="px-3 py-2">Page / tool</th>
                <th className="px-3 py-2">Interest</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {(inbound.data ?? []).map((e) => (
                <tr key={String(e.id)} className="border-t border-navy-50">
                  <td className="px-3 py-2 whitespace-nowrap text-xs text-navy-600">
                    {e.created_at ? new Date(String(e.created_at)).toLocaleString() : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {String(e.first_names)} {String(e.surname)}
                  </td>
                  <td className="px-3 py-2 text-xs">{String(e.growth_source ?? e.source)}</td>
                  <td className="px-3 py-2 text-xs">
                    {String(e.growth_page_path ?? e.growth_tool_slug ?? '—')}
                  </td>
                  <td className="px-3 py-2">{String(e.interest ?? '—')}</td>
                  <td className="px-3 py-2 text-right">
                    {e.open_path ? (
                      <Link to={String(e.open_path)} className="text-brand-800 underline-offset-2 hover:underline">
                        Open
                      </Link>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!inbound.isLoading && !(inbound.data ?? []).length ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-navy-500">
                    No Growth enquiries yet. Submit one from the public microsite.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <GrowthRecommendationsPanel
        recommendations={recs.data ?? []}
        busy={setStatus.isPending}
        onStatus={(id, status) => setStatus.mutate({ id, status })}
      />
    </div>
  )
}
