import { useCallback, useEffect, useState } from 'react'
import { Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDataCategory } from '@/lib/supabase/category'
import {
  fetchQeIntegrationStatus,
  qeApi,
  type QeHealth,
} from '@/lib/qe/api'

type DbStatus = Awaited<ReturnType<typeof fetchQeIntegrationStatus>> | null

/** Compact QE admin under Systems → Integrations. Never shows the API key. */
export function QeIntegrationPanel() {
  const category = useDataCategory()
  const [health, setHealth] = useState<QeHealth | null>(null)
  const [db, setDb] = useState<DbStatus>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retrieveId, setRetrieveId] = useState('')
  const [inspect, setInspect] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const [h, s] = await Promise.all([
        qeApi.health(),
        fetchQeIntegrationStatus(category).catch(() => null),
      ])
      setHealth(h)
      setDb(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load QE status')
    } finally {
      setBusy(false)
    }
  }, [category])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const retrieve = async () => {
    const id = Number(retrieveId)
    if (!Number.isFinite(id) || id <= 0) {
      setError('Enter a positive QE request ID.')
      return
    }
    setBusy(true)
    setError(null)
    setInspect(null)
    try {
      const res = await qeApi.result(id)
      setInspect(JSON.stringify(res.result, null, 2))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Retrieve failed')
    } finally {
      setBusy(false)
    }
  }

  const configured = health?.configured === true
  const liveOn = health?.live_enabled !== false
  const envLabel = category === 'live' ? 'Live book' : 'Demo / sample book'

  return (
    <section className="space-y-3 rounded-xl border border-navy-800/10 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <ShieldCheck className="h-4 w-4 text-brand-600" /> QE · Quote Engine
          </h3>
          <p className="mt-0.5 text-xs text-navy-600">
            Credentials live in Supabase Edge secrets (<span className="font-mono">QE_API_URL</span>,{' '}
            <span className="font-mono">QE_API_KEY</span>). Live unlocked unless{' '}
            <span className="font-mono">QE_LIVE_ENABLED=false</span>. The key is never shown here.
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void refresh()}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Refresh
        </Button>
      </div>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}

      <dl className="grid gap-2 sm:grid-cols-2 text-xs">
        <Stat label="Credentials configured" value={configured ? 'Yes' : 'No'} ok={configured} />
        <Stat label="QE Live unlocked" value={liveOn ? 'Yes' : 'No'} ok={liveOn} />
        <Stat label="API host" value={health?.api_host ?? '—'} />
        <Stat label="Workspace book" value={envLabel} />
        <Stat label="QE_API_URL set" value={health?.secrets.QE_API_URL ? 'Yes' : 'No'} ok={health?.secrets.QE_API_URL} />
        <Stat label="QE_API_KEY set" value={health?.secrets.QE_API_KEY ? 'Yes' : 'No'} ok={health?.secrets.QE_API_KEY} />
        <Stat label="Submitted (this book)" value={String(db?.quote_requests_submitted ?? '—')} />
        <Stat label="Pending" value={String(db?.pending ?? '—')} />
        <Stat label="Completed" value={String(db?.completed ?? '—')} />
        <Stat label="Last successful" value={db?.last_successful_at ? new Date(db.last_successful_at).toLocaleString() : '—'} />
        <Stat label="Last error" value={db?.last_error ?? '—'} ok={!db?.last_error} />
      </dl>

      <div className="flex flex-wrap items-end gap-2 border-t border-navy-800/5 pt-3">
        <label className="block text-xs text-navy-700">
          Retrieve by request ID
          <input
            className="mt-1 block w-40 rounded-lg border border-navy-200 px-2 py-1.5 font-mono text-sm"
            value={retrieveId}
            onChange={(e) => setRetrieveId(e.target.value)}
            placeholder="e.g. 12345"
            inputMode="numeric"
          />
        </label>
        <Button type="button" size="sm" variant="accent" disabled={busy || !configured} onClick={() => void retrieve()}>
          Retrieve results
        </Button>
        <p className="text-[11px] text-navy-500">Uses an authorised existing request ID — does not generate a new quote.</p>
      </div>

      {inspect && (
        <pre className="max-h-64 overflow-auto rounded-lg bg-mist p-3 text-[10px] leading-relaxed text-navy-800">{inspect}</pre>
      )}
    </section>
  )
}

function Stat({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="rounded-lg bg-mist/80 px-3 py-2">
      <dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">{label}</dt>
      <dd className={`mt-0.5 font-medium ${ok === false ? 'text-amber-900' : ok === true ? 'text-emerald-800' : 'text-navy-900'}`}>
        {value}
      </dd>
    </div>
  )
}
