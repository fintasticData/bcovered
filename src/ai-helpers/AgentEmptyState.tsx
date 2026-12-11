import { Link } from 'react-router-dom'
import { AgentCharacter } from './AgentCharacter'
import type { AgentState, AiHelperKey } from './types'
import './aiHelpers.css'

export function AgentEmptyState({
  agentId = 'ava',
  state = 'helping',
  title,
  body,
  actionTo,
  actionLabel,
}: {
  agentId?: AiHelperKey
  state?: AgentState
  title: string
  body: string
  actionTo?: string
  actionLabel?: string
}) {
  return (
    <div className="ai-helper-empty" role="status">
      <AgentCharacter agentId={agentId} state={state} size="lg" animated showName />
      <div className="copy">
        <h3>{title}</h3>
        <p>{body}</p>
        {actionTo && actionLabel ? (
          <Link
            to={actionTo}
            style={{
              display: 'inline-block',
              marginTop: 8,
              fontWeight: 700,
              fontSize: 13,
              color: 'var(--brand-primary, #243665)',
            }}
          >
            {actionLabel}
          </Link>
        ) : null}
      </div>
    </div>
  )
}
