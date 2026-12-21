const fs = require('fs')
const path = require('path')
const dir = __dirname

function stripSharedImport(src) {
  return src
    .replace(/import\s+\{[^}]+\}\s+from\s+'\.\/shared\.ts'\s*\n?/, '')
    .replace(/import\s+type\s+\{[^}]+\}\s+from\s+'\.\/shared\.ts'\s*\n?/, '')
    .replace(/^import\s+\{[^}]*\bz\b[^}]*\}\s+from\s+'zod'\s*\n?/m, '')
    .replace(/^import\s+type\s+\{[^}]+\}\s+from\s+'@supabase\/supabase-js'\s*\n?/m, '')
    .replace(/^import\s+\{\s*createClient,\s*type SupabaseClient\s*\}\s+from\s+'@supabase\/supabase-js'\s*\n?/m, '')
}

const parts = []
parts.push('// AUTO-BUNDLE for deploy — edit split sources, then rebuild.\n')
parts.push(fs.readFileSync(path.join(dir, 'shared.ts'), 'utf8'))
parts.push('\n' + stripSharedImport(fs.readFileSync(path.join(dir, 'core-jobs.ts'), 'utf8')))
parts.push('\n' + stripSharedImport(fs.readFileSync(path.join(dir, 'sales-jobs.ts'), 'utf8')))
parts.push('\n' + stripSharedImport(fs.readFileSync(path.join(dir, 'franchise.ts'), 'utf8')))
parts.push('\n' + stripSharedImport(fs.readFileSync(path.join(dir, 'ava-leads-jobs.ts'), 'utf8')))

let index = fs.readFileSync(path.join(dir, 'index.ts'), 'utf8')
index = index
  .replace(/import\s+\{\s*franchiseJobs\s*\}\s+from\s+'\.\/franchise\.ts'\s*\n?/, '')
  .replace(/import\s+\{\s*type Category,\s*type Job,\s*JobError,\s*call,\s*key,\s*copilot,\s*ALL_LINES\s*\}\s+from\s+'\.\/shared\.ts'\s*\n?/, '')
  .replace(/import\s+\{\s*coreJobs\s*\}\s+from\s+'\.\/core-jobs\.ts'\s*\n?/, '')
  .replace(/import\s+\{\s*salesJobs\s*\}\s+from\s+'\.\/sales-jobs\.ts'\s*\n?/, '')
  .replace(/import\s+\{\s*avaLeadsJobs\s*\}\s+from\s+'\.\/ava-leads-jobs\.ts'\s*\n?/, '')
  .replace(/^import\s+\{[^}]*\bz\b[^}]*\}\s+from\s+'zod'\s*\n?/m, '')
parts.push('\n' + index)

const out = path.join(dir, '_bundle_index.ts')
fs.writeFileSync(out, parts.join('\n'))
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size, hasAvaLeads: parts.join('\n').includes('ava.leads.get_status') }))
