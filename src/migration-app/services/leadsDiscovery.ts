import { authorizeCapabilityLocal } from '@/copilot/capabilities'
import { avaLeadsApi, type AvaLeadsCategory } from '@/ava-leads/api'
import { collectionsApi, type WorkCollection, type WorkCollectionRecordRef } from '../data/collectionsApi'

export type DiscoveryResult = {
  collection: WorkCollection
  jobId?: string
  summary: string
}

/** Build a generated collection from Ava Leads prospect pool (MCP-gated). */
export async function discoverLeadsToCollection(opts: {
  category: AvaLeadsCategory
  name?: string
  regionHint?: string
  limit?: number
}): Promise<DiscoveryResult> {
  const gate = authorizeCapabilityLocal('ava.leads.list_prospects', opts.category, 'ava', false)
  if (!gate.ok) throw new Error(gate.message ?? 'ava.leads.list_prospects refused')

  const limit = opts.limit ?? 10
  const prospects = await avaLeadsApi.listProspects(opts.category, { limit: Math.max(limit, 25) })
  const list = Array.isArray(prospects) ? prospects : ((prospects as { rows?: unknown[] })?.rows ?? [])

  let filtered = list as Array<Record<string, unknown>>
  if (opts.regionHint) {
    const needle = opts.regionHint.toLowerCase()
    const regionMatched = filtered.filter((p) => JSON.stringify(p).toLowerCase().includes(needle))
    if (regionMatched.length) filtered = regionMatched
  }
  filtered = filtered.slice(0, limit)

  const record_refs: WorkCollectionRecordRef[] = filtered.map((p) => {
    const id = String(p.id ?? p.prospect_id ?? crypto.randomUUID())
    const label = String(p.trading_name || p.business_name || p.name || 'Prospect')
    const area = [p.suburb, p.city, p.region].filter(Boolean).join(' · ')
    const sector = String(p.industry || p.sector || '')
    const score = Number(p.opportunity_score ?? p.fit_score ?? p.profile_completeness ?? 0)
    const fit = score > 1 ? score / 100 : score
    return {
      id,
      label,
      entity_type: 'lead_prospect',
      meta: {
        subtitle: [area, sector].filter(Boolean).join(' · ') || undefined,
        fit_score: fit || undefined,
        intelligence_stage: p.intelligence_stage,
      },
    }
  })

  // Demo sample when pool empty — still creates a real collection object.
  if (record_refs.length === 0) {
    const sample = demoProspects(opts.regionHint ?? 'Cape Town')
    record_refs.push(...sample)
  }

  const highFit = record_refs.filter((r) => Number(r.meta?.fit_score ?? 0) >= 0.8).length
  const name =
    opts.name ??
    `${opts.regionHint ?? 'Fleet'} prospects · ${new Date().toLocaleDateString('en-ZA', { month: 'short', day: 'numeric' })}`

  const discoverGate = authorizeCapabilityLocal('ava.leads.discover_businesses', opts.category, 'ava', false)
  const collection = await collectionsApi.create(opts.category, {
    name,
    collection_kind: 'generated',
    entity_type: 'lead_prospect',
    membership_mode: 'snapshot',
    source: {
      capability_key: discoverGate.ok ? 'ava.leads.discover_businesses' : 'ava.leads.list_prospects',
      region: opts.regionHint ?? null,
      generated_at: new Date().toISOString(),
      demo_fallback: list.length === 0,
    },
    record_refs,
    metrics: { high_fit: highFit, selected_default: Math.min(5, record_refs.length) },
  })

  return {
    collection,
    summary: `Prepared a collection of ${record_refs.length} fleet prospects${opts.regionHint ? ` for ${opts.regionHint}` : ''}.`,
  }
}

export async function startQualifyJob(opts: {
  category: AvaLeadsCategory
  collection: WorkCollection
  selectedIds: string[]
}): Promise<{ jobId: string }> {
  const gate = authorizeCapabilityLocal('ava.leads.run_now', opts.category, 'ava', false)
  if (!gate.ok) throw new Error(gate.message ?? 'ava.leads.run_now refused')

  const result = await avaLeadsApi.runNow(opts.category, 'research_discover', 'fleet_hunter', {
    title: `Qualify · ${opts.collection.name}`,
    collection_id: opts.collection.id,
    selected_ids: opts.selectedIds,
  })
  const jobRow = result.job as Record<string, unknown>
  const jobId = String(jobRow.id ?? result.tick?.job_id ?? '')
  if (!jobId) throw new Error('Job did not return an id')

  try {
    await collectionsApi.attachJob(opts.category, opts.collection.id, jobId)
  } catch {
    /* attach may fail if job category mismatch; collection still usable */
  }

  return { jobId }
}

function demoProspects(region: string): WorkCollectionRecordRef[] {
  const base = [
    ['Atlantic Logistics', 'Montague Gardens · Logistics', 0.94],
    ['Cape Express', 'Epping · Courier', 0.91],
    ['Metro Distribution', 'Bellville · Distribution', 0.88],
    ['Summit Construction', 'Brackenfell · Construction', 0.86],
    ['West Coast Transport', 'Milnerton · Transport', 0.83],
    ['Peninsula Deliveries', 'Parow · Courier', 0.81],
    ['Urban Food Services', 'Woodstock · Food distribution', 0.78],
    ['Southern Facilities', 'Claremont · Maintenance', 0.75],
    ['Harbour Trade', 'Paarden Eiland · Wholesale', 0.72],
    ['Coastal Services', 'Goodwood · Field services', 0.69],
  ] as const
  return base.map(([label, subtitle, fit], i) => ({
    id: `demo-prospect-${region.toLowerCase().replace(/\s+/g, '-')}-${i + 1}`,
    label,
    entity_type: 'lead_prospect',
    meta: { subtitle: `${subtitle} · ${region}`, fit_score: fit, intelligence_stage: 'discovered', demo: true },
  }))
}
