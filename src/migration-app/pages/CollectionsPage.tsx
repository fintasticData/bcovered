import { Link, useSearchParams } from 'react-router-dom'
import { useWorkCollections, useCreateWorkCollection } from '../data/collectionsApi'
import { discoverLeadsToCollection } from '../services/leadsDiscovery'
import { useDataCategory } from '@/lib/supabase/category'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSupabaseAuth } from '@/lib/supabase/client'

export default function CollectionsPage() {
  const [params] = useSearchParams()
  const filter = params.get('filter')
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const qc = useQueryClient()
  const { data, isLoading, error } = useWorkCollections()
  const create = useCreateWorkCollection()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const rows = (data ?? []).filter((c) => {
    if (!filter) return true
    if (filter === 'renewals') return c.entity_type === 'policy' || String(c.name).toLowerCase().includes('renew')
    if (filter === 'valuations') return c.entity_type === 'insured_item' || String(c.name).toLowerCase().includes('valu')
    if (filter === 'opportunities' || filter === 'gaps') return true
    return true
  })

  async function createDemoFleet() {
    setBusy(true)
    setMsg(null)
    try {
      const result = await discoverLeadsToCollection({ category, regionHint: 'Cape Town', limit: 10 })
      setMsg(result.summary)
      void qc.invalidateQueries({ queryKey: ['migration-app', 'collections', auth.userId, category] })
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'end', marginBottom: 12 }}>
        <div>
          <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
            Collections
          </h2>
          <p className="mig-muted">
            Saved · live · generated · imported. Filter: {filter ?? 'all'}.
          </p>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
        <button type="button" className="mig-btn" disabled={busy} onClick={() => void createDemoFleet()}>
          {busy ? 'Creating…' : 'Fleet prospects'}
        </button>
        <button
          type="button"
          className="mig-btn secondary"
          disabled={create.isPending}
          onClick={() =>
            create.mutate({
              name: 'Empty working set',
              collection_kind: 'saved',
              entity_type: 'person',
              record_refs: [],
            })
          }
        >
          New empty
        </button>
      </div>
      <Link to="/migration/app/ava" className="mig-ask-ava" style={{ marginBottom: 14 }}>
        <strong>Ask Ava to build a list</strong>
        <span>e.g. Get me 10 fleet insurance leads in Cape Town</span>
      </Link>

      {msg ? <p className="mig-muted">{msg}</p> : null}
      {isLoading ? <p className="mig-muted">Loading…</p> : null}
      {error ? (
        <p role="alert" style={{ color: 'var(--status-error,#b91c1c)', fontSize: 13 }}>
          {(error as Error).message}. Sign in to persist collections for your tenant.
        </p>
      ) : null}

      <div className="mig-list">
        {rows.map((c) => (
          <Link
            key={c.id}
            to={`/migration/app/collections/${c.id}`}
            className="mig-list-row"
            style={{ textDecoration: 'none', gridTemplateColumns: 'minmax(0,1fr) auto' }}
          >
            <div>
              <div className="title">{c.name}</div>
              <div className="sub">
                {c.collection_kind} · {c.entity_type} · {c.record_count ?? c.record_refs?.length ?? 0} records
              </div>
            </div>
            <span className="mig-badge">{c.membership_mode}</span>
          </Link>
        ))}
      </div>
      {!isLoading && rows.length === 0 ? (
        <div className="mig-card mig-muted">No collections yet. Generate fleet prospects or ask Ava.</div>
      ) : null}
    </div>
  )
}
