import { AgentCharacter } from './AgentCharacter'
import type { AgentActivitySummary, AiHelperKey } from './types'
import './aiHelpers.css'

const STORAGE_KEY = 'bcovered.ai-helpers.team-open'

export function AgentPresence({
  activities,
  keys,
  onPopOut,
}: {
  activities: AgentActivitySummary[]
  keys?: AiHelperKey[]
  /** Prefer popping the team strip rather than navigating away. */
  onPopOut?: () => void
}) {
  const list = keys?.length
    ? activities.filter((a) => keys.includes(a.characterKey))
    : activities.filter((a) => a.state !== 'idle' && a.state !== 'sleeping' && a.state !== 'offline').slice(0, 4)

  const show = list.length > 0 ? list : activities.filter((a) => a.characterKey === 'ava').slice(0, 1)

  function pop() {
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* ignore */
    }
    onPopOut?.()
    window.dispatchEvent(new CustomEvent('ai-helpers:pop'))
  }

  return (
    <button type="button" className="ai-helper-presence" aria-label="Show AI helpers" onClick={pop}>
      {show.map((a) => (
        <AgentCharacter key={a.characterKey} agentId={a.characterKey} state={a.state} size="xs" animated={false} />
      ))}
    </button>
  )
}
