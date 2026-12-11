import { SEED_IDS } from '@/server/db/seed'

/** Quick role chips for Migration App demos — stay inside `/migration/app`. */
export type DemoRolePreset = {
  key: string
  label: string
  hint: string
  userId: string
  email: string
  /** Needs supabaseAuth.connectDemo for Concierge / VIP. */
  connectDemo: boolean
  homeInApp: string
}

export const DEMO_ROLE_PRESETS: DemoRolePreset[] = [
  {
    key: 'customer',
    label: 'Customer',
    hint: 'Priya · get a quote',
    userId: SEED_IDS.users.priyaNaidoo,
    email: 'priya.naidoo@example.demo',
    connectDemo: false,
    homeInApp: '/migration/app/my-day',
  },
  {
    key: 'broker',
    label: 'Broker',
    hint: 'Lerato · desk work',
    userId: SEED_IDS.users.leratoMolefe,
    email: 'lerato.molefe@bcovered.demo',
    connectDemo: false,
    homeInApp: '/migration/app/my-day',
  },
  {
    key: 'concierge',
    label: 'Concierge',
    hint: 'Protea desk',
    userId: SEED_IDS.users.proteaDesk,
    email: 'protea.desk@bcovered.demo',
    connectDemo: true,
    homeInApp: '/migration/app/concierge',
  },
  {
    key: 'manager',
    label: 'Manager',
    hint: 'Brokerage view',
    userId: SEED_IDS.users.manager,
    email: 'naledi.mokoena@bcovered.demo',
    connectDemo: false,
    homeInApp: '/migration/app/collections',
  },
]
