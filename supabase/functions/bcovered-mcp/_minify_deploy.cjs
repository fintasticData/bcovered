const fs = require('fs')
const path = require('path')
const dir = __dirname
const names = ['index.ts', 'shared.ts', 'core-jobs.ts', 'sales-jobs.ts', 'franchise.ts', 'deno.json']

function minifyDescriptions(src) {
  return src
    .replace(/description:\s*'(?:\\'|[^'])*'/g, "description: ''")
    .replace(/description:\s*"(?:\\"|[^"])*"/g, 'description: ""')
    .replace(/description:\s*`(?:\\`|[^`])*`/g, "description: ''")
}

const files = names.map((name) => {
  let content = fs.readFileSync(path.join(dir, name), 'utf8')
  if (name.endsWith('.ts') && name !== 'shared.ts' && name !== 'index.ts') {
    content = minifyDescriptions(content)
  }
  return { name, content }
})

const args = {
  project_id: 'cgwgmzpcrvimoqaxgoop',
  name: 'bcovered-mcp',
  entrypoint_path: 'index.ts',
  import_map_path: 'deno.json',
  verify_jwt: true,
  files,
}
fs.writeFileSync(path.join(dir, '_min_desc_deploy.json'), JSON.stringify(args))
console.log(
  JSON.stringify({
    total: Buffer.byteLength(JSON.stringify(args)),
    files: files.map((f) => ({ name: f.name, len: f.content.length })),
    renewals: files.find((f) => f.name === 'core-jobs.ts').content.includes('russ.renewals.list'),
    claim: files.find((f) => f.name === 'sales-jobs.ts').content.includes('pc.claim.create'),
    franchise: files.find((f) => f.name === 'franchise.ts').content.includes('franchise.setup'),
  }),
)
