export type AzDatasetField = {
  name: string
  inferredType: 'string' | 'number' | 'date' | 'empty'
  nullCount: number
  distinctCount: number
  sampleValues: string[]
}

export type AzDatasetProfile = {
  rowCount: number
  columnCount: number
  nullRate: number
  duplicateRowEstimate: number
  keyCandidates: string[]
  dateRange: { field: string; min: string; max: string } | null
  qualityScore: number
  joinHints: Array<{ field: string; suggestedEntity: string; confidence: 'high' | 'medium' | 'low' }>
  suggestedQueries: string[]
}

export type AzDataset = {
  id: string
  workspaceId: string
  name: string
  source: 'upload' | 'catalogue' | 'synthetic'
  dataCategory: 'sample' | 'live'
  createdAt: string
  rowCount: number
  fields: AzDatasetField[]
  profile: AzDatasetProfile
  rows: Record<string, string>[]
  linkedEntity: string | null
  linkConfirmed: boolean
}
