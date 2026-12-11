import { useEffect, useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { UniversalItemView } from '../components/UniversalItemView'
import { getEntityConfig } from '../config/entityConfig'
import { DEMO_ITEMS } from '../data/demoEntities'
import { useWorkingOn } from '../context/WorkingOnContext'

export default function ItemPage() {
  const { entityType = 'person', id = '' } = useParams()
  const navigate = useNavigate()
  const { setItem } = useWorkingOn()
  const cfg = getEntityConfig(entityType)
  const demo = DEMO_ITEMS[entityType]?.find((i) => i.id === id) ?? DEMO_ITEMS[entityType]?.[0]

  const item = useMemo(
    () =>
      demo ?? {
        id,
        entityType,
        label: `${cfg.label} ${id || ''}`.trim(),
        subtitle: 'Record detail',
        fields: [{ label: 'Id', value: id || '—' }],
        processes: cfg.processCapabilityKeys.map((capabilityKey) => ({
          capabilityKey,
          label: capabilityKey,
        })),
      },
    [cfg.label, cfg.processCapabilityKeys, demo, entityType, id],
  )

  useEffect(() => {
    setItem({ entityType: item.entityType, id: item.id, label: item.label })
  }, [item, setItem])

  return (
    <div>
      <p className="mig-muted" style={{ marginBottom: 8 }}>
        <Link to="/migration/app/my-day">My Day</Link> / {cfg.label}
      </p>
      <UniversalItemView
        item={item}
        onAction={(key) => {
          if (key === 'ask_ava') navigate('/migration/app/ava')
        }}
        onProcess={() => navigate('/migration/app/processes')}
        onOpenRelated={(et, rid) => navigate(`/migration/app/items/${et}/${rid}`)}
        onAskAva={() => navigate('/migration/app/ava')}
      />
    </div>
  )
}
