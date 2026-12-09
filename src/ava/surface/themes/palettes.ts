/** Centralised Surface / Amazenga design tokens — never hardcode colours in components. */

export type SurfacePaletteId =
  | 'bcovered'
  | 'bcovered_navy'
  | 'executive'
  | 'graphite'
  | 'forest'
  | 'sandstone'
  | 'midnight'
  | 'monochrome'
  | 'amazenga_zen'
  | 'forest_gold'
  | 'african_earth'
  | 'ivory'
  | 'clean_light'
  | 'high_contrast'
  | 'sakura'

export type SurfaceDensity = 'zen' | 'spacious' | 'balanced' | 'compact' | 'power' | 'comfort'
export type SurfaceWidth = 'focused' | 'full'

export type SurfaceLayoutMode =
  | 'conversation'
  | 'split'
  | 'grid'
  | 'executive'
  | 'focus'
  | 'canvas'
  | 'zen'
  | 'operations'
  | 'auto'

export interface SurfaceTokens {
  bg: string
  bgElevated: string
  bgMuted: string
  text: string
  textMuted: string
  border: string
  accent: string
  accentText: string
  danger: string
  success: string
  warning: string
  navBg: string
  navText: string
  composerBg: string
  kpiBg: string
}

const base = {
  danger: '#b42318',
  success: '#0f766e',
  warning: '#b54708',
} as const

