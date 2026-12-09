import { DEMO_ITEMS } from '../../surface/services/demoData'
import { ingestSyntheticValuation } from '../data/ingestSpreadsheet'
import { datasetStore } from '../data/datasetStore'
import { runJoinValidate, runVarianceCompare } from '../analytics/runners'
import { smartQueryStore } from '../analytics/smartQueries'

/** B-Covered Discovery PoC: valuation join → variance → save Smart Query prep. */
export function runDiscoveryPoc(workspaceId: string) {
  const dataset = ingestSyntheticValuation(workspaceId)
  datasetStore.confirmLink(dataset.id, 'insured_items')

  const targetKeys = DEMO_ITEMS.map((i) => i.id)
  const join = runJoinValidate(dataset, 'item_ref', targetKeys)
  const variance = runVarianceCompare(dataset, 'declared_value', 'valuation_amount', 'item_ref')

  const query = smartQueryStore.save({
    title: 'Declared vs valuation variance',
    skill: 'variance_compare',
    datasetId: dataset.id,
    params: { leftColumn: 'declared_value', rightColumn: 'valuation_amount', labelColumn: 'item_ref' },
    audiences: ['broker', 'ceo'],
    interestTags: ['valuation variance', 'renewals'],
  })
  smartQueryStore.recordRun(query.id, variance)

  return { dataset, join, variance, query }
}
