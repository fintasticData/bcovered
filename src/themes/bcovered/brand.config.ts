/**
 * Typed B Covered brand configuration for TS consumers and Ava context.
 * Keep in sync with tokens.css — HEX is source of truth.
 */

export const BCOVERED_BRAND = {
  version: '1.1',
  values: ['Active', 'Friendly', 'Accessible'] as const,
  colors: {
    primary: '#243665',
    accent: '#8BD8BD',
    white: '#FFFFFF',
    black: '#000000',
  },
  surfaces: {
    page: '#F5F6F7',
    card: '#FFFFFF',
    sidebar: '#243665',
    border: '#E2E5E9',
  },
  text: {
    primary: '#243665',
    body: '#252525',
    muted: '#6B7280',
    inverse: '#FFFFFF',
  },
  status: {
    success: '#15803D',
    info: '#2563EB',
    attention: '#D4A52C',
    error: '#B91C1C',
    inactive: '#6B7280',
    journeyBoundary: '#000000',
  },
  fonts: {
    body: 'Arial, Helvetica, sans-serif',
    heading: '"Arial Narrow", Arial, Helvetica, sans-serif',
  },
  typeScale: {
    marketingHeadline: { font: 'heading', size: '36px', weight: 700 },
    pageHeading: { font: 'heading', size: '26px', weight: 700 },
    sectionHeading: { font: 'heading', size: '18px', weight: 700 },
    widgetHeading: { font: 'body', size: '15px', weight: 700 },
    body: { font: 'body', size: '14px', weight: 400 },
    table: { font: 'body', size: '13px', weight: 400 },
    tableHeader: { font: 'body', size: '12px', weight: 700 },
    label: { font: 'body', size: '12px', weight: 400 },
    kpi: { font: 'heading', size: '28px', weight: 700 },
    button: { font: 'body', size: '13px', weight: 700 },
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
  },
  radii: {
    sm: 4,
    md: 6,
    lg: 8,
  },
  control: {
    inputHeight: 36,
    buttonHeight: 36,
    tableRowCompact: 34,
    tableRowDefault: 42,
  },
  logos: {
    landscape: '/brand/bcovered/logo-landscape.png',
    stacked: '/brand/bcovered/logo-stacked.png',
    symbol: '/brand/bcovered/logo-symbol.png',
    darkBackground: '/brand/bcovered/logo-dark-background.png',
    mintBackground: '/brand/bcovered/logo-mint-background.png',
    legacyFallback: '/branding/bcovered-logo.png',
  },
  approvedThemes: ['bcovered', 'bcovered_navy'] as const,
  docs: {
    designSystem: 'docs/brand/digital-design-system.md',
    extensions: 'docs/brand/brand-extension-register.md',
    previewRoute: '/broker/admin/design-system',
  },
} as const

export type BCoveredBrandConfig = typeof BCOVERED_BRAND
export type BCoveredApprovedTheme = (typeof BCOVERED_BRAND.approvedThemes)[number]

/** Compact JSON-friendly slice Ava can attach to workspace context. */
export function brandContextForAva() {
  return {
    brand: 'B Covered',
    version: BCOVERED_BRAND.version,
    values: [...BCOVERED_BRAND.values],
    colors: { ...BCOVERED_BRAND.colors },
    status: { ...BCOVERED_BRAND.status },
    fonts: { ...BCOVERED_BRAND.fonts },
    logos: { ...BCOVERED_BRAND.logos },
    approvedThemes: [...BCOVERED_BRAND.approvedThemes],
    rule: 'Use registered Surface components and B Covered tokens only. Do not invent colours or recreate the logo.',
  }
}
