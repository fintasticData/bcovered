import { useSearchParams } from 'react-router-dom'
import { CalculatorWorkspace } from '../components/CalculatorWorkspace'
import type { ProfileItem } from '@/pages/migration/profile/types'
import { contextFromProfileItem } from '../hooks/useCalculatorContext'
import '../calculators.css'

export function AccountCalculators({ items = [] }: { items?: ProfileItem[] }) {
  const [params] = useSearchParams()
  const itemId = params.get('item')
  const item = items.find((row) => row.id === itemId)
  return (
    <div className="bc-calc--account">
      <CalculatorWorkspace
        role="customer"
        signedIn
        category="live"
        appearance="account"
        context={item ? contextFromProfileItem(item) : null}
        itemIds={item ? [item.id] : undefined}
        initialCalculatorId={params.get('c') ?? (item ? defaultCalculatorFor(item) : undefined)}
      />
    </div>
  )
}

function defaultCalculatorFor(item: ProfileItem): string {
  if (item.itemType === 'vehicle') return 'premium-escalation'
  if (item.itemType === 'building' || item.itemType === 'contents') return 'replacement-value'
  return 'cover-gap'
}
