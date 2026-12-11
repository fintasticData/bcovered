import type { AgentState, AiHelperCharacter, AiHelperKey } from './types'

/** Canonical cast — extensible; do not hardcode names in screens. */
export const AI_HELPERS: Record<AiHelperKey, AiHelperCharacter> = {
  ava: {
    key: 'ava',
    displayName: 'Ava',
    roleLabel: 'Main copilot',
    personality: 'Confident, caring, resourceful',
    genderPresentation: 'feminine',
    capabilityTags: ['orchestrator', 'intake', 'linking', 'concierge', 'guidance'],
    jobHints: ['ava.', 'copilot', 'intake', 'surface'],
    accent: '#8BD8BD',
    assetBasePath: '/ai-helpers/ava',
    sortOrder: 10,
    isOrchestrator: true,
    tagline: 'Your main copilot — routes work and keeps you moving.',
    suggestedActions: [
      { label: 'Ask Ava', to: '/migration/app/ava' },
      { label: 'Add a vehicle', to: '/migration/app/ava', prompt: 'Add a vehicle Mercedes Benz C180' },
      { label: 'Quote counts', to: '/migration/app/ava', prompt: 'Quote counts' },
    ],
  },
  russ: {
    key: 'russ',
    displayName: 'Russ',
    roleLabel: 'Research & knowledge',
    personality: 'Relaxed, wise, thoughtful',
    genderPresentation: 'masculine',
    capabilityTags: ['research', 'quotes', 'commercial', 'knowledge'],
    jobHints: ['russ', 'research', 'quote', 'commercial', 'risk'],
    accent: '#243665',
    assetBasePath: '/ai-helpers/russ',
    sortOrder: 20,
    isOrchestrator: false,
    tagline: 'Digs into cover, markets and knowledge when you need depth.',
    suggestedActions: [
      { label: 'Ask Ava about cover', to: '/migration/app/ava', prompt: 'What cover gaps should I review?' },
      { label: 'Open quotes', to: '/migration/app/process-board' },
    ],
  },
  tino: {
    key: 'tino',
    displayName: 'Tino',
    roleLabel: 'Creative assistant',
    personality: 'Energetic, playful, artistic',
    genderPresentation: 'masculine',
    capabilityTags: ['creative', 'media', 'content', 'brand'],
    jobHints: ['creative', 'media', 'brand', 'content', 'tino'],
    accent: '#8BD8BD',
    assetBasePath: '/ai-helpers/tino',
    sortOrder: 50,
    isOrchestrator: false,
    tagline: 'Helps with creative drafts, media and expressive content.',
    suggestedActions: [
      { label: 'Draft a tip', to: '/migration/app/ava', prompt: 'Help me draft a short customer tip about renewals' },
      { label: 'Brand design system', to: '/broker/admin/design-system' },
    ],
  },
  jbhai: {
    key: 'jbhai',
    displayName: 'JBhai',
    roleLabel: 'Marketing & leads',
    personality: 'Street-smart, outgoing, cheeky',
    genderPresentation: 'masculine',
    capabilityTags: ['leads', 'prospects', 'growth', 'marketing'],
    jobHints: ['lead', 'prospect', 'growth', 'discover', 'fleet'],
    accent: '#243665',
    assetBasePath: '/ai-helpers/jbhai',
    sortOrder: 30,
    isOrchestrator: false,
    tagline: 'Finds and qualifies prospects when the book needs pipeline.',
    suggestedActions: [
      {
        label: '10 fleet leads',
        to: '/migration/app/ava',
        prompt: 'Get me 10 fleet insurance leads in Cape Town',
      },
      { label: 'Lead intelligence', to: '/ava-leads' },
    ],
  },
  dino: {
    key: 'dino',
    displayName: 'Dino',
    roleLabel: 'Jobs & processes',
    personality: 'Organised, enthusiastic, dependable',
    genderPresentation: 'masculine',
    capabilityTags: ['jobs', 'bulk', 'processes', 'approvals'],
    jobHints: ['bulk', 'process', 'automation', 'job', 'qualify', 'collection'],
    accent: '#243665',
    assetBasePath: '/ai-helpers/dino',
    sortOrder: 40,
    isOrchestrator: false,
    tagline: 'Watches bulk work, checklists and process progress.',
    suggestedActions: [
      { label: 'Job monitor', to: '/migration/app/processes' },
      { label: 'Process board', to: '/migration/app/process-board' },
      { label: 'Collections', to: '/migration/app/collections' },
    ],
  },
}

export function actionHref(action: { to: string; prompt?: string }): string {
  if (!action.prompt) return action.to
  const sep = action.to.includes('?') ? '&' : '?'
  return `${action.to}${sep}prompt=${encodeURIComponent(action.prompt)}`
}

export const AI_HELPER_LIST: AiHelperCharacter[] = Object.values(AI_HELPERS).sort(
  (a, b) => a.sortOrder - b.sortOrder,
)

export function getAiHelper(key: string | undefined | null): AiHelperCharacter | null {
  if (!key) return null
  const k = key.toLowerCase() as AiHelperKey
  return AI_HELPERS[k] ?? null
}

export function resolveHelperForJobType(jobType: string | undefined | null): AiHelperKey {
  const t = (jobType ?? '').toLowerCase()
  if (!t) return 'ava'
  for (const helper of AI_HELPER_LIST) {
    if (helper.key === 'ava') continue
    if (helper.jobHints.some((h) => t.includes(h))) return helper.key
  }
  return 'ava'
}

export const AGENT_STATE_LABEL: Record<AgentState, string> = {
  idle: 'Chilling',
  sleeping: 'Sleeping',
  waking: 'Waking up',
  thinking: 'Thinking',
  researching: 'Investigating',
  working: 'Working',
  waiting_approval: 'Needs you',
  celebrating: 'Celebrating',
  helping: 'Helping',
  confused: 'Confused',
  collaborating: 'Collaborating',
  fixing: 'Fixing',
  error: 'Needs help',
  offline: 'Offline',
}

/** Map operational state → pose filename (without extension). */
export function poseForState(state: AgentState): string {
  if (state === 'idle' || state === 'offline') return 'idle'
  if (state === 'sleeping') return 'sleeping'
  if (state === 'thinking' || state === 'confused') return 'thinking'
  if (state === 'researching') return 'researching'
  if (state === 'working' || state === 'waking' || state === 'collaborating' || state === 'fixing') return 'working'
  if (state === 'waiting_approval') return 'waiting'
  if (state === 'celebrating') return 'celebrating'
  if (state === 'helping') return 'helping'
  if (state === 'error') return 'confused'
  return 'idle'
}

export type CharacterAssetExt = 'jpg' | 'webp' | 'svg'

/**
 * Prefer illustrated JPG/WebP; SVG silhouettes remain as final fallback.
 * Callers should onError step through jpg → webp → svg.
 */
export function characterAssetUrl(
  helper: AiHelperCharacter,
  state: AgentState,
  variant: 'avatar' | 'full-body' = 'avatar',
  ext: CharacterAssetExt = 'jpg',
): string {
  const pose = poseForState(state)
  const file = variant === 'avatar' && pose === 'idle' ? 'avatar' : pose
  return `${helper.assetBasePath}/${file}.${ext}`
}

export const TEAM_POSTER_URL = '/ai-helpers/shared/team-poster.jpg'
