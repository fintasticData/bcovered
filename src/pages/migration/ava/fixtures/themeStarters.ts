import type { AppearanceTheme, ThemeRoles } from '../types'

type Starter = Omit<AppearanceTheme, 'id' | 'created_at' | 'updated_at' | 'owner_user_id' | 'revision' | 'archived_at'> & {
  starter_key: string
}

function rolesFrom(_swatches: string[], map: Partial<ThemeRoles> & Pick<ThemeRoles, 'background' | 'text' | 'accent'>): ThemeRoles {
  return {
    background: map.background,
    surface: map.surface ?? '#FFFFFF',
    text: map.text,
    accent: map.accent,
    textOnAccent: map.textOnAccent ?? '#FFFFFF',
  }
}

/** Five built-in starters. Re-seed must preserve existing IDs via starter_key. */
export const THEME_STARTERS: Starter[] = [
  {
    scope: 'built_in',
    name: 'Girly',
    swatches: ['#FFF4F8', '#F2BECF', '#95375E', '#38202D'],
    roles: rolesFrom(['#FFF4F8', '#F2BECF', '#95375E', '#38202D'], {
      background: '#FFF4F8',
      surface: '#FFFFFF',
      text: '#38202D',
      accent: '#95375E',
      textOnAccent: '#FFF4F8',
    }),
    styleTags: ['soft', 'personal'],
    bestFor: ['Personal workspace', 'Client presentation'],
    starter_key: 'girly',
  },
  {
    scope: 'built_in',
    name: 'Executive',
    swatches: ['#FCFAF4', '#D5D4CD', '#25585A', '#9B7740', '#20282A'],
    roles: rolesFrom(['#FCFAF4', '#D5D4CD', '#25585A', '#9B7740', '#20282A'], {
      background: '#FCFAF4',
      surface: '#FFFFFF',
      text: '#20282A',
      accent: '#25585A',
      textOnAccent: '#FCFAF4',
    }),
    styleTags: ['formal', 'muted'],
    bestFor: ['Review meeting', 'Management report'],
    starter_key: 'executive',
  },
  {
    scope: 'built_in',
    name: 'Teen',
    swatches: ['#F7F4FF', '#D8CCFF', '#663CB0', '#16867F', '#27223B'],
    roles: rolesFrom(['#F7F4FF', '#D8CCFF', '#663CB0', '#16867F', '#27223B'], {
      background: '#F7F4FF',
      surface: '#FFFFFF',
      text: '#27223B',
      accent: '#663CB0',
      textOnAccent: '#FFFFFF',
    }),
    styleTags: ['bold', 'mobile'],
    bestFor: ['Bold highlights', 'Mobile view'],
    starter_key: 'teen',
  },
  {
    scope: 'built_in',
    name: 'Neutral',
    swatches: ['#FAFAF8', '#E1E2DD', '#616967', '#242927'],
    roles: rolesFrom(['#FAFAF8', '#E1E2DD', '#616967', '#242927'], {
      background: '#FAFAF8',
      surface: '#FFFFFF',
      text: '#242927',
      accent: '#616967',
      textOnAccent: '#FAFAF8',
    }),
    styleTags: ['dense', 'daily'],
    bestFor: ['Daily work', 'Dense comparison'],
    starter_key: 'neutral',
  },
  {
    scope: 'built_in',
    name: 'African Sunset',
    swatches: ['#FFF5E4', '#EACDA2', '#AC513B', '#A47829', '#542E43', '#31252B'],
    roles: rolesFrom(['#FFF5E4', '#EACDA2', '#AC513B', '#A47829', '#542E43', '#31252B'], {
      background: '#FFF5E4',
      surface: '#FFFFFF',
      text: '#31252B',
      accent: '#AC513B',
      textOnAccent: '#FFF5E4',
    }),
    styleTags: ['warm', 'presentation'],
    bestFor: ['Client presentation', 'Renewal review'],
    starter_key: 'african_sunset',
  },
]
