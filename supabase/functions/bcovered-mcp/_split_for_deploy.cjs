const fs = require('fs')
const path = require('path')
const dir = __dirname
const src = fs.readFileSync(path.join(dir, 'index.ts'), 'utf8')

const salesMarker = '// The broker sales book'
const salesStart = src.indexOf(salesMarker)
const serverStart = src.indexOf('\nfunction serverFor')
const spreadStart = src.indexOf('  ...SALES_JOBS(),')
if (salesStart < 0 || serverStart < 0 || spreadStart < 0) {
  throw new Error(`markers missing: sales=${salesStart} server=${serverStart} spread=${spreadStart}`)
}

const shared = `import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'

export type Category = 'sample' | 'live'
export type Copilot = 'ar' | 'ava' | 'russ'
export type Owner = 'shared' | 'ava' | 'russ'

export interface Job {
  name: string
  title: string
  owner: Owner
  write: boolean
  lines: string[]
  description: string
  input: z.ZodObject<z.ZodRawShape>
  run: (db: SupabaseClient, category: Category, args: Record<string, unknown>) => Promise<unknown>
}

export const uuid = z.string().uuid()
export const key = z.string().min(8).max(200).describe('Idempotency key: the same key returns the original receipt instead of writing twice')
export const copilot = z.enum(['ar', 'ava', 'russ']).default('ar').describe('Copilot performing the action')
export const ALL_LINES = ['short_term_personal', 'short_term_commercial', 'individual_life', 'group_risk']
export const PEOPLE = ['short_term_personal', 'individual_life']
export const BUSINESS = ['short_term_commercial', 'group_risk']

export class JobError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export async function call(db: SupabaseClient, fn: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(fn, args)
  if (error) {
    const known = ['forbidden', 'not_found', 'needs_input', 'category_mismatch', 'not_linked', 'validation']
    if (known.includes(error.message)) throw new JobError(error.message, error.details ?? error.message)
    if (error.code === '23503' && /_cat_fk|category/.test(\`\${error.message} \${error.details ?? ''}\`)) {
      throw new JobError('category_mismatch', 'A linked record belongs to the other category. Sample and Live records cannot be linked.')
    }
    if (error.code === '23503') throw new JobError('not_found', 'A linked record does not exist in this category.')
    if (error.code === '42501') throw new JobError('forbidden', 'You are not permitted to do that.')
    throw new JobError('failed', error.message)
  }
  return data
}
`

const jobsOpen = src.indexOf('const JOBS: Job[] = [')
const jobsInner = src.slice(jobsOpen + 'const JOBS: Job[] = ['.length, spreadStart)

const coreJobs = `import { z } from 'zod'
import {
  type Job,
  uuid,
  key,
  copilot,
  ALL_LINES,
  PEOPLE,
  BUSINESS,
  JobError,
  call,
} from './shared.ts'

export function coreJobs(): Job[] {
  return [${jobsInner}]
}
`

// Extract only the SALES_JOBS function, rewrite export name
const salesFn = src.slice(salesStart, serverStart).trim()
if (!salesFn.includes('function SALES_JOBS()')) {
  throw new Error('SALES_JOBS function not found in sales slice')
}
const salesJobs = `import { z } from 'zod'
import { type Job, uuid, key, copilot, ALL_LINES, call } from './shared.ts'

${salesFn.replace('function SALES_JOBS()', 'export function salesJobs()')}
`

const indexTail = src.slice(serverStart + 1) // drop leading newline
const newIndex = `// B-Covered MCP server: the business jobs AR, Ava and Russ can run, exposed over MCP (Streamable HTTP).
import { Hono } from 'hono'
import { McpServer, StreamableHttpTransport } from 'mcp-lite'
import { z } from 'zod'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { franchiseJobs } from './franchise.ts'
import { type Category, type Job, JobError, call, key, copilot, ALL_LINES } from './shared.ts'
import { coreJobs } from './core-jobs.ts'
import { salesJobs } from './sales-jobs.ts'

const VERSION = '1.2.0'

const JOBS: Job[] = [
  ...coreJobs(),
  ...salesJobs(),
  ...franchiseJobs(call, key, copilot, ALL_LINES),
]

${indexTail}
`

fs.writeFileSync(path.join(dir, 'shared.ts'), shared)
fs.writeFileSync(path.join(dir, 'core-jobs.ts'), coreJobs)
fs.writeFileSync(path.join(dir, 'sales-jobs.ts'), salesJobs)
fs.writeFileSync(path.join(dir, 'index.ts'), newIndex)

const names = ['index.ts', 'shared.ts', 'core-jobs.ts', 'sales-jobs.ts', 'franchise.ts', 'deno.json']
const files = names.map((name) => ({
  name,
  content: fs.readFileSync(path.join(dir, name), 'utf8'),
}))

for (const f of files) {
  if (f.name === 'sales-jobs.ts' && f.content.includes('Deno.serve')) {
    throw new Error('sales-jobs.ts incorrectly contains Deno.serve')
  }
  if (f.name === 'core-jobs.ts' && !f.content.includes('russ.renewals.list')) {
    throw new Error('core-jobs missing renewals')
  }
}

const args = {
  project_id: 'cgwgmzpcrvimoqaxgoop',
  name: 'bcovered-mcp',
  entrypoint_path: 'index.ts',
  import_map_path: 'deno.json',
  verify_jwt: true,
  files,
}
fs.writeFileSync(path.join(dir, '_split_deploy.json'), JSON.stringify(args))
console.log(
  JSON.stringify(
    {
      files: files.map((f) => ({ name: f.name, len: f.content.length })),
      total: Buffer.byteLength(JSON.stringify(args)),
      salesHasServe: files.find((f) => f.name === 'sales-jobs.ts').content.includes('Deno.serve'),
      claim: files.find((f) => f.name === 'sales-jobs.ts').content.includes('pc.claim.create'),
      renewals: files.find((f) => f.name === 'core-jobs.ts').content.includes('russ.renewals.confirm'),
    },
    null,
    2,
  ),
)
