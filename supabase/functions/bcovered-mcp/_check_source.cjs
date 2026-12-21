const fs = require('fs')
const j = JSON.parse(
  fs.readFileSync(
    'c:/Users/dell/Desktop/Cursor/BCovered/supabase/functions/bcovered-mcp/_min_desc_deploy.json',
    'utf8',
  ),
)
const core = j.files.find((f) => f.name === 'core-jobs.ts').content
console.log('account_literal', /p_record_type:\s*'account'/.test(core))
console.log('bug', core.includes('p_record_type: a.record_type'))
const i = core.indexOf("name: 'russ.business.overview'")
console.log(core.slice(i, i + 420))
