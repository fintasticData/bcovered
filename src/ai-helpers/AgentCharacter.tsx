import { useState } from 'react'
import { cn } from '@/lib/utils'
import { characterAssetUrl, getAiHelper, AGENT_STATE_LABEL, type CharacterAssetExt } from './registry'
import type { AgentCharacterProps, AgentState } from './types'
import './aiHelpers.css'

const EXT_FALLBACK: CharacterAssetExt[] = ['jpg', 'webp', 'svg']

export function AgentCharacter({
  agentId,
  state = 'idle',
  size = 'md',
  variant = 'avatar',
  animated = true,
  showName = false,
  showStatus = false,
  message,
  className,
  onClick,
}: AgentCharacterProps) {
  const helper = getAiHelper(agentId)
  const [extIndex, setExtIndex] = useState(0)
  const ext = EXT_FALLBACK[Math.min(extIndex, EXT_FALLBACK.length - 1)]

  if (!helper) {
    return (
      <span className={cn('ai-helper-char', className)} data-size={size} title={String(agentId)}>
        <span className="ai-helper-figure" style={{ background: '#e2e5e9' }} />
      </span>
    )
  }

  const src = characterAssetUrl(helper, state as AgentState, variant === 'full-body' ? 'full-body' : 'avatar', ext)
  const label = `${helper.displayName}: ${AGENT_STATE_LABEL[state as AgentState] ?? state}`
  const body = (
    <>
      <span className="ai-helper-figure">
        <img
          src={src}
          alt=""
          onError={() => {
            if (extIndex < EXT_FALLBACK.length - 1) setExtIndex((i) => i + 1)
          }}
        />
        {variant !== 'full-body' ? <span className="ai-helper-dot" aria-hidden /> : null}
      </span>
      {showName ? <span className="ai-helper-name">{helper.displayName}</span> : null}
      {showStatus ? <span className="ai-helper-status">{AGENT_STATE_LABEL[state as AgentState]}</span> : null}
      {message ? <span className="ai-helper-bubble">{message}</span> : null}
    </>
  )

  const common = {
    className: cn('ai-helper-char', className),
    'data-size': size,
    'data-state': state,
    'data-variant': variant,
    'data-animated': animated ? 'true' : 'false',
    style: { ['--aih-accent' as string]: helper.accent },
    'aria-label': label,
  } as const

  if (onClick) {
    return (
      <button type="button" {...common} data-clickable="true" onClick={onClick}>
        {body}
      </button>
    )
  }

  return (
    <div {...common} data-clickable="false">
      {body}
    </div>
  )
}
