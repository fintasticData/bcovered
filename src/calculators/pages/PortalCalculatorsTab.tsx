import type { CustomerPageItem } from '@/api/customerPage'
import type { DataCategory } from '@/lib/supabase/category'
import { CalculatorWorkspace } from '../components/CalculatorWorkspace'
import { bulkContext, contextFromCustomerItem } from '../hooks/useCalculatorContext'
import '../calculators.css'

export function PortalCalculatorsTab({
  items,
  category,
  selected,
  role = 'customer',
  initialCalculatorId,
  readOnly = false,
}: {
  items: CustomerPageItem[]
  category: DataCategory
  selected?: CustomerPageItem[]
  role?: 'customer' | 'business'
  initialCalculatorId?: string
  readOnly?: boolean
}) {
  const chosen = selected?.length ? selected : []
  const context =
    chosen.length > 1
      ? bulkContext(chosen)
      : chosen[0]
        ? contextFromCustomerItem(chosen[0])
        : role === 'business' && items.length
          ? bulkContext(items)
          : items[0]
            ? contextFromCustomerItem(items[0])
            : null
  const vehicle = (chosen[0] ?? items[0])?.item_type === 'vehicle'
  return (
    <section className="space-y-3" aria-label="Calculators">
      <div>
        <h2 className="text-sm font-semibold text-navy-900">Calculators</h2>
        <p className="text-xs text-navy-600">Saved calculations stay with you. They never change insured items, policies or claims.</p>
      </div>
      <CalculatorWorkspace
        role={role}
        signedIn={!readOnly}
        category={category}
        context={context}
        itemIds={chosen.map((i) => i.id)}
        initialCalculatorId={initialCalculatorId ?? (chosen.length > 1 ? 'premium-savings' : vehicle ? 'premium-escalation' : undefined)}
        readOnly={readOnly}
      />
    </section>
  )
}
