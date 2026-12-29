export type Species = 'dog' | 'cat' | 'bird' | 'rabbit' | 'reptile' | 'other'
export type Tier = 'accident' | 'standard' | 'comprehensive' | 'premium'
export type SizeClass = 'small' | 'medium' | 'large' | 'giant'
export type Availability = 'included' | 'limited' | 'optional' | 'excluded'

export type ExcessRule =
  | { kind: 'fixed'; amount: number }
  | { kind: 'percent'; pct: number; minimum: number }

export type Benefit = {
  key: string
  label: string
  availability: Availability
  annual_limit: number | null
  per_incident_limit: number | null
  waiting_days: number | null
  addon_monthly_premium: number | null
  notes: string | null
}

export type PetProduct = {
  id: string
  product_version_id: string
  insurer_id: string
  insurer_name: string
  product_name: string
  tier: Tier
  summary: string | null
  underwriter_name: string | null
  species: Species[]
  min_age_weeks: number
  max_entry_age_years: Record<string, number>
  excluded_breeds: string[]
  base_monthly_premium: Partial<Record<Species, number>>
  rating_factors: { age_bands?: { under_years: number; factor: number }[]; size?: Partial<Record<SizeClass, number>> }
  annual_limit: number | null
  per_incident_limit: number | null
  excess_rule: ExcessRule
  reimbursement_pct: number
  waiting_periods: Record<string, number>
  pre_existing_terms: string | null
  multi_pet_discount_pct: number
  max_pets_per_policy: number | null
  claims_payment_methods: string[]
  wording_url: string | null
  wording_summary: string | null
  partnership_status: string
  verification_status: string
  data_category: 'sample' | 'live'
  benefits: Benefit[]
}

export type Breed = { species: Species; name: string; size_class: SizeClass | null }

export type PetPolicy = {
  id: string
  reference: string
  policy_number: string | null
  status: string
  source: string
  origin: string
  insurer_name: string
  product_name: string | null
  tier: Tier | null
  product_rule_id: string | null
  monthly_premium: number | null
  annual_limit: number | null
  per_incident_limit: number | null
  excess_rule: ExcessRule | null
  reimbursement_pct: number | null
  inception_date: string | null
  renewal_date: string | null
  is_simulated: boolean
  editable?: boolean
  benefits_used: number | null
  remaining_benefits: number | null
}

export type PetClaim = {
  id: string
  reference: string
  status: string
  incident_type: string
  incident_at: string
  description: string
  amount_claimed: number | null
  settlement_amount: number | null
  decision: string | null
  next_action: string | null
  evidence: { label: string; status: string }[]
  withdrawable?: boolean
}

export type OfferLine = {
  pet_id: string
  pet_name: string
  eligible: boolean
  monthly?: number
  reason?: string
  discount_pct?: number
}

export type Offer = {
  product_rule_id: string
  insurer_name: string
  product_name: string
  tier: Tier
  monthly: number
  annual: number
  eligible_count: number
  pets: OfferLine[]
}

export type Comparison = {
  simulated: boolean
  tier: string | null
  addons: string[]
  offers: Offer[]
  policy_id?: string
  selected_rule_id?: string
}

export type PetQuote = {
  id: string
  reference: string
  status: string
  cover_requested: string | null
  created_at: string
  notes: string | null
  comparison: Comparison | null
}

export type Vaccination = { id: string; vaccine: string; administered_on: string | null; next_due_on: string | null; notes: string | null }
export type MedicalRecord = { id: string; kind: string; title: string; details: string | null; occurred_on: string | null; ongoing: boolean }
export type Reminder = { id: string; kind: string; title: string; due_on: string; status: 'scheduled' | 'done' | 'cancelled' }
export type PetVet = { id: string; practice_name: string; vet_name: string | null; phone: string | null; email: string | null; address: string | null }
export type PetDocument = { id: string; title: string; category: string; mime_type: string; file_size: number | null; bucket: string; storage_path: string; created_at: string }
export type PetService = {
  id: string
  reference: string
  kind: string
  title: string
  status: string
  next_action: string | null
  details: { trade?: string; message?: string; provider_name?: string | null; preferred_date?: string | null; address?: string }
  created_at: string
}

export type Pet = {
  id: string
  insured_item_id: string
  name: string
  species: Species
  species_detail: string | null
  breed: string | null
  gender: 'female' | 'male' | 'unknown'
  sterilised: boolean | null
  date_of_birth: string | null
  colour: string | null
  weight_kg: number | null
  acquisition_date: string | null
  household: string | null
  microchip_number: string | null
  registration_number: string | null
  lifestyle: 'indoor' | 'outdoor' | 'indoor_outdoor' | null
  working_animal: boolean
  activity_level: 'low' | 'moderate' | 'high' | null
  photo_storage_path: string | null
  version: number
  created_at: string
  policy: PetPolicy | null
  claims: PetClaim[]
  quotes: PetQuote[]
  vaccinations: Vaccination[]
  medical: MedicalRecord[]
  reminders: Reminder[]
  vets: PetVet[]
  owners: { name: string; relationship: string; is_primary: boolean }[]
  documents: PetDocument[]
  activity: { id: string; kind: string; body: string; at: string }[]
  services: PetService[]
  tasks: { id: string; title: string; detail: string | null; audience: 'customer' | 'broker'; due_date: string | null }[]
}

export type Household = {
  data_category: 'sample' | 'live'
  tenant_id: string
  customer: { id: string | null; full_name: string; email: string | null; phone: string | null; region: string | null }
  broker: { name: string; phone: string | null; email: string | null } | null
  pets: Pet[]
}

export type PetInput = {
  id?: string
  version?: number
  name: string
  species: Species
  species_detail?: string
  breed?: string
  gender?: string
  sterilised?: string
  date_of_birth?: string
  colour?: string
  weight_kg?: string
  acquisition_date?: string
  household?: string
  microchip_number?: string
  registration_number?: string
  lifestyle?: string
  working_animal?: boolean
  activity_level?: string
  existing_conditions?: string
  vet_practice?: string
  vet_name?: string
  vet_phone?: string
}

export type ServiceProvider = {
  id: string
  name: string
  phone: string | null
  suburb: string | null
  city: string | null
  address: string | null
  after_hours: boolean
  hours: { summary?: string } | null
  trades: string[] | null
}
