import type { Breed, Offer, OfferLine, PetProduct, Species, Tier } from '../types'

export type QuotePet = { id: string; name: string; species: Species; breed?: string | null; date_of_birth?: string | null }

export function daysBetween(fromIso: string, today = new Date()) {
  const from = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`)
  const to = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((to - from) / 86_400_000)
}

/** Client mirror of app.pet_rate, used to preview quotes before a visitor has an account. */
export function ratePet(
  product: PetProduct,
  pet: QuotePet,
  breeds: Breed[],
  petCount: number,
  addons: string[] = [],
  today = new Date(),
): Omit<OfferLine, 'pet_id' | 'pet_name'> {
  if (!product.species.includes(pet.species)) return { eligible: false, reason: 'This product does not cover this type of pet.' }
  if (!pet.date_of_birth) return { eligible: false, reason: 'Add a date of birth to check eligibility.' }
  const breedName = pet.breed?.trim().toLowerCase()
  const size = breeds.find((b) => b.species === pet.species && b.name.toLowerCase() === breedName)?.size_class ?? 'medium'
  const days = daysBetween(pet.date_of_birth, today)
  const years = days / 365.25
  if (days < product.min_age_weeks * 7) return { eligible: false, reason: `Pets must be at least ${product.min_age_weeks} weeks old.` }
  const max = product.max_entry_age_years[`${pet.species}_${size}`] ?? product.max_entry_age_years[pet.species]
  if (max != null && years >= max) return { eligible: false, reason: `New pets must be younger than ${max} years.` }
  if (breedName && product.excluded_breeds.some((b) => b.toLowerCase() === breedName))
    return { eligible: false, reason: 'This product does not cover this breed.' }
  const base = product.base_monthly_premium[pet.species]
  if (base == null) return { eligible: false, reason: 'No premium is configured for this pet.' }
  const band = product.rating_factors.age_bands?.find((b) => years < b.under_years)
  const factor = (band?.factor ?? 1) * (product.rating_factors.size?.[size] ?? 1)
  const addon = product.benefits
    .filter((b) => b.availability === 'optional' && addons.includes(b.key))
    .reduce((sum, b) => sum + (b.addon_monthly_premium ?? 0), 0)
  const discount = petCount > 1 ? product.multi_pet_discount_pct : 0
  const monthly = Math.round(Number(((base * factor + addon) * (1 - discount / 100)).toFixed(6)))
  return { eligible: true, monthly, discount_pct: discount }
}

export function buildOffers(
  products: PetProduct[],
  pets: QuotePet[],
  breeds: Breed[],
  tier: Tier | null,
  addons: string[] = [],
  today = new Date(),
): { offers: Offer[]; excluded: { product: PetProduct; reason: string }[] } {
  const offers: Offer[] = []
  const excluded: { product: PetProduct; reason: string }[] = []
  if (!pets.length) return { offers, excluded }
  for (const product of products) {
    if (tier && product.tier !== tier) continue
    const lines: OfferLine[] = pets.map((p) => ({ pet_id: p.id, pet_name: p.name, ...ratePet(product, p, breeds, pets.length, addons, today) }))
    const ok = lines.filter((l) => l.eligible)
    if (!ok.length) {
      excluded.push({ product, reason: lines[0].reason ?? 'Not available for these pets.' })
      continue
    }
    const monthly = ok.reduce((s, l) => s + (l.monthly ?? 0), 0)
    offers.push({
      product_rule_id: product.id,
      insurer_name: product.insurer_name,
      product_name: product.product_name,
      tier: product.tier,
      monthly,
      annual: monthly * 12,
      eligible_count: ok.length,
      pets: lines,
    })
  }
  return { offers, excluded }
}

/** Neutral ordering: insurer, then tier, then name. Products are never ranked by preference. */
export const TIERS: Tier[] = ['accident', 'standard', 'comprehensive', 'premium']
export function sortOffers(offers: Offer[]) {
  return [...offers].sort(
    (a, b) =>
      a.insurer_name.localeCompare(b.insurer_name) ||
      TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) ||
      a.product_name.localeCompare(b.product_name),
  )
}
