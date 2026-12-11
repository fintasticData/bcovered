import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useDataCategory } from '@/lib/supabase/category'
import { useWorkCollection } from '../data/collectionsApi'
import { DynamicCollectionView } from '../components/DynamicCollectionView'
import { ProcessLauncher } from '../components/ProcessLauncher'
import { startQualifyJob } from '../services/leadsDiscovery'
import type { ListRow } from '../components/UniversalListView'
import type { ActionKey } from '../config/actionMatrix'
import { useWorkingOn } from '../context/WorkingOnContext'

export default function CollectionDetailPage() {
  const { id } = useParams()
  const category = useDataCategory()
  const navigate = useNavigate()
  const { setCollection } = useWorkingOn()
  const { data, isLoading, error, refetch } = useWorkCollection(id)
  const [launcher, setLauncher] = useState<{ capabilityKey: string; rows: ListRow[] } | null>(null)

  useEffect(() => {
    if (!data) return
    setCollection(
      data.id,
      data.name,
      data.record_count ?? data.record_refs?.length ?? 0,
      data.entity_type,
    )
  }, [data, setCollection])

  if (isLoading) return <p className="mig-muted">Loading collection…</p>
  if (error || !data) {
    return (
      <div className="mig-card">
        <p role="alert">{(error as Error)?.message ?? 'Collection not found'}</p>
        <Link to="/migration/app/collections">Back to collections</Link>
      </div>
    )
  }

  function onBulkAction(action: ActionKey, rows: ListRow[]) {
    if (action === 'run_process' || action === 'assign') {
      setLauncher({ capabilityKey: 'ava.leads.run_now', rows })
      return
    }
    if (action === 'ask_ava') {
      navigate('/migration/app/my-day')
    }
  }

  return (
    <div>
      <p className="mig-muted" style={{ marginBottom: 8 }}>
        <Link to="/migration/app/collections">Collections</Link> / {data.name}
      </p>

      {launcher ? (
        <div style={{ marginBottom: 16 }}>
          <ProcessLauncher
            capabilityKey={launcher.capabilityKey}
            title="Qualify leads"
            summary="Enrich information, check duplicates, assess potential, update status — via automation_jobs."
            recordCount={launcher.rows.length}
            onCancel={() => setLauncher(null)}
            onLaunch={async () => {
              const { jobId } = await startQualifyJob({
                category,
                collection: data,
                selectedIds: launcher.rows.map((r) => r.id),
              })
              setLauncher(null)
              void refetch()
              navigate(`/migration/app/processes/${jobId}`)
            }}
          />
        </div>
      ) : null}

      <DynamicCollectionView
        collection={data}
        onBulkAction={onBulkAction}
        onProcessItem={(capabilityKey, itemId) => {
          setLauncher({
            capabilityKey: capabilityKey === 'ava.leads.assign_prospect' ? capabilityKey : 'ava.leads.run_now',
            rows: [{ id: itemId, label: itemId }],
          })
        }}
      />
    </div>
  )
}
