/** Demo store: invoices attached to business assets for broker cover-request retrieval. */

export type AssetInvoiceAttachment = {
  assetId: string
  profileId: string
  label: string
  amount: number | null
  attachedAt: string
  note?: string
}

const KEY = 'bcovered_business_asset_invoices_v1'

function readAll(): Record<string, AssetInvoiceAttachment> {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Record<string, AssetInvoiceAttachment>
  } catch {
    return {}
  }
}

function writeAll(map: Record<string, AssetInvoiceAttachment>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

export function getAssetInvoice(assetId: string): AssetInvoiceAttachment | null {
  return readAll()[assetId] ?? null
}

export function attachAssetInvoice(input: {
  assetId: string
  profileId: string
  label: string
  amount?: number | null
  note?: string
}): AssetInvoiceAttachment {
  const row: AssetInvoiceAttachment = {
    assetId: input.assetId,
    profileId: input.profileId,
    label: input.label,
    amount: input.amount ?? null,
    attachedAt: new Date().toISOString(),
    note: input.note,
  }
  const all = readAll()
  all[input.assetId] = row
  writeAll(all)
  return row
}

export function listInvoicesForProfile(profileId: string): AssetInvoiceAttachment[] {
  return Object.values(readAll()).filter((r) => r.profileId === profileId)
}

/** Board segment: Fleet = vehicles; Property = buildings; Equipment = plant/equipment. */
export type BusinessBoardSegment = 'all' | 'fleet' | 'property' | 'equipment'

const FLEET_CLASSES = new Set(['vehicles', 'vehicle', 'mobile_plant', 'motor'])
const PROPERTY_CLASSES = new Set(['buildings', 'building', 'contents', 'stock'])
const EQUIPMENT_CLASSES = new Set([
  'equipment',
  'electronic_equipment',
  'machinery',
  'plant',
  'refrigeration',
])

export function assetMatchesBoardSegment(assetClass: string, segment: BusinessBoardSegment): boolean {
  if (segment === 'all') return true
  const key = assetClass.toLowerCase().replace(/\s+/g, '_')
  if (segment === 'fleet') return FLEET_CLASSES.has(key) || key.includes('vehicle') || key.includes('fleet')
  if (segment === 'property') return PROPERTY_CLASSES.has(key) || key.includes('building')
  if (segment === 'equipment') {
    return EQUIPMENT_CLASSES.has(key) || key.includes('equipment') || key.includes('machinery')
  }
  return true
}
