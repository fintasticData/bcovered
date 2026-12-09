import { useRef, useSyncExternalStore } from 'react'
import { amazengaStore } from '../engine/amazengaStore'
import { ingestSpreadsheetFile } from '../data/ingestSpreadsheet'
import type { TrayInclusion } from '../types'

const INCLUSIONS: TrayInclusion[] = ['referenced', 'analysis', 'action']

export function WorkingTray() {
  const snap = useSyncExternalStore(amazengaStore.subscribe, amazengaStore.getSnapshot, amazengaStore.getSnapshot)
  const fileRef = useRef<HTMLInputElement>(null)
  const inFocus = snap.currentRecords
  const recent = snap.recentRecords.slice(0, 6)

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    for (const file of Array.from(files)) {
      const result = await ingestSpreadsheetFile(file, snap.workspaceId)
      if (!result.ok) {
        amazengaStore.pushHistory(`Upload failed · ${file.name}`)
        continue
      }
      amazengaStore.addTrayItem({
        objectKind: 'dataset',
        inclusion: 'analysis',
        label: result.dataset.name,
        entityType: 'dataset',
        entityId: result.dataset.id,
        payload: {
          datasetId: result.dataset.id,
          rowCount: result.dataset.rowCount,
          quality: result.dataset.profile.qualityScore,
        },
      })
    }
    void amazengaStore.submit(`Profile uploaded dataset ${files[0]?.name ?? ''}`)
  }

  const roleLabel = snap.chrome.audienceMode === 'broker' ? 'Broker' : 'Customer'
  const summary = amazengaStore.getSubRoleSummary()

  if (snap.chrome.trayCollapsed) {
    return (
      <div className="az-tray" style={{ minHeight: 36 }}>
        <div className="az-tray-head">
          <strong>
            Working tray · {roleLabel}
          </strong>
          <span className="az-muted" style={{ marginLeft: 8 }}>
            auto-saved per sub-role · {snap.tray.length} item{snap.tray.length === 1 ? '' : 's'}
            {inFocus.length ? ` · ${inFocus.length} in focus` : ''}
          </span>
          <button type="button" className="az-btn" onClick={() => amazengaStore.toggleTray()}>
            Expand · {snap.tray.length}
            {inFocus.length ? ` · ${inFocus.length}` : ''}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="az-tray" aria-label="Working tray">
      <div className="az-tray-head">
        <div>
          <strong>Working tray · {roleLabel} sub-role</strong>
          <span className="az-muted">
            {' '}
            · transactional items for this role only (Broker tray {summary.broker.tray} · Customer tray{' '}
            {summary.customer.tray}) · set inclusion before acting
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="az-btn" onClick={() => amazengaStore.saveActiveSubRoleProfile()}>
            Save {roleLabel} profile
          </button>
          <button type="button" className="az-btn" onClick={() => fileRef.current?.click()}>
            Drop CSV / Excel
          </button>
          <button
            type="button"
            className="az-btn az-btn-primary"
            onClick={() => {
              amazengaStore.setNav('discover')
              void amazengaStore.submit('Discover with Ava')
            }}
          >
            Discover with Ava
          </button>
          <button type="button" className="az-btn" onClick={() => amazengaStore.addSelectionToTray()}>
            Add selection
          </button>
          <button type="button" className="az-btn" onClick={() => amazengaStore.toggleTray()}>
            Collapse
          </button>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        hidden
        multiple
        onChange={(e) => void onFiles(e.target.files)}
      />

      {(inFocus.length > 0 || recent.length > 0) && (
        <div className="az-tray-focus" aria-label="Records in focus for Ava">
          <div className="az-tray-focus-head">
            <strong>In focus</strong>
            <span className="az-muted">What Ava uses for “this customer” / “these policies” — not navigation</span>
            {inFocus.length > 0 && (
              <button type="button" className="az-btn" onClick={() => amazengaStore.clearCurrentRecords()}>
                Clear focus
              </button>
            )}
          </div>
          <div className="az-tray-focus-chips">
            {inFocus.length === 0 && <span className="az-muted">None — expand a record or pin from Recent</span>}
            {inFocus.map((r) => (
              <span key={`focus-${r.entityType}-${r.id}`} className="az-tray-focus-chip">
                {r.label}
                <button
                  type="button"
                  className="az-chip"
                  aria-label={`Remove ${r.label} from focus`}
                  onClick={() => amazengaStore.removeCurrentRecord(r.entityType, r.id)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          {recent.length > 0 && (
            <div className="az-tray-focus-recent">
              <span className="az-muted">Recent</span>
              {recent.map((r) => (
                <button
                  key={`recent-${r.entityType}-${r.id}`}
                  type="button"
                  className="az-chip"
                  onClick={() => amazengaStore.pinRecent(r.entityType, r.id)}
                >
                  Pin · {r.label}
                </button>
              ))}
              <button type="button" className="az-chip" onClick={() => amazengaStore.clearRecent()}>
                Clear recent
              </button>
            </div>
          )}
        </div>
      )}

      <div
        className="az-tray-body"
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
        }}
        onDrop={(e) => {
          e.preventDefault()
          void onFiles(e.dataTransfer.files)
        }}
      >
        {!snap.tray.length && (
          <div className="az-tray-empty">
            <strong>Empty tray</strong>
            <p className="az-muted">
              Drop a CSV or Excel file here to profile it in isolation, or start Discover with Ava for book datasets and Smart
              Queries.
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button type="button" className="az-btn az-btn-primary" onClick={() => fileRef.current?.click()}>
                Upload CSV / Excel
              </button>
              <button
                type="button"
                className="az-btn"
                onClick={() => {
                  amazengaStore.setNav('discover')
                  void amazengaStore.submit('Discover with Ava')
                }}
              >
                Discover with Ava
              </button>
            </div>
          </div>
        )}
        {snap.tray.map((item) => (
          <div key={item.id} className="az-tray-card">
            <div className="tag">
              {item.objectKind} · {item.inclusion}
            </div>
            <strong>{item.label}</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
              {INCLUSIONS.map((inc) => (
                <button
                  key={inc}
                  type="button"
                  className={`az-chip${item.inclusion === inc ? ' active' : ''}`}
                  onClick={() => amazengaStore.updateTrayInclusion(item.id, inc)}
                >
                  {inc}
                </button>
              ))}
              <button type="button" className="az-chip" onClick={() => amazengaStore.removeTrayItem(item.id)}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
