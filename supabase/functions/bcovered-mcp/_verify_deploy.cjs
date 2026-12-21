const fs = require('fs')
const deployed = JSON.parse(
  fs.readFileSync(
    'C:/Users/dell/.cursor/projects/c-Users-dell-Desktop-Cursor-BCovered/agent-tools/19e57dcc-0f06-4036-9f82-5a37eb575423.txt',
    'utf8',
  ),
)
const byName = {}
for (const f of deployed.files) byName[f.name] = f.content
const names = Object.keys(byName)
const core = byName['core-jobs.ts'] || ''
const sales = byName['sales-jobs.ts'] || ''
const franchise = byName['franchise.ts'] || ''
const index = byName['index.ts'] || ''
const checklist = {
  version: deployed.version,
  has_shared_ts: !!byName['shared.ts'],
  has_core_jobs_ts: !!byName['core-jobs.ts'],
  has_sales_jobs_ts: !!byName['sales-jobs.ts'],
  has_franchise_ts: !!byName['franchise.ts'],
  records_search: core.includes('records.search'),
  russ_renewals_list: core.includes('russ.renewals.list'),
  russ_renewals_confirm: core.includes('russ.renewals.confirm'),
  pc_claim_create: sales.includes('pc.claim.create'),
  sales_offer_create: sales.includes('sales.offer.create'),
  franchise_setup: franchise.includes('franchise.setup'),
  version_120: index.includes("VERSION = '1.2.0'"),
  file_names: names,
  business_overview_account_literal: /p_record_type:\s*'account'/.test(core),
  business_overview_bug: core.includes('p_record_type: a.record_type'),
}
console.log(JSON.stringify(checklist, null, 2))
