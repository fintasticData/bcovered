import { useState } from 'react'
import { authorizeCapabilityLocal, capabilityForHandler, STRICT_APPROVAL_HANDLERS } from '@/copilot/capabilities'
import { useDataCategory } from '@/lib/supabase/category'

type Props = {
  capabilityKey: string
  title: string
  summary: string
  recordCount: number
  onCancel: () => void
  onLaunch: (opts: { approved: boolean }) => Promise<void> | void
}

export function ProcessLauncher({ capabilityKey, title, summary, recordCount, onCancel, onLaunch }: Props) {
  const category = useDataCategory()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [approveText, setApproveText] = useState('')

  const cap = capabilityForHandler(capabilityKey)
  const needsStrict =
    Boolean(cap && STRICT_APPROVAL_HANDLERS.has(cap.handler_name) && cap.approval_level >= 4) ||
    (cap?.approval_level ?? 1) >= 4
  const approved = !needsStrict || approveText.trim().toLowerCase() === 'approve'

  async function run() {
    setError(null)
    const gate = authorizeCapabilityLocal(capabilityKey, category, 'ava', approved)
    if (!gate.ok) {
      setError(gate.message ?? 'Capability refused')
      return
    }
    setBusy(true)
    try {
      await onLaunch({ approved })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start process')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mig-card" role="dialog" aria-label="Launch process">
      <p className="mig-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: 11, margin: 0 }}>
        Process · {cap?.processing_mode ?? 'individual'}
        {cap?.bulk_support ? ' · bulk' : ''}
      </p>
      <h3 className="mig-heading" style={{ fontSize: '1.2rem' }}>
        {title}
      </h3>
      <p className="mig-muted">{summary}</p>
      <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--brand-primary,#243665)' }}>
        {recordCount} record{recordCount === 1 ? '' : 's'} · capability <code>{capabilityKey}</code>
      </p>
      {needsStrict ? (
        <div style={{ marginTop: 10 }}>
          <p className="mig-muted">Type Approve to confirm this Level-4 action.</p>
          <input
            value={approveText}
            onChange={(e) => setApproveText(e.target.value)}
            placeholder="Approve"
            aria-label="Type Approve"
            style={{
              width: '100%',
              border: '1px solid var(--surface-border,#e2e5e9)',
              borderRadius: 6,
              padding: '0.45rem 0.6rem',
            }}
          />
        </div>
      ) : null}
      {error ? (
        <p style={{ color: 'var(--status-error,#b91c1c)', fontSize: 13, marginTop: 8 }} role="alert">
          {error}
        </p>
      ) : null}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="button" className="mig-btn" disabled={busy || !approved} onClick={() => void run()}>
          {busy ? 'Starting…' : 'Start process'}
        </button>
        <button type="button" className="mig-btn secondary" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}
