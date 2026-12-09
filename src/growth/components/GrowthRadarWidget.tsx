type Props = {
  totals: Record<string, number>
  rows: Array<Record<string, unknown>>
}

const METRICS: Array<{ key: string; label: string }> = [
  { key: 'impressions', label: 'Impressions' },
  { key: 'clicks', label: 'Clicks' },
  { key: 'visitors', label: 'Visitors' },
  { key: 'enquiries', label: 'Enquiries' },
  { key: 'qualified_leads', label: 'Qualified' },
  { key: 'quotations', label: 'Quotations' },
  { key: 'conversions', label: 'Conversions' },
  { key: 'acquisition_cost', label: 'Acq. cost' },
  { key: 'attributable_commission', label: 'Commission' },
]

function fmt(key: string, n: number) {
  if (key.includes('cost') || key.includes('commission')) {
    return `R${Number(n || 0).toLocaleString('en-ZA', { maximumFractionDigits: 0 })}`
  }
  return Number(n || 0).toLocaleString('en-ZA')
}

/** Compact Growth Radar KPI strip for My Day / Bloom / Radar page. */
export function GrowthRadarWidget({ totals, rows }: Props) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {METRICS.map((m) => (
          <div key={m.key} className="rounded-xl border border-navy-100 bg-white px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">{m.label}</p>
            <p className="mt-1 text-xl font-semibold text-navy-950">{fmt(m.key, Number(totals[m.key] ?? 0))}</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-navy-100 bg-white">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-navy-50 text-navy-600">
            <tr>
              <th className="px-3 py-2">Geo</th>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Campaign</th>
              <th className="px-3 py-2">Keyword</th>
              <th className="px-3 py-2 text-right">Imp</th>
              <th className="px-3 py-2 text-right">Clicks</th>
              <th className="px-3 py-2 text-right">Enq</th>
              <th className="px-3 py-2 text-right">Conv</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} className="border-t border-navy-50">
                <td className="px-3 py-2">{String(r.dim_geo ?? '—')}</td>
                <td className="px-3 py-2">{String(r.dim_product ?? '—')}</td>
                <td className="px-3 py-2">{String(r.dim_campaign ?? '—')}</td>
                <td className="px-3 py-2">{String(r.dim_keyword ?? '—')}</td>
                <td className="px-3 py-2 text-right">{Number(r.impressions ?? 0).toLocaleString('en-ZA')}</td>
                <td className="px-3 py-2 text-right">{Number(r.clicks ?? 0).toLocaleString('en-ZA')}</td>
                <td className="px-3 py-2 text-right">{Number(r.enquiries ?? 0).toLocaleString('en-ZA')}</td>
                <td className="px-3 py-2 text-right">{Number(r.conversions ?? 0).toLocaleString('en-ZA')}</td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={8} className="px-3 py-4 text-center text-navy-500">
                  No metric rows for these filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
