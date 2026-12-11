import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { actionHref, getAiHelper } from './registry'
import { statusChipLabel } from './stateFromJobs'
import { AgentCharacter } from './AgentCharacter'
import type { AgentActivitySummary, AiHelperKey } from './types'
import './aiHelpers.css'

const STORAGE_KEY = 'bcovered.ai-helpers.team-open'
const DOUBLE_MS = 320

function readOpenPref(defaultOpen: boolean): boolean {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === null) return defaultOpen
    return v === '1'
  } catch {
    return defaultOpen
  }
}

export function AgentTeamView({
  activities,
  title = 'Meet your AI team',
  subtitle = 'Tap for info · double-tap to open. Hide anytime — they pop back from the dock.',
  defaultOpen = true,
  collapsible = true,
}: {
  activities: AgentActivitySummary[]
  title?: string
  subtitle?: string
  defaultOpen?: boolean
  collapsible?: boolean
}) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(() => readOpenPref(defaultOpen))
  const [peekKey, setPeekKey] = useState<AiHelperKey | null>(null)
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastKey = useRef<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, open ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [open])

  useEffect(() => {
    const onPop = () => setOpen(true)
    window.addEventListener('ai-helpers:pop', onPop)
    return () => {
      window.removeEventListener('ai-helpers:pop', onPop)
      if (clickTimer.current) clearTimeout(clickTimer.current)
    }
  }, [])

  const openCharacter = useCallback(
    (key: AiHelperKey, activity?: AgentActivitySummary) => {
      setPeekKey(null)
      navigate(activity?.deepLink || `/migration/app/ai-helpers/${key}`)
    },
    [navigate],
  )

  const onCardActivate = useCallback(
    (key: AiHelperKey, activity: AgentActivitySummary) => {
      if (clickTimer.current && lastKey.current === key) {
        clearTimeout(clickTimer.current)
        clickTimer.current = null
        lastKey.current = null
        openCharacter(key, activity)
        return
      }
      lastKey.current = key
      if (clickTimer.current) clearTimeout(clickTimer.current)
      clickTimer.current = setTimeout(() => {
        clickTimer.current = null
        lastKey.current = null
        setPeekKey(key)
      }, DOUBLE_MS)
    },
    [openCharacter],
  )

  const peek = peekKey ? activities.find((a) => a.characterKey === peekKey) : null
  const peekHelper = peekKey ? getAiHelper(peekKey) : null

  if (!open && collapsible) {
    return (
      <div className="ai-helper-dock" role="region" aria-label="AI helpers dock">
        <button type="button" className="ai-helper-dock-pop" onClick={() => setOpen(true)}>
          <span className="ai-helper-dock-faces" aria-hidden>
            {activities.slice(0, 5).map((a) => (
              <AgentCharacter key={a.characterKey} agentId={a.characterKey} state={a.state} size="xs" animated={false} />
            ))}
          </span>
          <span className="ai-helper-dock-label">
            AI helpers
            <ChevronUp className="h-3.5 w-3.5" aria-hidden />
          </span>
        </button>
        <p className="ai-helper-hint">Pop out to see who’s working</p>
      </div>
    )
  }

  return (
    <section className={`ai-helper-team${open ? ' is-open' : ''}`} aria-label={title}>
      <div className="ai-helper-team-head">
        <div>
          <h2>{title}</h2>
          {subtitle ? <p className="mig-muted ai-helper-sub">{subtitle}</p> : null}
        </div>
        {collapsible ? (
          <button type="button" className="ai-helper-hide" onClick={() => setOpen(false)} aria-label="Hide AI helpers">
            Hide
            <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      <div className="ai-helper-team-grid">
        {activities.map((a) => {
          const helper = getAiHelper(a.characterKey)
          if (!helper) return null
          const selected = peekKey === helper.key
          return (
            <button
              key={helper.key}
              type="button"
              className={`ai-helper-card${selected ? ' is-peek' : ''}`}
              onClick={() => onCardActivate(helper.key, a)}
              onDoubleClick={(e) => {
                e.preventDefault()
                if (clickTimer.current) clearTimeout(clickTimer.current)
                clickTimer.current = null
                openCharacter(helper.key, a)
              }}
              aria-expanded={selected}
              aria-label={`${helper.displayName}. Tap for info, double-tap to open.`}
            >
              <div className="ai-helper-card-top">
                <AgentCharacter agentId={helper.key} state={a.state} size="md" animated showStatus={false} />
                <div>
                  <h3>{helper.displayName}</h3>
                  <p className="role">{helper.roleLabel}</p>
                </div>
              </div>
              <p className="headline">
                {a.headline}
                {a.progressLabel ? ` · ${a.progressLabel}` : ''}
              </p>
              <span className="chip">{statusChipLabel(a.state)}</span>
            </button>
          )
        })}
      </div>

      {peek && peekHelper ? (
        <div className="ai-helper-peek" role="dialog" aria-label={`${peekHelper.displayName} info`}>
          <div className="ai-helper-peek-top">
            <AgentCharacter agentId={peekHelper.key} state={peek.state} size="lg" animated showStatus />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3>{peekHelper.displayName}</h3>
              <p className="role">
                {peekHelper.roleLabel} · {peekHelper.personality}
              </p>
              <p className="headline">{peek.headline}</p>
              <p className="role" style={{ marginTop: 4 }}>
                {peekHelper.tagline}
              </p>
            </div>
            <button type="button" className="ai-helper-peek-close" aria-label="Close" onClick={() => setPeekKey(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="ai-helper-hint" style={{ margin: '0 0 8px' }}>
            Suggested actions · double-tap the card to open fully
          </p>
          <div className="ai-helper-actions">
            {peekHelper.suggestedActions.map((action) => (
              <Link key={action.label} to={actionHref(action)} className="ai-helper-action" onClick={() => setPeekKey(null)}>
                {action.label}
              </Link>
            ))}
            <button
              type="button"
              className="ai-helper-action primary"
              onClick={() => openCharacter(peekHelper.key, peek)}
            >
              Open {peekHelper.displayName}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
