import type { Availability, Species, Tier } from './types'

export const PETS_BASE = '/pets'
export const petsPath = (sub = '') => (sub ? `${PETS_BASE}/${sub.replace(/^\//, '')}` : PETS_BASE)

export const SPECIES: { key: Species; label: string; singular: string; image: string; blurb: string }[] = [
  { key: 'dog', label: 'Dogs', singular: 'dog', image: '/pets/dog.webp', blurb: 'Puppies to seniors' },
  { key: 'cat', label: 'Cats', singular: 'cat', image: '/pets/cat.webp', blurb: 'Indoor and outdoor' },
  { key: 'bird', label: 'Birds', singular: 'bird', image: '/pets/bird.webp', blurb: 'Parrots and more' },
  { key: 'rabbit', label: 'Rabbits', singular: 'rabbit', image: '/pets/rabbit.webp', blurb: 'House and hutch' },
  { key: 'reptile', label: 'Reptiles', singular: 'reptile', image: '/pets/reptile.webp', blurb: 'Scaly companions' },
  { key: 'other', label: 'Other', singular: 'pet', image: '/pets/other.webp', blurb: 'Small furry friends' },
]

export const speciesInfo = (s: Species) => SPECIES.find((x) => x.key === s) ?? SPECIES[5]
export const isSpecies = (s: string | null): s is Species => SPECIES.some((x) => x.key === s)

export const TIER_INFO: Record<Tier, { label: string; blurb: string }> = {
  accident: { label: 'Accident', blurb: 'Help with injuries from accidents.' },
  standard: { label: 'Standard', blurb: 'Accidents and common illnesses.' },
  comprehensive: { label: 'Comprehensive', blurb: 'Broader cover with higher limits.' },
  premium: { label: 'Premium', blurb: 'The widest range of benefits.' },
}

export const BENEFITS: { key: string; label: string; blurb: string }[] = [
  { key: 'accident', label: 'Accidental injury', blurb: 'Treatment after an unexpected injury.' },
  { key: 'illness', label: 'Illness', blurb: 'Consultations, tests and medicine when your pet is sick.' },
  { key: 'hospitalisation', label: 'Hospitalisation', blurb: 'Overnight stays and monitoring at the vet.' },
  { key: 'surgery', label: 'Surgery', blurb: 'Operations and the care around them.' },
  { key: 'routine', label: 'Routine care', blurb: 'Vaccinations, check-ups and parasite control.' },
  { key: 'dental', label: 'Dental care', blurb: 'Treatment for teeth and gums.' },
  { key: 'hereditary', label: 'Hereditary conditions', blurb: 'Conditions linked to your pet’s breed.' },
  { key: 'liability', label: 'Third-party liability', blurb: 'Injury or damage your pet causes to others.' },
]

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  included: 'Included',
  limited: 'Limited',
  optional: 'Optional',
  excluded: 'Not covered',
}

export const SERVICES: { code: string; label: string; blurb: string }[] = [
  { code: 'pet_vet', label: 'Veterinary appointment', blurb: 'Book a check-up or consultation.' },
  { code: 'pet_emergency_vet', label: 'Emergency vet', blurb: 'Find a vet open after hours.' },
  { code: 'pet_grooming', label: 'Grooming', blurb: 'Baths, trims and nail care.' },
  { code: 'pet_boarding', label: 'Boarding', blurb: 'A safe stay while you travel.' },
  { code: 'pet_sitting', label: 'Pet sitting', blurb: 'Care in your own home.' },
  { code: 'pet_walking', label: 'Dog walking', blurb: 'Regular walks on busy days.' },
  { code: 'pet_transport', label: 'Pet transport', blurb: 'Rides to the vet and back.' },
  { code: 'pet_training', label: 'Training', blurb: 'Obedience and behaviour help.' },
  { code: 'pet_supplies', label: 'Pet supplies', blurb: 'Food and everyday essentials.' },
  { code: 'pet_lost', label: 'Lost pet notice', blurb: 'Get help spreading the word.' },
]

export const HOW_IT_WORKS = [
  { title: 'Log in and add your pets', body: 'Create an account and add each of your pets once.' },
  { title: 'Request quotes', body: 'Choose the level of cover you would like.' },
  { title: 'Get a broker’s help', body: 'A B-Covered broker prepares your options and talks you through them.' },
  { title: 'Manage it all in My Pets', body: 'Keep policies, claims, vaccinations and reminders together.' },
]

export const PET_FAQS = [
  { q: 'Which pets can I insure?', a: 'Most insurers cover dogs and cats. A few also cover birds or rabbits. Eligibility depends on each insurer’s rules for species, breed and age.' },
  { q: 'What is an excess?', a: 'The excess is the first part of a claim that you pay. It can be a fixed amount or a percentage of the bill.' },
  { q: 'What is a co-payment?', a: 'A co-payment is the share of the bill you pay after the excess. If an insurer reimburses 80%, your co-payment is 20%.' },
  { q: 'Are there waiting periods?', a: 'Yes. Most policies have waiting periods before you can claim. Accidents usually have short waits, and illness or hereditary conditions have longer ones.' },
  { q: 'Are pre-existing conditions covered?', a: 'Conditions your pet had before cover started are usually excluded. Each insurer sets its own terms, and your broker can explain them.' },
  { q: 'Can I insure more than one pet?', a: 'Yes. Add each pet to your household. Some insurers offer a multi-pet discount.' },
  { q: 'Does B-Covered choose a policy for me?', a: 'No. We show the options side by side so you can decide. A broker is available if you would like to talk them through.' },
]

export const PAYMENT_LABEL: Record<string, string> = {
  reimbursement: 'Reimbursed to you',
  direct_to_vet: 'Paid directly to the vet',
  claim_card: 'Claim card',
}
