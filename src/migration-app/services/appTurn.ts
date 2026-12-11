import type { DataCategory } from '@/lib/supabase/category'
import { discoverLeadsToCollection } from './leadsDiscovery'
import type { WorkCollection } from '../data/collectionsApi'
import { JOURNEY_REGISTRY } from '../config/journeys'
import {
  demoRecordStore,
  formatValueLabel,
  quoteCountsByStatus,
  QUOTE_STATUS_LABEL,
  type DemoQuoteStatus,
  type DemoRecord,
  type DemoVehicleFields,
} from './demoRecordStore'
import {
  defaultVehicleForm,
  isAddVehicleIntent,
  isListVehiclesIntent,
  isQuoteStatusIntent,
  isUpdateWorkingItemIntent,
  parseVehicleFields,
} from './crudIntents'
import { assertDemoAllowed } from './demoLiveGate'

export type InlineFormField = {
  key: keyof DemoVehicleFields | string
  label: string
  value: string
  kind?: 'text' | 'number'
}

export type InlineFormCard = {
  id: string
  entityType: 'vehicle' | 'quote'
  mode: 'create' | 'edit'
  title: string
  fields: InlineFormField[]
  /** Prefilled payload for save. */
  draft: DemoVehicleFields
  capability_key: string
}

export type ItemCard = {
  id: string
  entityType: string
  title: string
  subtitle: string
  badge?: string
  to?: string
}

export type AppTurnResult = {
  status: 'retrieved' | 'saved' | 'needs_input' | 'failed'
  summary: string
  job?: string | null
  collection?: WorkCollection
  links?: Array<{ label: string; to: string }>
  chips?: string[]
  form?: InlineFormCard
  items?: ItemCard[]
  quoteCounts?: Record<DemoQuoteStatus | 'total', number>
}

function vehicleToForm(id: string, fields: DemoVehicleFields, mode: 'create' | 'edit'): InlineFormCard {
  return {
    id,
    entityType: 'vehicle',
    mode,
    title: mode === 'create' ? 'Add vehicle · DEMO' : `Edit · ${fields.makeModel}`,
    draft: fields,
    capability_key: 'demo.vehicle.upsert',
    fields: [
      { key: 'make', label: 'Make', value: fields.make },
      { key: 'model', label: 'Model', value: fields.model },
      { key: 'year', label: 'Year', value: String(fields.year), kind: 'number' },
      { key: 'value', label: 'Value (R)', value: String(fields.value), kind: 'number' },
      { key: 'plate', label: 'Plate', value: fields.plate },
      { key: 'cover', label: 'Cover', value: fields.cover },
    ],
  }
}

function recordToItemCard(r: DemoRecord): ItemCard {
  return {
    id: r.id,
    entityType: r.kind,
    title: r.title,
    subtitle: r.summary,
    badge: r.status ? QUOTE_STATUS_LABEL[r.status] ?? r.status : 'DEMO',
    to: r.kind === 'vehicle' ? `/migration/app/demos/my-vehicles` : `/migration/app/process-board`,
  }
}