export const SURFACE_PALETTES: Record<SurfacePaletteId, { label: string; tokens: SurfaceTokens }> = {
  /** Official B Covered CI — default branded theme (accent = primary CTA Cello; Vista used on soft surfaces) */
  bcovered: {
    label: 'B Covered',
    tokens: {
      bg: '#F5F6F7',
      bgElevated: '#ffffff',
      bgMuted: '#e8f7f1',
      text: '#252525',
      textMuted: '#6B7280',
      border: 'rgba(36, 54, 101, 0.14)',
      accent: '#243665',
      accentText: '#FFFFFF',
      danger: '#B91C1C',
      success: '#15803D',
      warning: '#D4A52C',
      navBg: '#243665',
      navText: '#FFFFFF',
      composerBg: '#ffffff',
      kpiBg: '#e8f7f1',
    },
  },
  /** Approved navy-focused presentation */
  bcovered_navy: {
    label: 'B Covered Navy',
    tokens: {
      bg: '#1a2748',
      bgElevated: '#243665',
      bgMuted: '#15203a',
      text: '#F5F6F7',
      textMuted: '#a9b8d6',
      border: 'rgba(139, 216, 189, 0.28)',
      accent: '#8BD8BD',
      accentText: '#243665',
      danger: '#f97066',
      success: '#47cd89',
      warning: '#D4A52C',
      navBg: '#0c1426',
      navText: '#FFFFFF',
      composerBg: '#243665',
      kpiBg: '#1a2748',
    },
  },
  executive: {
    label: 'Executive',
    tokens: {
      bg: '#f4f6f5',
      bgElevated: '#ffffff',
      bgMuted: '#e8eeec',
      text: '#15201e',
      textMuted: '#5a6b67',
      border: 'rgba(21, 32, 30, 0.1)',
      accent: '#c45c26',
      accentText: '#ffffff',
      ...base,
      navBg: '#1a2b2c',
      navText: '#f5f7f6',
      composerBg: '#ffffff',
      kpiBg: '#ffffff',
    },
  },
  graphite: {
    label: 'Graphite',
    tokens: {
      bg: '#eef0f2',
      bgElevated: '#ffffff',
      bgMuted: '#e2e5e9',
      text: '#1c2228',
      textMuted: '#5c6770',
      border: 'rgba(28, 34, 40, 0.12)',
      accent: '#3d4f5f',
      accentText: '#ffffff',
      ...base,
      navBg: '#1c2228',
      navText: '#eef0f2',
      composerBg: '#ffffff',
      kpiBg: '#f7f8fa',
    },
  },
  forest: {
    label: 'Forest',
    tokens: {
      bg: '#eef4f0',
      bgElevated: '#ffffff',
      bgMuted: '#dfeae3',
      text: '#14241c',
      textMuted: '#4d6356',
      border: 'rgba(20, 36, 28, 0.1)',
      accent: '#2f6b4f',
      accentText: '#ffffff',
      ...base,
      navBg: '#163028',
      navText: '#eef4f0',
      composerBg: '#ffffff',
      kpiBg: '#f5faf7',
    },
  },
  sandstone: {
    label: 'Sandstone',
    tokens: {
      bg: '#f6f1ea',
      bgElevated: '#fffcf8',
      bgMuted: '#ebe3d8',
      text: '#2a2218',
      textMuted: '#6b5e4e',
      border: 'rgba(42, 34, 24, 0.1)',
      accent: '#9a6b3f',
      accentText: '#ffffff',
      ...base,
      navBg: '#2a2218',
      navText: '#f6f1ea',
      composerBg: '#fffcf8',
      kpiBg: '#faf6f0',
    },
  },
  midnight: {
    label: 'Midnight',
    tokens: {
      bg: '#12151c',
      bgElevated: '#1a1f2a',
      bgMuted: '#232937',
      text: '#e8ecf4',
      textMuted: '#9aa3b5',
      border: 'rgba(232, 236, 244, 0.12)',
      accent: '#6b8cae',
      accentText: '#0d1118',
      danger: '#f97066',
      success: '#47cd89',
      warning: '#fdb022',
      navBg: '#0d1118',
      navText: '#e8ecf4',
      composerBg: '#1a1f2a',
      kpiBg: '#1e2430',
    },
  },
  monochrome: {
    label: 'Monochrome',
    tokens: {
      bg: '#f5f5f5',
      bgElevated: '#ffffff',
      bgMuted: '#ebebeb',
      text: '#111111',
      textMuted: '#666666',
      border: 'rgba(0, 0, 0, 0.12)',
      accent: '#111111',
      accentText: '#ffffff',
      danger: '#111111',
      success: '#333333',
      warning: '#555555',
      navBg: '#111111',
      navText: '#f5f5f5',
      composerBg: '#ffffff',
      kpiBg: '#fafafa',
    },
  },
  amazenga_zen: {
    label: 'Amazenga Zen',
    tokens: {
      bg: '#f7f8f6',
      bgElevated: '#ffffff',
      bgMuted: '#ecefe9',
      text: '#1b2420',
      textMuted: '#5f6d66',
      border: 'rgba(27, 36, 32, 0.1)',
      accent: '#3d6b5a',
      accentText: '#ffffff',
      ...base,
      navBg: '#1e2f2a',
      navText: '#f3f6f4',
      composerBg: '#ffffff',
      kpiBg: '#f9faf8',
    },
  },
  forest_gold: {
    label: 'Forest and Gold',
    tokens: {
      bg: '#f3f6f1',
      bgElevated: '#ffffff',
      bgMuted: '#e4ebe0',
      text: '#1a281c',
      textMuted: '#556355',
      border: 'rgba(26, 40, 28, 0.1)',
      accent: '#b08d3a',
      accentText: '#1a281c',
      ...base,
      navBg: '#1c3324',
      navText: '#f3f6f1',
      composerBg: '#ffffff',
      kpiBg: '#f8faf5',
    },
  },
  african_earth: {
    label: 'African Earth',
    tokens: {
      bg: '#f5efe8',
      bgElevated: '#fffdfb',
      bgMuted: '#ebe1d4',
      text: '#2c2118',
      textMuted: '#6e5c4a',
      border: 'rgba(44, 33, 24, 0.12)',
      accent: '#a35b2a',
      accentText: '#ffffff',
      ...base,
      navBg: '#2c2118',
      navText: '#f5efe8',
      composerBg: '#fffdfb',
      kpiBg: '#faf5ef',
    },
  },
  ivory: {
    label: 'Ivory',
    tokens: {
      bg: '#faf8f4',
      bgElevated: '#ffffff',
      bgMuted: '#efebe3',
      text: '#2a2722',
      textMuted: '#6a645a',
      border: 'rgba(42, 39, 34, 0.1)',
      accent: '#6a7c6e',
      accentText: '#ffffff',
      ...base,
      navBg: '#2a2722',
      navText: '#faf8f4',
      composerBg: '#ffffff',
      kpiBg: '#fcfbf8',
    },
  },
  clean_light: {
    label: 'Clean Light',
    tokens: {
      bg: '#f8fafc',
      bgElevated: '#ffffff',
      bgMuted: '#eef2f6',
      text: '#0f172a',
      textMuted: '#64748b',
      border: 'rgba(15, 23, 42, 0.1)',
      accent: '#0f766e',
      accentText: '#ffffff',
      ...base,
      navBg: '#0f172a',
      navText: '#f8fafc',
      composerBg: '#ffffff',
      kpiBg: '#ffffff',
    },
  },
  high_contrast: {
    label: 'High Contrast',
    tokens: {
      bg: '#ffffff',
      bgElevated: '#ffffff',
      bgMuted: '#f0f0f0',
      text: '#000000',
      textMuted: '#222222',
      border: 'rgba(0, 0, 0, 0.35)',
      accent: '#000000',
      accentText: '#ffffff',
      danger: '#9b0000',
      success: '#005a00',
      warning: '#7a4d00',
      navBg: '#000000',
      navText: '#ffffff',
      composerBg: '#ffffff',
      kpiBg: '#ffffff',
    },
  },
  /** Non-brand experiment — not official B Covered CI */
  sakura: {
    label: 'Sakura (experiment)',
    tokens: {
      bg: '#F5F7FB',
      bgElevated: '#ffffff',
      bgMuted: '#f3e4e7',
      text: '#12355F',
      textMuted: '#4a6280',
      border: 'rgba(18, 53, 95, 0.14)',
      accent: '#871838',
      accentText: '#F5F7FB',
      danger: '#871838',
      success: '#88C59F',
      warning: '#b86b78',
      navBg: '#12355F',
      navText: '#F5F7FB',
      composerBg: '#ffffff',
      kpiBg: '#EBBABF',
    },
  },
}

