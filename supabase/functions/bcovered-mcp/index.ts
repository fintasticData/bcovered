// B-Covered MCP server: the business jobs AR, Ava and Russ can run, exposed over MCP (Streamable HTTP).
import { Hono } from 'hono'
import { McpServer, StreamableHttpTransport } from 'mcp-lite'
import { z } from 'zod'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { franchiseJobs } from './franchise.ts'
import { type Category, type Job, JobError, call, key, copilot, ALL_LINES } from './shared.ts'
import { coreJobs } from './core-jobs.ts'
import { salesJobs } from './sales-jobs.ts'
import { avaLeadsJobs } from './ava-leads-jobs.ts'

const VERSION = '1.3.0'

const JOBS: Job[] = [
  ...coreJobs(),
  ...salesJobs(),
  ...franchiseJobs(call, key, copilot, ALL_LINES),
  ...avaLeadsJobs(),
]

function serverFor(db: SupabaseClient, category: Category) {
  const mcp = new McpServer({ name: 'bcovered-mcp', version: VERSION, schemaAdapter: (schema) => z.toJSONSchema(schema as z.ZodType) })
  for (const job of JOBS) {
    mcp.tool(job.name, {
      title: job.title,
      description: job.description,
      inputSchema: job.input,
      _meta: { copilot: job.owner, write: job.write, lines: job.lines, category },
      handler: async (args: Record<string, unknown>) => {
        try {
          const data = await job.run(db, category, args)
          return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: { ok: true, data, category } }
        } catch (e) {
          const code = e instanceof JobError ? e.code : 'failed'
          const message = e instanceof Error ? e.message : String(e)
          return { isError: true, content: [{ type: 'text', text: `${code}: ${message}` }], structuredContent: { ok: false, error: { code, message }, category } }
        }
      },
    })
  }
  return mcp
}

function dbFor(req: Request, category: Category) {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '', 'x-data-category': category } },
  })
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, accept, x-data-category, mcp-session-id, mcp-protocol-version',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Expose-Headers': 'mcp-session-id',
}

const app = new Hono().basePath('/bcovered-mcp')
app.options('*', () => new Response(null, { headers: CORS }))
app.get('/', (c) => c.json({ name: 'bcovered-mcp', version: VERSION, endpoints: { mcp: '/bcovered-mcp/mcp', health: '/bcovered-mcp/health' } }, 200, CORS))
app.get('/health', (c) =>
  c.json({ ok: true, version: VERSION, tools: JOBS.map((j) => ({ name: j.name, copilot: j.owner, write: j.write })) }, 200, CORS),
)
app.all('/mcp', async (c) => {
  const header = c.req.header('x-data-category')
  if (header !== 'sample' && header !== 'live') {
    return c.json({ error: 'Send x-data-category: sample or live. Every job is scoped to one category.' }, 400, CORS)
  }
  if (!c.req.header('Authorization')) return c.json({ error: 'Sign in first: send the broker access token as a Bearer token.' }, 401, CORS)
  const handler = new StreamableHttpTransport().bind(serverFor(dbFor(c.req.raw, header), header))
  const res = await handler(c.req.raw)
  const headers = new Headers(res.headers)
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v)
  return new Response(res.body, { status: res.status, headers })
})

Deno.serve(app.fetch)

