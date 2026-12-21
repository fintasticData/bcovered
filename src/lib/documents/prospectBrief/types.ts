export type ProspectBriefCompetitor = {
  name: string
  note: string
}

/** Client-facing company briefing built from stored research + Deep enrich. */
export type ProspectBriefPresentation = {
  businessName: string
  industry: string | null
  area: string | null
  website: string | null
  email: string | null
  phone: string | null
  address: string | null
  preparedLabel: string
  brokerageName: string
  brokerName: string | null
  reference: string
  companyOverview: string
  whatTheyDo: string
  fleetOrAssets: string
  locations: string
  sizeSignals: string
  insuranceOutlook: string
  recommendedCovers: string[]
  marketSummary: string
  competitors: ProspectBriefCompetitor[]
  discussionPoints: string[]
  citations: string[]
  confidenceLabel: string | null
  hasEnrichment: boolean
}

export type UsageGuideWhy = {
  title: string
  body: string
}

export type UsageGuideStep = {
  title: string
  body: string
}
