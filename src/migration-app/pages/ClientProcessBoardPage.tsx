import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RouteStops } from '@/trix/RouteStops'
import type { TrixWorkItem } from '@/trix/types'
import {
  CALL_ME_BACK_STAGES,
  demoRecordStore,
  useDemoRecords,
  type DemoRecord,
} from '../services/demoRecordStore'
import { DEMO_VEHICLES } from '../demos/callMeBack/data'

function recordToTrix(r: DemoRecord): TrixWorkItem {
  const stages = r.process?.stages?.length
    ? r.process.stages
    : [...CALL_ME_BACK_STAGES]
  return {
    id: r.id,
    type: r.kind,
    title: r.title,
    customerLabel: String(r.payload.contact_number ?? r.role_at_save ?? 'Demo client'),
    ownerId: 'demo',
    ownerLabel: 'DEMO',
    stages,
    currentStop: r.process?.currentStop ?? 0,
    outcome: r.process?.outcome ?? null,
    sample: true,
    sourceRef: { capability: r.capability_key ?? 'demo' },
    facts: {
      summary: r.summary,
      saved: r.created_at.slice(0, 16).replace('T', ' '),
    },
    nextAction: r.reusable ? 'Reuse pack' : undefined,
  }
}

/** Seed one glance row when the store is empty so the board never looks blank. */
function seedExampleIfEmpty(existing: DemoRecord[]): TrixWorkItem[] {
  if (existing.length > 0) return existing.map(recordToTrix)
  return [
    {
      id: 'example-cmb',
      type: 'quote_request',
      title: 'Call me back · example',
      customerLabel: '082 555 0142',
      ownerId: 'demo',
      ownerLabel: 'DEMO',
      stages: [...CALL_ME_BACK_STAGES],
      currentStop: 1,
      sample: true,
      sourceRef: { capability: 'demo.call_me_back.request' },
      facts: {
        summary: `Pack ${DEMO_VEHICLES.slice(0, 2)
          .map((v) => v.makeModel)
          .join(' + ')} — start the wizard to save a real DEMO row`,
      },
      nextAction: 'Start',
    },
  ]
}

export default function ClientProcessBoardPage() {
  const records = useDemoRecords()
  const items = useMemo(() => seedExampleIfEmpty(records), [records])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = items.find((i) => i.id === selectedId) ?? items[0]

  return (
    <div>
      <h2 className="mig-heading" style={{ fontSize: '1.45rem' }}>
        Process at a glance
      </h2>
      <p className="mig-muted" style={{ marginBottom: 14 }}>
        Trix-style circular stops for client journeys in this DEMO area. Tap a stop for detail — saved requests stay
        reusable.
      </p>

      <div className="mig-trix-list">
        {items.map((item) => {
          const active = selected?.id === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`mig-trix-row${active ? ' active' : ''}`}
              onClick={() => setSelectedId(item.id)}
            >
              <div className="mig-trix-row-head">
                <span className="mig-demo-pill">DEMO</span>
                <strong>{item.title}</strong>
              </div>
              <p className="mig-muted" style={{ margin: '4px 0 8px', fontSize: 12 }}>
                {String(item.facts?.summary ?? item.customerLabel)}
              </p>
              <RouteStops
                item={item}
                showLabels
                selectedStageIndex={active ? item.currentStop : null}
                onStopClick={() => setSelectedId(item.id)}
              />
            </button>
          )
        })}
      </div>

      {selected ? (
        <div className="mig-card" style={{ marginTop: 14 }}>
          <p style={{ margin: 0, fontWeight: 700, color: 'var(--brand-primary,#243665)' }}>{selected.title}</p>
          <p className="mig-muted" style={{ margin: '6px 0 10px' }}>
            Stop {selected.currentStop + 1} of {selected.stages.length}: {selected.stages[selected.currentStop]?.label}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/migration/app/demos/call-me-back" className="mig-chip">
              Open Call me back
            </Link>
            {selected.id !== 'example-cmb' ? (
              <button
                type="button"
                className="mig-chip"
                onClick={() => {
                  const row = demoRecordStore.get(selected.id)
                  if (!row) return
                  demoRecordStore.upsert({
                    ...row,
                    process: row.process
                      ? {
                          ...row.process,
                          currentStop: Math.min(row.process.currentStop + 1, row.process.stages.length - 1),
                        }
                      : undefined,
                  })
                }}
              >
                Advance stop (demo)
              </button>
            ) : null}
            <Link to="/migration/app/help" className="mig-chip">
              Help guide
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}
