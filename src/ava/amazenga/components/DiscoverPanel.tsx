import { useMemo, useState, useSyncExternalStore } from 'react'
import { catalogueForAudience } from '../data/datasetCatalogue'
import { datasetStore } from '../data/datasetStore'
import { ingestSyntheticValuation } from '../data/ingestSpreadsheet'
import { loadInterestProfile, saveInterestProfile, smartQueryStore } from '../analytics/smartQueries'
import { amazengaStore } from '../engine/amazengaStore'

const ROLE_CHIPS = ['broker', 'ceo', 'sales'] as const

export function DiscoverPanel() {
  const snap = useSyncExternalStore(amazengaStore.subscribe, amazengaStore.getSnapshot, amazengaStore.getSnapshot)
  const allDatasets = useSyncExternalStore(datasetStore.subscribe, datasetStore.getSnapshot, datasetStore.getSnapshot)
  const datasets = useMemo(
    () => allDatasets.filter((d) => d.workspaceId === snap.workspaceId),
    [allDatasets, snap.workspaceId],
  )
  const [roleChip, setRoleChip] = useState<(typeof ROLE_CHIPS)[number]>('broker')
  const [showInterests, setShowInterests] = useState(false)
  const [interests, setInterests] = useState(() => loadInterestProfile(snap.workspaceId).interests.join(', '))
  const catalogue = useMemo(() => catalogueForAudience(roleChip), [roleChip])
  const queries = smartQueryStore.list()

  return (
    <div className="az-discover" aria-label="Discovery">
      <header className="az-discover-hero">
        <h2 className="az-discover-title">Discover</h2>
        <p className="az-discover-lede">
          Ask Ava about the book, or run the valuation PoC. Numbers stay deterministic — never invented.
        </p>
        <div className="az-discover-cta" role="group" aria-label="Discovery actions">
          <button
            type="button"
            className="az-btn az-btn-primary"
            onClick={() => {
              const ds = ingestSyntheticValuation(snap.workspaceId)
              amazengaStore.addTrayItem({
                objectKind: 'dataset',
                inclusion: 'analysis',
                label: ds.name,
                entityType: 'dataset',
                entityId: ds.id,
                payload: { datasetId: ds.id },
              })
              void amazengaStore.submit('Run discovery valuation poc')
            }}
          >
            Run valuation PoC
          </button>
          <button
            type="button"
            className="az-btn"
            onClick={() => {
              const ds = ingestSyntheticValuation(snap.workspaceId)
              amazengaStore.addTrayItem({
                objectKind: 'dataset',
                inclusion: 'analysis',
                label: ds.name,
                entityType: 'dataset',
                entityId: ds.id,
                payload: { datasetId: ds.id },
              })
              void amazengaStore.submit('Profile uploaded dataset synthetic_valuation_book.csv')
            }}
          >
            Upload valuation CSV
          </button>
        </div>
      </header>

      <div className="az-discover-meta">
        <div className="az-discover-roles" role="group" aria-label="Audience filter">
          {ROLE_CHIPS.map((r) => (
            <button
              key={r}
              type="button"
              className={`az-chip${roleChip === r ? ' active' : ''}`}
              onClick={() => setRoleChip(r)}
            >
              {r === 'ceo' ? 'CEO' : r[0]!.toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>
        <span className="az-muted">
          {catalogue.length} book sets · {datasets.length} uploads · {queries.length} smart queries
        </span>
      </div>

      <section className="az-discover-section">
        <h3 className="az-discover-h">Book datasets</h3>
        <ul className="az-discover-datasets">
          {catalogue.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                className="az-discover-dataset"
                onClick={() => void amazengaStore.submit(`Explore catalogue dataset ${d.name}`)}
              >
                <strong>{d.name}</strong>
                <span>~{d.rowHint}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {(datasets.length > 0 || queries.length > 0) && (
        <section className="az-discover-section">
          <h3 className="az-discover-h">Your workspace</h3>
          {datasets.length > 0 && (
            <ul className="sf-list">
              {datasets.map((d) => (
                <li key={d.id}>
                  <strong>{d.name}</strong>
                  <div className="sf-muted">
                    {d.rowCount} rows · quality {d.profile.qualityScore}
                    {d.linkConfirmed ? ` · ${d.linkedEntity}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {queries.length > 0 && (
            <ul className="sf-list" style={{ marginTop: 8 }}>
              {queries.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    className="sf-list-item"
                    onClick={() => void amazengaStore.submit(`Run smart query ${q.title}`)}
                  >
                    <strong>{q.title}</strong>
                    <span className="sf-muted">{q.skill}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <details className="az-discover-details" open={showInterests} onToggle={(e) => setShowInterests((e.target as HTMLDetailsElement).open)}>
        <summary>Interest profile</summary>
        <p className="sf-muted">Guides suggestions only — not urgency.</p>
        <textarea
          className="az-discover-textarea"
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
          rows={2}
          aria-label="Interests"
        />
        <button
          type="button"
          className="az-btn"
          onClick={() => {
            saveInterestProfile({
              userKey: snap.workspaceId,
              role: roleChip,
              interests: interests
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              updatedAt: new Date().toISOString(),
            })
            amazengaStore.pushHistory('Interest profile saved')
          }}
        >
          Save interests
        </button>
      </details>
    </div>
  )
}
