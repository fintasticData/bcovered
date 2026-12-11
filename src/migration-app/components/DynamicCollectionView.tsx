import { useMemo, useState } from 'react'
import type { WorkCollection } from '../data/collectionsApi'
import type { ActionKey } from '../config/actionMatrix'
import { UniversalListView, type ListRow } from './UniversalListView'
import { UniversalItemView, type ItemModel } from './UniversalItemView'
import { useWorkingOn } from '../context/WorkingOnContext'

type Props = {
  collection: WorkCollection
  onBulkAction: (action: ActionKey, rows: ListRow[]) => void
  onProcessItem: (capabilityKey: string, itemId: string) => void
  onAskAva?: (prompt: string) => void
}

export function DynamicCollectionView({ collection, onBulkAction, onProcessItem, onAskAva }: Props) {
  const working = useWorkingOn()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [openId, setOpenId] = useState<string | null>(null)

  const rows: ListRow[] = useMemo(
    () =>
      (collection.record_refs ?? []).map((r) => ({
        id: r.id,
        label: r.label ?? r.id,
        subtitle: typeof r.meta?.subtitle === 'string' ? r.meta.subtitle : undefined,
        value: (r.meta?.fit_score as number | string | undefined) ?? undefined,
        meta: r.meta,
      })),
    [collection.record_refs],
  )

  const openRow = rows.find((r) => r.id === openId)
  const openItem: ItemModel | null = openRow
    ? {
        id: openRow.id,
        entityType: collection.entity_type,
        label: openRow.label,
        subtitle: openRow.subtitle,
        status: typeof openRow.meta?.intelligence_stage === 'string' ? openRow.meta.intelligence_stage : 'Lead',
        heroValue:
          openRow.value != null
            ? typeof openRow.value === 'number' && openRow.value <= 1
              ? `${Math.round(openRow.value * 100)}%`
              : String(openRow.value)
            : undefined,
        heroCaption: openRow.value != null ? 'Fit score' : undefined,
        fields: [
          { label: 'Collection', value: collection.name },
          { label: 'Kind', value: collection.collection_kind },
          ...(openRow.subtitle ? [{ label: 'Detail', value: openRow.subtitle }] : []),
        ],
        processes: [
          { capabilityKey: 'ava.leads.enrich_profile', label: 'Enrich profile' },
          { capabilityKey: 'ava.leads.score_prospect', label: 'Score prospect' },
          { capabilityKey: 'ava.leads.assign_prospect', label: 'Assign' },
        ],
        avaPrompt: `Tell me more about ${openRow.label} for fleet insurance.`,
      }
    : null

  function syncSelection(ids: string[]) {
    setSelectedIds(ids)
    const items = rows.filter((r) => ids.includes(r.id)).map((r) => ({ entityType: collection.entity_type, id: r.id, label: r.label }))
    if (items.length) working.setSelection(items, collection.entity_type)
    else working.setCollection(collection.id, collection.name, rows.length, collection.entity_type)
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <span className="mig-badge">{collection.collection_kind}</span>
        <span className="mig-badge">{collection.membership_mode}</span>
        {typeof collection.source?.capability_key === 'string' ? (
          <span className="mig-badge">via {String(collection.source.capability_key)}</span>
        ) : null}
      </div>

      <UniversalListView
        entityType={collection.entity_type}
        title={collection.name}
        rows={rows}
        metrics={[
          { label: 'Records', value: rows.length },
          ...(typeof collection.metrics?.high_fit === 'number'
            ? [{ label: 'High fit', value: collection.metrics.high_fit as number }]
            : []),
        ]}
        selectedIds={selectedIds}
        onSelectedIdsChange={syncSelection}
        onOpenItem={(row) => {
          setOpenId(row.id)
          working.setItem({ entityType: collection.entity_type, id: row.id, label: row.label })
        }}
        onBulkAction={onBulkAction}
        emptyMessage="This collection has no records yet."
      />

      {openItem ? (
        <div className="mig-slide" role="dialog" aria-label="Item view">
          <UniversalItemView
            item={openItem}
            onClose={() => setOpenId(null)}
            onAction={(key) => {
              if (key === 'ask_ava') onAskAva?.(openItem.avaPrompt ?? openItem.label)
              if (key === 'run_process') onProcessItem('ava.leads.enrich_profile', openItem.id)
            }}
            onProcess={(cap) => onProcessItem(cap, openItem.id)}
            onAskAva={onAskAva}
          />
        </div>
      ) : null}
    </div>
  )
}
