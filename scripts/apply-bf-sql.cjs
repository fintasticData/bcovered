const fs = require('fs')
const path = require('path')
const { Client } = require('pg')

const root = path.join(__dirname, '..')
const raw = fs.readFileSync(path.join(root, '.env'), 'utf8')
const line = raw.split(/\r?\n/).find((l) => l.startsWith('SUPABASE_DB_URL='))
if (!line) {
  console.error('SUPABASE_DB_URL missing')
  process.exit(1)
}
let url = line.slice('SUPABASE_DB_URL='.length).trim()
if ((url.startsWith('"') && url.endsWith('"')) || (url.startsWith("'") && url.endsWith("'"))) {
  url = url.slice(1, -1)
}
console.log('url_ok', url.startsWith('postgres'), 'len', url.length)

async function main() {
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } })
  await client.connect()
  const files = ['_bf_rpc0.sql', '_bf_rpc1.sql', '_bf_rpc2.sql', '_bf_rpc3.sql', '20261119_0061_broker_financials_seed.sql']
  for (const f of files) {
    const sql = fs.readFileSync(path.join(root, 'supabase/migrations', f), 'utf8')
    try {
      await client.query(sql)
      console.log('OK', f)
    } catch (e) {
      console.error('FAIL', f, e.message)
      process.exitCode = 1
      break
    }
  }
  await client.end()
}

main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
