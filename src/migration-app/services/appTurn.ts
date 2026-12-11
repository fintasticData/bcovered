import type { DataCategory } from '@/lib/supabase/category'
import { discoverLeadsToCollection } from './leadsDiscovery'
import type { WorkCollection } from '../data/collectionsApi'
import { JOURNEY_REGISTRY } from '../config/journeys'

export type AppTurnResult = {
  summary: string
  collection?: WorkCollection
  links?: Array<{ label: string; to: string }>
  chips?: string[]
}

export async function runAppTurn(opts: {
  text: string
  category: DataCategory
}): Promise<AppTurnResult> {
  const text = opts.text.trim()
  const lower = text.toLowerCase()

  if (
    /lead|prospect|fleet|cape town|discover|get me \d+/i.test(lower) ||
    /logistics|courier/i.test(lower)
  ) {
    const regionMatch = text.match(/in ([A-Za-z\s]+?)(?:\.|$| for)/i)
    const region = regionMatch?.[1]?.trim() || (lower.includes('cape town') ? 'Cape Town' : undefined)
    const countMatch = text.match(/(\d+)\s+(?:leads?|prospects?)/i)
    const limit = countMatch ? Number(countMatch[1]) : 10
    const result = await discoverLeadsToCollection({
      category: opts.category,
      regionHint: region,
      limit,
    })
    return {
      summary: result.summary,
      collection: result.collection,
      links: [{ label: 'Open collection', to: `/migration/app/collections/${result.collection.id}` }],
      chips: ['Qualify selected', 'Open My Day', 'List processes'],
    }
  }

  if (/my day|priorit|exception/i.test(lower)) {
    return {
      summary: 'I have prepared your priority collections. Open My Day to review exceptions or run processes in bulk.',
      links: [{ label: 'Open My Day', to: '/migration/app/my-day' }],
      chips: ['Show renewals', 'Show prospects', 'Active processes'],
    }
  }

  if (/renewal/i.test(lower)) {
    return {
      summary: 'Renewal review is available as a journey. Open the renewals attention collection or start the renewal comparison process when a policy is selected.',
      links: [{ label: 'Renewals attention', to: '/migration/app/collections?filter=renewals' }],
      chips: JOURNEY_REGISTRY.find((j) => j.key === 'renewal_compare')?.chips ?? [],
    }
  }

  if (/concierge|service request|plumber|claim/i.test(lower)) {
    return {
      summary: 'Concierge workspace covers assets, policies, claims and service requests. Open Concierge to continue.',
      links: [{ label: 'Concierge', to: '/migration/app/concierge' }],
      chips: ['Service requests', 'My assets', 'My policies'],
    }
  }

  return {
    summary:
      'I can create actionable collections, launch registered MCP processes, and open My Day exceptions. Try: “Get me 10 fleet insurance leads in Cape Town.”',
    chips: ['Get 10 Cape Town fleet leads', 'Open My Day', 'Show collections', 'Show processes'],
  }
}
