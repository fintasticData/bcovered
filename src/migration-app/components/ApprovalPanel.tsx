type Props = {
  title: string
  summary: string
  approvalLevel: number
  onApprove: () => void
  onReject: () => void
}

/** Level-3/4 approval checkpoint before consequential MCP writes. */
export function ApprovalPanel({ title, summary, approvalLevel, onApprove, onReject }: Props) {
  return (
    <div className="mig-card" role="region" aria-label="Approval required">
      <p className="mig-muted" style={{ margin: 0, textTransform: 'uppercase', fontSize: 11, letterSpacing: '0.05em' }}>
        Approval · Level {approvalLevel}
      </p>
      <h3 className="mig-heading" style={{ fontSize: '1.1rem' }}>
        {title}
      </h3>
      <p className="mig-muted">{summary}</p>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button type="button" className="mig-btn" onClick={onApprove}>
          Approve
        </button>
        <button type="button" className="mig-btn secondary" onClick={onReject}>
          Reject
        </button>
      </div>
    </div>
  )
}