/** Themes allowed on branded B Covered chrome */
export const BCOVERED_BRAND_PALETTES: SurfacePaletteId[] = ['bcovered', 'bcovered_navy']

export const AMAZENGA_LAYOUTS: Array<{ id: SurfaceLayoutMode; label: string; blurb: string }> = [
  { id: 'conversation', label: 'Conversation', blurb: 'Chat-first workspace' },
  { id: 'split', label: 'Split', blurb: 'Conversation beside work' },
  { id: 'operations', label: 'Operations', blurb: 'Dense grids and tools' },
  { id: 'grid', label: 'Grid', blurb: 'Multi-panel scan' },
  { id: 'executive', label: 'Executive', blurb: 'KPIs and intelligence' },
  { id: 'canvas', label: 'Canvas', blurb: 'Modular arrangement' },
  { id: 'focus', label: 'Focus', blurb: 'One primary task' },
  { id: 'zen', label: 'Zen', blurb: 'Calm progressive clarity' },
  { id: 'auto', label: 'Auto', blurb: 'Ava proposes a layout' },
]

export const AMAZENGA_DENSITIES: SurfaceDensity[] = ['zen', 'spacious', 'balanced', 'compact', 'power']

export function tokensToCssVars(tokens: SurfaceTokens): Record<string, string> {
  return {
    '--sf-bg': tokens.bg,
    '--sf-bg-elevated': tokens.bgElevated,
    '--sf-bg-muted': tokens.bgMuted,
    '--sf-text': tokens.text,
    '--sf-text-muted': tokens.textMuted,
    '--sf-border': tokens.border,
    '--sf-accent': tokens.accent,
    '--sf-accent-text': tokens.accentText,
    '--sf-danger': tokens.danger,
    '--sf-success': tokens.success,
    '--sf-warning': tokens.warning,
    '--sf-nav-bg': tokens.navBg,
    '--sf-nav-text': tokens.navText,
    '--sf-composer-bg': tokens.composerBg,
    '--sf-kpi-bg': tokens.kpiBg,
  }
}

/** Map legacy comfort → balanced for Amazenga density ladder. */
export function normalizeDensity(d: SurfaceDensity): Exclude<SurfaceDensity, 'comfort'> {
  if (d === 'comfort') return 'balanced'
  return d
}
