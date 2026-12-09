export interface ProcessDef {
  key: string
  label: string
  steps: string[]
  relatedCapabilities: string[]
}

export const PROCESS_REGISTRY: ProcessDef[] = [
  {
    key: 'renewal_attention',
    label: 'Renewal attention',
    steps: ['Identify due renewals', 'Explain why', 'Select set', 'Prepare actions', 'Approve', 'Execute', 'Report'],
    relatedCapabilities: ['surface.renewals.upcoming', 'surface.attention.why', 'surface.valuations.prepare_endorsements'],
  },
  {
    key: 'bulk_revalue',
    label: 'Bulk insured-value review',
    steps: [
      'Retrieve items',
      'Compare valuations',
      'Calculate savings',
      'Preview endorsements',
      'Approve (L4)',
      'Execute with per-row outcomes',
      'Open pursuit',
    ],
    relatedCapabilities: ['surface.valuations.overinsured', 'surface.valuations.prepare_endorsements'],
  },
  {
    key: 'adaptive_workspace',
    label: 'Compose workspace from intent',
    steps: ['Interpret intent', 'Select capabilities', 'Emit SurfaceSpec', 'Render', 'Optionally save'],
    relatedCapabilities: ['surface.workspace.save', 'surface.customers.list', 'surface.analytics.premium_chart'],
  },
]
