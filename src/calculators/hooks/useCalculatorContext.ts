import type { BusinessPageAsset } from '@/api/businessPage'
import type { CustomerPageItem } from '@/api/customerPage'
import type { ProfileItem } from '@/pages/migration/profile/types'
import { monthlyFromFrequency } from '../engine/formatters'
import type { PrefillContext } from '../engine/types'

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value)
  return null
}

export function contextFromCustomerItem(item: CustomerPageItem): PrefillContext {
  const details = item.details ?? {}
  const assetValue =
    item.insured_value ??
    num(details.declared_value) ??
    num(details.contents_limit) ??
    num(details.building_sum_insured) ??
    num(details.buildingValue) ??
    num(details.itemValue)
  return {
    itemId: item.id,
    itemLabel: item.display_label,
    itemType: item.item_type,
    assetValue,
    insuredValue: item.insured_value,
    premium: item.premium_amount,
    premiumFrequency: item.premium_frequency,
    excess: num(details.excess) ?? num(details.basic_excess),
  }
}

export function contextFromProfileItem(item: ProfileItem): PrefillContext {
  const details = item.details ?? {}
  const assetValue =
    num(details.declared_value) ??
    num(details.contents_limit) ??
    num(details.building_sum_insured) ??
    num(details.buildingValue) ??
    num(details.itemValue)
  return {
    itemId: item.id,
    itemLabel: item.label,
    itemType: item.itemType,
    assetValue,
    insuredValue: assetValue,
    premium: num(details.premium_amount) ?? num(details.monthlyPremium),
    premiumFrequency: typeof details.premium_frequency === 'string' ? details.premium_frequency : 'monthly',
    excess: num(details.excess) ?? num(details.basicExcess),
  }
}

export function itemsFromBusinessAssets(assets: BusinessPageAsset[]): CustomerPageItem[] {
  return assets.map((asset) => {
    const vehicle = asset.mobility_type === 'vehicle' || /vehicle|motor|fleet/i.test(asset.asset_class)
    return {
      id: asset.insured_item_id ?? asset.id,
      item_type: vehicle ? 'vehicle' : asset.asset_class,
      display_label: asset.display_label,
      cover_status: asset.cover_status,
      customer_status: asset.cover_status === 'covered' ? 'covered' : 'awaiting_cover',
      insured_value: asset.insured_value ?? asset.declared_value,
      location_name: asset.location_name,
      location_id: asset.location_id,
      photo_url: asset.photo_url,
      reference: asset.policy_number ?? null,
      quote_id: null,
      details: {
        declared_value: asset.declared_value,
        contents_limit: asset.declared_value,
        building_sum_insured: asset.declared_value,
      },
      policy_id: asset.policy_id ?? null,
      policy_reference: asset.policy_number ?? null,
      premium_amount: asset.premium_amount ?? null,
      premium_frequency: asset.premium_frequency ?? null,
      premium_scope: 'item',
    }
  })
}

export function bulkContext(items: CustomerPageItem[]): PrefillContext {
  const values = items.map((item) => contextFromCustomerItem(item).assetValue).filter((n): n is number => n != null)
  const seenPolicies = new Set<string>()
  const premiums: number[] = []
  for (const item of items) {
    const monthly = monthlyFromFrequency(item.premium_amount, item.premium_frequency)
    if (monthly == null) continue
    if (item.policy_id) {
      if (seenPolicies.has(item.policy_id)) continue
      seenPolicies.add(item.policy_id)
    }
    premiums.push(monthly)
  }
  return {
    itemLabel: `${items.length} selected`,
    assetValue: values.length ? values.reduce((s, n) => s + n, 0) : null,
    insuredValue: values.length ? values.reduce((s, n) => s + n, 0) : null,
    premium: premiums.length ? premiums.reduce((s, n) => s + n, 0) : null,
    premiumFrequency: 'monthly',
    extras: {
      vehicles: items.filter((i) => i.item_type === 'vehicle').length || null,
      averagePremium: premiums.length ? premiums.reduce((s, n) => s + n, 0) / premiums.length : null,
    },
  }
}
