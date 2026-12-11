/** Presentation states for AI helper characters — derived from real jobs/approvals. */
export type AgentState =
  | 'idle'
  | 'sleeping'
  | 'waking'
  | 'thinking'
  | 'researching'
  | 'working'
  | 'waiting_approval'
  | 'celebrating'
  | 'helping'
  | 'confused'
  | 'collaborating'
  | 'fixing'
  | 'error'
  | 'offline'

export type AgentCharacterSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type AgentCharacterVariant = 'avatar' | 'full-body' | 'presence'

export type AiHelperKey = 'ava' | 'russ' | 'tino' | 'jbhai' | 'dino'

export type AiHelperGenderPresentation = 'feminine' | 'masculine' | 'neutral'

export type AiHelperSuggestedAction = {
  label: string
  /** Navigate here, or use as Ava chat prompt via /migration/app/ava?prompt= */
  to: string
  /** When set, opens Ava with this starter utterance. */
  prompt?: string
}

export interface AiHelperCharacter {
  key: AiHelperKey
  displayName: string
  roleLabel: string
  personality: string
  genderPresentation: AiHelperGenderPresentation
  /** Capability / job domains this face represents (not permissions). */
  capabilityTags: string[]
  /** Job type substrings that map activity to this helper. */
  jobHints: string[]
  accent: string
  assetBasePath: string
  sortOrder: number
  isOrchestrator: boolean
  /** Human-facing one-liner for Meet Your Team. */
  tagline: string
  suggestedActions: AiHelperSuggestedAction[]
}

export interface AgentActivitySummary {
  characterKey: AiHelperKey
  state: AgentState
  headline: string
  detail?: string
  progressLabel?: string
  jobIds: string[]
  approvalCount: number
  deepLink?: string
}

export interface AgentCharacterProps {
  agentId: AiHelperKey | string
  state?: AgentState
  size?: AgentCharacterSize
  variant?: AgentCharacterVariant
  animated?: boolean
  showName?: boolean
  showStatus?: boolean
  message?: string
  className?: string
  onClick?: () => void
}
