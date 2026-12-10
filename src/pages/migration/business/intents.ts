/** Business & Fleet intent keys carried across /migration → auth → workspace. */

export type BusinessFleetIntent =
  | 'fleet_upload'
  | 'fleet_add_vehicle'
  | 'fleet_ask_ava'
  | 'business_other_risks'
  | 'fleet_open'

export const BUSINESS_FLEET_INTENTS: Record<
  BusinessFleetIntent,
  { label: string; description: string; workspacePath: string }
> = {
  fleet_upload: {
    label: 'Upload a fleet list',
    description: 'Drop in the spreadsheet your company already uses.',
    workspacePath: '/migration/business/fleet?panel=import',
  },
  fleet_add_vehicle: {
    label: 'Add a vehicle',
    description: 'Register one vehicle into the company fleet.',
    workspacePath: '/migration/business/fleet?panel=add',
  },
  fleet_ask_ava: {
    label: 'Ask Ava',
    description: 'Tell Ava what you need for fleet cover.',
    workspacePath: '/migration/business/fleet?panel=ava',
  },
  business_other_risks: {
    label: 'Insure other business risks',
    description: 'Premises, stock, transit, interruption or liability.',
    workspacePath: '/migration/business/risks',
  },
  fleet_open: {
    label: 'Open fleet register',
    description: 'Company fleet with cover and tracking readiness.',
    workspacePath: '/migration/business/fleet',
  },
}

export const FLEET_WORKSPACE_PATH = '/migration/business/fleet'
export const BUSINESS_PAGE_PATH = '/migration/business'

/** Env-configured destination after opaque resume (defaults to migration fleet workspace). */
export function fleetDeepLinkBase(): string {
  const configured = import.meta.env.VITE_BUSINESS_FLEET_DEEP_LINK as string | undefined
  return (configured?.trim() || FLEET_WORKSPACE_PATH).replace(/\/+$/, '')
}
