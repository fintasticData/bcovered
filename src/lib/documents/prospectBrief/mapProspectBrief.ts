import { formatDate } from '@/lib/utils'
import type { ProspectBriefPresentation } from './types'

function asText(v: unknown, fallback = ''): string {
  if (typeof v === 'string' && v.trim()) return v.trim()
  if (v == null) return fallback
  const s = String(v).trim()
  return s || fallback
}

function asList(v: unknown, max = 8): string[] {
  if (!Array.isArray(v)) return []
  return v.map((x) => asText(x)).filter(Boolean).slice(0, max)
}

export function brokerBriefFromResearch(research: unknown): Record<string, unknown> | null {
  if (!research || typeof research !== 'object' || Array.isArray(research)) return null
  const brief = (research as Record<string, unknown>).broker_brief
  if (!brief || typeof brief !== 'object' || Array.isArray(brief)) return null
  return brief as Record<string, unknown>
}

function shortRef(id: string) {
  const clean = id.replace(/[^a-zA-Z0-9]/g, '')
  return `BC-${clean.slice(0, 8).toUpperCase() || 'BRIEF'}`
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url.slice(0, 48)
  }
}

export function citationHosts(urls: string[]): string[] {
  return urls.map(hostLabel)
}

/** Map a stored lead prospect (+ optional AI broker_brief) into a client document model. */
export function buildProspectBriefPresentation(opts: {
  prospect: Record<string, unknown>
  brokerageName?: string | null
  brokerName?: string | null
  preparedAt?: Date
}): ProspectBriefPresentation {
  const p = opts.prospect
  const brief = brokerBriefFromResearch(p.research)
  const id = asText(p.id, 'prospect')
  const competitorsRaw = Array.isArray(brief?.competitors) ? (brief!.competitors as unknown[]) : []
  const competitors = competitorsRaw
    .map((c) => {
      if (!c || typeof c !== 'object') return null
      const o = c as Record<string, unknown>
      const name = asText(o.name)
      if (!name) return null
      return { name: name.slice(0, 120), note: asText(o.note).slice(0, 400) }
    })
    .filter((c): c is { name: string; note: string } => c != null)
    .slice(0, 6)

  const confidence = brief?.confidence != null ? Number(brief.confidence) : NaN
  const confidenceLabel = Number.isFinite(confidence)
    ? `Research confidence ${Math.round(Math.min(1, Math.max(0, confidence)) * 100)}%`
    : null

  const profile =
    p.profile && typeof p.profile === 'object' && !Array.isArray(p.profile) ? (p.profile as Record<string, unknown>) : {}
  const activity =
    asText(brief?.what_they_do) ||
    asText((profile.business_activity as { value?: unknown } | undefined)?.value) ||
    asText(p.business_function) ||
    '—'

  return {
    businessName: asText(p.business_name, 'Business'),
    industry: asText(p.industry) || null,
    area: asText(p.area) || null,
    website: asText(p.website) || null,
    email: asText(p.email) || null,
    phone: asText(p.phone) || null,
    address: asText(p.address) || null,
    preparedLabel: formatDate((opts.preparedAt ?? new Date()).toISOString()) ?? 'Today',
    brokerageName: asText(opts.brokerageName, 'B Covered'),
    brokerName: asText(opts.brokerName) || null,
    reference: shortRef(id),
    companyOverview: asText(brief?.company_overview, 'Public overview not confirmed yet.'),
    whatTheyDo: activity,
    fleetOrAssets: asText(brief?.fleet_or_assets, '—'),
    locations: asText(brief?.locations, asText(p.area, '—')),
    sizeSignals: asText(brief?.size_signals, '—'),
    insuranceOutlook: asText(
      brief?.insurance_outlook,
      'We will review commercial motor, liability and related exposures with you once cover needs are confirmed.',
    ),
    recommendedCovers: asList(brief?.recommended_covers, 8),
    marketSummary: asText(brief?.market_summary, '—'),
    competitors,
    discussionPoints: asList(brief?.broker_talking_points, 6),
    citations: asList(brief?.citations, 8),
    confidenceLabel,
    hasEnrichment: Boolean(brief),
  }
}

export function prospectBriefFileName(view: ProspectBriefPresentation): string {
  const slug = view.businessName
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
  return `BCovered-Brief-${slug || 'Prospect'}-${view.reference}.pdf`
}