export async function runAppTurn(opts: {
  text: string
  category: DataCategory
  workingItemId?: string | null
}): Promise<AppTurnResult> {
  assertDemoAllowed(opts.category, 'browser_demo')
  const text = opts.text.trim()
  const lower = text.toLowerCase()

  if (isAddVehicleIntent(lower) || (/\bvehic/.test(lower) && /\b(mercedes|ercede|toyota|vw|ford|bmw|audi|polo|hilux|c180)\b/.test(lower))) {
    const parsed = parseVehicleFields(text)
    const fields = defaultVehicleForm(parsed)
    const formId = `draft-veh-${Date.now().toString(36)}`
    return {
      status: 'needs_input',
      job: 'demo.vehicle.upsert',
      summary: `I drafted a DEMO vehicle from what you said — ${fields.makeModel}. Tweak the thin form and tap Save. Nothing goes live.`,
      form: vehicleToForm(formId, fields, 'create'),
      chips: ['Save vehicle', 'List my vehicles', 'Call me back quote', 'Quote counts'],
      links: [{ label: 'My Vehicles', to: '/migration/app/demos/my-vehicles' }],
    }
  }

  if (isListVehiclesIntent(lower)) {
    const vehicles = demoRecordStore.listByKind('vehicle')
    if (!vehicles.length) {
      return {
        status: 'retrieved',
        job: 'demo.vehicle.upsert',
        summary: 'No DEMO vehicles saved yet. Say “add a new vehicle, Mercedes Benz C180” and I’ll open an inline form.',
        chips: ['Add Mercedes-Benz C180', 'Add Toyota Hilux', 'Open My Vehicles'],
        links: [{ label: 'My Vehicles', to: '/migration/app/demos/my-vehicles' }],
      }
    }
    return {
      status: 'retrieved',
      job: 'demo.vehicle.upsert',
      summary: `${vehicles.length} DEMO vehicle${vehicles.length === 1 ? '' : 's'} saved. Tap one to edit in chat, or open My Vehicles.`,
      items: vehicles.map(recordToItemCard),
      chips: ['Add another vehicle', 'Call me back quote', 'Quote counts'],
      links: [{ label: 'My Vehicles', to: '/migration/app/demos/my-vehicles' }],
    }
  }

  if (isQuoteStatusIntent(lower) || (/\bquotes?\b/.test(lower) && !/\bcall me back\b/.test(lower))) {
    const counts = quoteCountsByStatus()
    const parts = (Object.keys(QUOTE_STATUS_LABEL) as DemoQuoteStatus[])
      .filter((k) => counts[k] > 0)
      .map((k) => `${QUOTE_STATUS_LABEL[k]} ${counts[k]}`)
    return {
      status: 'retrieved',
      job: 'demo.call_me_back.request',
      summary:
        counts.total === 0
          ? 'No DEMO quotes yet. Run Call me back or save a quote pack — counts by status will show here and on Home.'
          : `DEMO quotes · ${counts.total} total — ${parts.join(' · ') || 'none tagged'}.`,
      quoteCounts: counts,
      chips: ['Call me back quote', 'Process board', 'List my vehicles'],
      links: [
        { label: 'Process board', to: '/migration/app/process-board' },
        { label: 'Call me back', to: '/migration/app/demos/call-me-back' },
      ],
    }
  }

  if (isUpdateWorkingItemIntent(lower) && opts.workingItemId) {
    const row = demoRecordStore.get(opts.workingItemId)
    if (row?.kind === 'vehicle') {
      const fields = defaultVehicleForm(row.payload as Partial<DemoVehicleFields>)
      const yearMatch = text.match(/\b(19|20)\d{2}\b/)
      if (yearMatch) fields.year = Number(yearMatch[0])
      const valueMatch = text.match(/\br?\s?([\d]{2,3}[\s,]?\d{3})\b/i)
      if (valueMatch) {
        fields.value = Number(valueMatch[1].replace(/[\s,]/g, ''))
        fields.valueLabel = formatValueLabel(fields.value)
      }
      return {
        status: 'needs_input',
        job: 'demo.vehicle.upsert',
        summary: `Edit DEMO vehicle ${fields.makeModel} — adjust fields and Save.`,
        form: vehicleToForm(row.id, fields, 'edit'),
        chips: ['List my vehicles', 'Quote counts'],
      }
    }
  }

  if (/edit|update/.test(lower) && /\bvehic/.test(lower)) {
    const vehicles = demoRecordStore.listByKind('vehicle')
    if (vehicles[0]) {
      const fields = defaultVehicleForm(vehicles[0].payload as Partial<DemoVehicleFields>)
      return {
        status: 'needs_input',
        job: 'demo.vehicle.upsert',
        summary: `Editing latest DEMO vehicle · ${fields.makeModel}.`,
        form: vehicleToForm(vehicles[0].id, fields, 'edit'),
        items: vehicles.slice(0, 5).map(recordToItemCard),
        chips: ['List my vehicles'],
      }
    }
  }

  if (/call me back|get a quote|quote from insurer/i.test(lower)) {
    return {
      status: 'retrieved',
      job: 'demo.call_me_back.request',
      summary: 'Open Call me back to package vehicles and request an insurer callback. Saves as DEMO with status Requested.',
      links: [{ label: 'Call me back', to: '/migration/app/demos/call-me-back' }],
      chips: ['List my vehicles', 'Quote counts', 'Process board'],
    }
  }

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
      status: 'retrieved',
      job: 'ava.leads.discover_businesses',
      summary: result.summary,
      collection: result.collection,
      links: [{ label: 'Open collection', to: `/migration/app/collections/${result.collection.id}` }],
      chips: ['Qualify selected', 'Open My Day', 'Add a vehicle', 'Quote counts'],
    }
  }

  if (/my day|priorit|exception/i.test(lower)) {
    return {
      status: 'retrieved',
      summary: 'I have prepared your priority collections. Open My Day to review exceptions, quote counts, or run processes.',
      links: [{ label: 'Open My Day', to: '/migration/app/my-day' }],
      chips: ['Show renewals', 'Quote counts', 'Add a vehicle'],
      quoteCounts: quoteCountsByStatus(),
    }
  }

  if (/renewal/i.test(lower)) {
    return {
      status: 'retrieved',
      summary:
        'Renewal review is available as a journey. Open the renewals attention collection or start the renewal comparison process when a policy is selected.',
      links: [{ label: 'Renewals attention', to: '/migration/app/collections?filter=renewals' }],
      chips: JOURNEY_REGISTRY.find((j) => j.key === 'renewal_compare')?.chips ?? [],
    }
  }

  if (/concierge|service request|plumber|claim/i.test(lower)) {
    return {
      status: 'retrieved',
      summary: 'Concierge workspace covers assets, policies, claims and service requests. Open Concierge to continue.',
      links: [{ label: 'Concierge', to: '/migration/app/concierge' }],
      chips: ['Service requests', 'My assets', 'Add a vehicle'],
    }
  }

  if (/collection|lists?/i.test(lower) && !/vehicle/.test(lower)) {
    return {
      status: 'retrieved',
      summary: 'Open Lists for work collections, or ask me to build fleet prospects.',
      links: [{ label: 'Collections', to: '/migration/app/collections' }],
      chips: ['Get 10 Cape Town fleet leads', 'Add a vehicle', 'Quote counts'],
    }
  }

  if (/process/i.test(lower)) {
    return {
      status: 'retrieved',
      summary: 'Process board shows Trix-style stops for DEMO journeys. Jobs lists saved quotes and server automation.',
      links: [
        { label: 'Process board', to: '/migration/app/process-board' },
        { label: 'Jobs', to: '/migration/app/processes' },
      ],
      chips: ['Quote counts', 'Call me back quote'],
      quoteCounts: quoteCountsByStatus(),
    }
  }

  return {
    status: 'retrieved',
    summary:
      'I can add/edit DEMO vehicles in this chat (thin form), show quote counts by status, build lead collections, or open Call me back. Try: “add a new vehicle, Mercedes Benz C180”.',
    chips: ['Add a vehicle Mercedes C180', 'List my vehicles', 'Quote counts', 'Get 10 Cape Town fleet leads'],
  }
}
