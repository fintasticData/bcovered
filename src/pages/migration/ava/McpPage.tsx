import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight, ExternalLink, RefreshCw, Search } from 'lucide-react'
import { useMe } from '@/api/hooks'
import { Button } from '@/components/ui/button'
import { useDataCategory } from '@/lib/supabase/category'
import { coverageCounts, inventoryLastVerified, MIGRATION_INVENTORY, resolveCapabilities } from './services/availability'
import { listRuns } from './services/runLog'

type Tab = 'capabilities' | 'activity' | 'coverage'

function CapabilitiesPanel() {
  const { data: me } = useMe()
  const category = useDataCategory()
  const [q, setQ] = useState('')
  const [family, setFamily] = useState('all')
  const [io, setIo] = useState<'all' | 'read' | 'write'>('all')
  const [expanded, setExpanded] = useState<string | null>(null)

  const caps = useMemo(
    () => resolveCapabilities({ role: me?.role ?? 'manager', category }),
    [me?.role, category],
  )

  const families = useMemo(() => ['all', ...Array.from(new Set(caps.map((c) => c.family)))], [caps])

  const filtered = caps.filter((c) => {
    if (family !== 'all' && c.family !== family) return false
    if (io !== 'all' && c.io_class !== io) return false
    if (q.trim()) {
      const hay = `${c.business_name} ${c.handler_name} ${c.example_utterance ?? ''}`.toLowerCase()
      if (!hay.includes(q.trim().toLowerCase())) return false
    }
    return true
  })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-navy-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search capabilities"
            className="w-full rounded-lg border border-navy-200 py-2 pl-8 pr-3 text-sm"
          />
        </div>
        <select className="rounded-lg border border-navy-200 px-2 py-2 text-sm" value={family} onChange={(e) => setFamily(e.target.value)}>
          {families.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <select className="rounded-lg border border-navy-200 px-2 py-2 text-sm" value={io} onChange={(e) => setIo(e.target.value as typeof io)}>
          <option value="all">read/write</option>
          <option value="read">read</option>
          <option value="write">write</option>
        </select>
      </div>
      <div className="overflow-hidden rounded-xl border border-navy-100 bg-white">
        {filtered.map((c) => {
          const open = expanded === c.capability_key
          const inv = MIGRATION_INVENTORY.find((i) => i.capability_key === c.capability_key)
          return (
            <div key={c.capability_key} className="border-b border-navy-50 last:border-0">
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-navy-50/60"
                onClick={() => setExpanded(open ? null : c.capability_key)}
              >
                {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                <span className="font-medium text-navy-900">{c.business_name}</span>
                <span className="text-xs text-navy-500">{c.family}</span>
                <span className="ml-auto flex gap-2 text-[11px]">
                  <span className="rounded bg-navy-50 px-1.5 py-0.5">{c.io_class}</span>
                  <span className="rounded bg-navy-50 px-1.5 py-0.5">{c.provider_availability}</span>
                  <span className="rounded bg-navy-50 px-1.5 py-0.5">{c.entitled ? 'entitled' : 'hidden'}</span>
                </span>
              </button>
              {open && (
                <div className="space-y-2 bg-navy-50/40 px-10 py-3 text-sm text-navy-700">
                  <p>
                    <strong>Handler:</strong> {c.handler_name}
                  </p>
                  <p>
                    <strong>Example:</strong> {c.example_utterance}
                  </p>
                  <p>
                    <strong>Screen:</strong> {c.source_screen}
                  </p>
                  <p>
                    <strong>Coverage:</strong> {c.implementation_coverage} · enabled={String(c.enabled)}
                  </p>
                  {inv?.gap_next_step && (
                    <p>
                      <strong>Gap next step:</strong> {inv.gap_next_step}
                    </p>
                  )}
                  {c.example_utterance && (
                    <Link
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 underline"
                      to={`/migration/ava?prefill=${encodeURIComponent(c.example_utterance)}`}
                    >
                      Try in Ava <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ActivityPanel() {
  const { data: me } = useMe()
  const category = useDataCategory()
  const [tick, setTick] = useState(0)
  const runs = useMemo(() => {
    void tick
    return listRuns({
      tenant_scope: me?.organisation?.id ?? 'sample-tenant',
      category,
    })
  }, [me?.organisation?.id, category, tick])
  const [expanded, setExpanded] = useState<string | null>(null)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-navy-600">Authorised execution history for this brokerage / mode.</p>
        <Button variant="outline" size="sm" onClick={() => setTick((n) => n + 1)}>
          <RefreshCw className="mr-1 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>
      <div className="overflow-hidden rounded-xl border border-navy-100 bg-white">
        {!runs.length && <p className="p-4 text-sm text-navy-600">No runs yet. Use Ava in this workspace to record activity.</p>}
        {runs.map((r) => {
          const open = expanded === r.id
          return (
            <div key={r.id} className="border-b border-navy-50 last:border-0">
              <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm" onClick={() => setExpanded(open ? null : r.id)}>
                {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                <span className="font-medium">{r.operation}</span>
                <span className="text-xs text-navy-500">{r.actor}</span>
                <span className="ml-auto text-[11px] uppercase text-navy-600">{r.status}</span>
                <span className="text-[11px] text-navy-400">{r.duration_ms != null ? `${r.duration_ms}ms` : '—'}</span>
              </button>
              {open && (
                <div className="space-y-1 bg-navy-50/40 px-10 py-3 text-sm text-navy-700">
                  <p>Correlation: {r.correlation_id}</p>
                  <p>Thread: {r.thread_id ?? '—'}</p>
                  <p>Started: {new Date(r.started_at).toLocaleString()}</p>
                  {r.error_safe && <p className="text-red-700">Error: {r.error_safe}</p>}
                  {r.steps?.map((s, i) => (
                    <p key={i}>
                      Step: {s.label} · {s.status}
                      {s.detail ? ` — ${s.detail}` : ''}
                    </p>
                  ))}
                  {r.thread_id && (
                    <Link className="text-xs font-semibold text-brand-700 underline" to={`/migration/ava/${r.thread_id}`}>
                      Open thread
                    </Link>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CoveragePanel() {
  const { data: me } = useMe()
  const category = useDataCategory()
  const caps = resolveCapabilities({ role: me?.role ?? 'manager', category })
  const counts = coverageCounts(caps)

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ['Total', counts.total],
          ['Implemented / demo', counts.implemented],
          ['Disconnected', counts.disconnected],
          ['Awaiting', counts.awaiting],
        ].map(([label, n]) => (
          <div key={String(label)} className="rounded-xl border border-navy-100 bg-white p-3">
            <p className="text-[11px] uppercase text-navy-500">{label}</p>
            <p className="text-2xl font-semibold text-navy-900">{n}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-navy-500">Inventory last verified: {inventoryLastVerified()}</p>
      <div className="overflow-hidden rounded-xl border border-navy-100 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-50 text-xs uppercase text-navy-500">
            <tr>
              <th className="px-3 py-2">Feature</th>
              <th className="px-3 py-2">Screen</th>
              <th className="px-3 py-2">MCP</th>
              <th className="px-3 py-2">Utterance</th>
              <th className="px-3 py-2">Gap</th>
            </tr>
          </thead>
          <tbody>
            {MIGRATION_INVENTORY.map((row) => (
              <tr key={row.capability_key} className="border-t border-navy-50">
                <td className="px-3 py-2 font-medium">{row.business_name}</td>
                <td className="px-3 py-2 text-navy-600">{row.source_screen}</td>
                <td className="px-3 py-2">{row.mcp_status}</td>
                <td className="px-3 py-2 text-navy-600">{row.example_utterance}</td>
                <td className="px-3 py-2 text-navy-600">{row.gap_next_step ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function McpPageInner() {
  const [tab, setTab] = useState<Tab>('capabilities')
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">MCP</h2>
        <p className="text-sm text-navy-600">What have we enabled? What is Ava doing? What is still accessed manually?</p>
      </div>
      <div className="flex gap-2 border-b border-navy-100">
        {(['capabilities', 'activity', 'coverage'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            className={`border-b-2 px-3 py-2 text-sm font-semibold capitalize ${tab === t ? 'border-brand-500 text-brand-700' : 'border-transparent text-navy-500'}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'capabilities' && <CapabilitiesPanel />}
      {tab === 'activity' && <ActivityPanel />}
      {tab === 'coverage' && <CoveragePanel />}
    </div>
  )
}

export default function McpPage() {
  return <McpPageInner />
}
