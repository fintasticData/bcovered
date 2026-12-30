import type { CustomerPageItem } from '@/api/customerPage'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import type { DataCategory } from '@/lib/supabase/category'
import { bulkContext, contextFromCustomerItem } from '../hooks/useCalculatorContext'
import { CalculatorWorkspace } from './CalculatorWorkspace'
import '../calculators.css'

export function defaultCalculatorForItem(item: CustomerPageItem): string {
  if (item.item_type === 'vehicle') return item.premium_amount != null ? 'premium-escalation' : 'vehicle-depreciation'
  if (item.item_type === 'building' || item.item_type === 'contents') return 'replacement-value'
  return 'cover-gap'
}

export function calculatorsForItem(item: CustomerPageItem): string[] {
  if (item.item_type === 'vehicle') {
    return ['premium-escalation', 'premium-savings', 'excess-comparison', 'vehicle-depreciation', 'cover-gap']
  }
  if (item.item_type === 'building' || item.item_type === 'contents') {
    return ['replacement-value', 'cover-gap', 'premium-escalation', 'insurance-affordability']
  }
  return ['cover-gap', 'replacement-value', 'premium-savings']
}

export function ItemCalculateSlideout({
  open,
  onClose,
  items,
  category,
  readOnly = false,
}: {
  open: boolean
  onClose: () => void
  items: CustomerPageItem[]
  category: DataCategory
  readOnly?: boolean
}) {
  const bulk = items.length > 1
  const first = items[0]
  const context = bulk ? bulkContext(items) : first ? contextFromCustomerItem(first) : null
  return (
    <RightSlideout
      open={open}
      onClose={onClose}
      title={bulk ? `Calculate ${items.length} selected` : first ? `Calculate · ${first.display_label}` : 'Calculate'}
      subtitle="Illustrative only. Missing values stay empty."
      size="wide"
    >
      {open && (
        <CalculatorWorkspace
          role="customer"
          signedIn
          category={category}
          library={false}
          context={context}
          itemIds={items.map((i) => i.id)}
          initialCalculatorId={bulk ? 'premium-savings' : first ? defaultCalculatorForItem(first) : undefined}
          pickerIds={bulk ? ['premium-savings', 'fleet-insurance', 'cover-gap'] : first ? calculatorsForItem(first) : undefined}
          displayMode="drawer"
          readOnly={readOnly}
        />
      )}
    </RightSlideout>
  )
}
