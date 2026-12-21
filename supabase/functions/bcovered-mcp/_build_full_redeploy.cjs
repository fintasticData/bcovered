const fs = require('fs')
const path = require('path')
const dir = __dirname
const files = ['index.ts', 'franchise.ts', 'deno.json'].map((n) => ({
  name: n,
  content: fs.readFileSync(path.join(dir, n), 'utf8'),
}))
const args = {
  project_id: 'cgwgmzpcrvimoqaxgoop',
  name: 'bcovered-mcp',
  entrypoint_path: 'index.ts',
  import_map_path: 'deno.json',
  verify_jwt: true,
  files,
}
const out = path.join(dir, '_full_redeploy_args.json')
fs.writeFileSync(out, JSON.stringify(args))
const marker = (c, s) => c.includes(s)
console.log(
  JSON.stringify(
    {
      outBytes: fs.statSync(out).size,
      files: files.map((f) => ({
        name: f.name,
        bytes: Buffer.byteLength(f.content, 'utf8'),
        chars: f.content.length,
        nameCount: (f.content.match(/name:\s*'[^']+'/g) || []).length,
        recordsSearch: marker(f.content, 'records.search'),
        avaPolicies: marker(f.content, 'ava.policies.list'),
        renewalsList: marker(f.content, 'russ.renewals.list'),
        renewalsConfirm: marker(f.content, 'russ.renewals.confirm'),
        dryRun: marker(f.content, 'dry_run'),
        salesOffer: marker(f.content, 'sales.offer.create'),
        pcClaim: marker(f.content, 'pc.claim.create'),
        version120: marker(f.content, "VERSION = '1.2.0'"),
        franchiseSetup: marker(f.content, "name: 'franchise.setup'"),
        franchisePerf: marker(f.content, 'franchise.performance'),
        salesTeamFind: marker(f.content, 'sales.team.find'),
      })),
    },
    null,
    2,
  ),
)
