const fs = require('fs')
const path = require('path')
const dump = path.join(__dirname, '_remote_get_v16.json')
if (!fs.existsSync(dump)) {
  console.error('missing dump')
  process.exit(1)
}
const remote = JSON.parse(fs.readFileSync(dump, 'utf8'))
const idx = remote.files.find((f) => f.name === 'index.ts').content
const fr = remote.files.find((f) => f.name === 'franchise.ts').content
const names = [...idx.matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1])
const uniqueSorted = [...new Set(names)].sort()
const confirmStart = idx.indexOf("name: 'russ.renewals.confirm'")
const salesStart = idx.indexOf("name: 'sales.workspace.setup'")
const confirmBlock = idx.slice(confirmStart, salesStart === -1 ? undefined : salesStart)
console.log(
  JSON.stringify(
    {
      deployVersion: remote.version,
      VERSION: (idx.match(/VERSION = '([^']+)'/) || [])[1],
      jobNamesFromIndexSorted: uniqueSorted,
      dry_runInRussRenewalsConfirm: confirmBlock.includes('dry_run'),
      franchiseLen: fr.length,
      franchiseGt1000: fr.length > 1000,
      franchiseHasSetup: fr.includes("name: 'franchise.setup'"),
    },
    null,
    2,
  ),
)
