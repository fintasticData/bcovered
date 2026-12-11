import { Link, useParams } from 'react-router-dom'
import {
  actionHref,
  getAiHelper,
  AI_HELPER_LIST,
  AgentCharacter,
  AgentTeamView,
  useAiHelperActivity,
} from '@/ai-helpers'

export default function AiHelpersClubPage() {
  const { characterKey } = useParams<{ characterKey?: string }>()
  const activity = useAiHelperActivity()
  const rows = activity.data ?? []
  const selected = characterKey ? getAiHelper(characterKey) : null
  const selectedActivity = selected ? rows.find((r) => r.characterKey === selected.key) : null

  if (selected) {
    return (
      <div>
        <p className="mig-muted" style={{ marginBottom: 8 }}>
          <Link to="/migration/app/ai-helpers" style={{ color: 'var(--brand-primary,#243665)', fontWeight: 600 }}>
            ← AI Helpers Club
          </Link>
        </p>
        <div className="mig-card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <AgentCharacter
            agentId={selected.key}
            state={selectedActivity?.state ?? 'idle'}
            size="xl"
            variant="full-body"
            animated
            showStatus
          />
          <div style={{ flex: 1, minWidth: 200 }}>
            <h1 className="mig-heading" style={{ marginTop: 0 }}>
              {selected.displayName}
            </h1>
            <p className="mig-muted" style={{ marginTop: 0 }}>
              {selected.roleLabel} · {selected.personality}
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.45 }}>{selected.tagline}</p>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--brand-primary,#243665)' }}>
              {selectedActivity?.headline ?? 'Available'}
              {selectedActivity?.progressLabel ? ` · ${selectedActivity.progressLabel}` : ''}
            </p>
            {selectedActivity?.detail ? <p className="mig-muted">{selectedActivity.detail}</p> : null}
            <p className="mig-section-label" style={{ marginTop: 12 }}>
              Suggested actions
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {selected.suggestedActions.map((action) => (
                <Link key={action.label} to={actionHref(action)} className="mig-chip">
                  {action.label}
                </Link>
              ))}
              {selectedActivity?.deepLink ? (
                <Link to={selectedActivity.deepLink} className="mig-chip">
                  Open current work
                </Link>
              ) : null}
            </div>
            <p className="mig-muted" style={{ marginTop: 16, fontSize: 12 }}>
              Characters are a presentation layer. Ava remains the main point of contact; specialists reflect
              capabilities and jobs — not separate chatbots.
            </p>
            <p className="mig-section-label" style={{ marginTop: 16 }}>
              Capability focus
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {selected.capabilityTags.map((t) => (
                <span key={t} className="mig-demo-pill" style={{ fontSize: 11 }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p className="mig-section-label" style={{ marginTop: 20 }}>
          Whole team
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {AI_HELPER_LIST.map((h) => (
            <Link key={h.key} to={`/migration/app/ai-helpers/${h.key}`} style={{ textDecoration: 'none' }}>
              <AgentCharacter
                agentId={h.key}
                state={rows.find((r) => r.characterKey === h.key)?.state ?? 'idle'}
                size="sm"
                showName
                animated={false}
              />
            </Link>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div>
      <p className="mig-muted" style={{ marginBottom: 4 }}>
        <Link to="/migration/app/my-day" style={{ color: 'var(--brand-primary,#243665)', fontWeight: 600 }}>
          ← My Day
        </Link>
      </p>
      {activity.isLoading ? (
        <p className="mig-muted">Loading team activity…</p>
      ) : (
        <AgentTeamView activities={rows} />
      )}
      <p className="mig-muted" style={{ marginTop: 16, fontSize: 12 }}>
        Playful personalities. Serious capabilities. Ask Ava to delegate — you don’t need to pick a specialist.
      </p>
      <Link to="/migration/app/ava" className="mig-ask-ava" style={{ marginTop: 12 }}>
        <strong>Ask Ava</strong>
        <span>She’s the orchestrator for Russ, JBhai, Dino, Tino and the rest of the club.</span>
      </Link>
    </div>
  )
}
