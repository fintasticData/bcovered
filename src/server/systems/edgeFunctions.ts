// Supabase Edge Functions deployed to the bcovered project. Versions and JWT settings are as deployed on the snapshot
// date in liveSchema.generated.ts; routes, database functions and tables come from the function source.
import { LIVE_TABLE_ROWS } from './liveSchema.generated'

export interface EdgeRoute {
  method: 'GET' | 'POST' | 'ALL'
  path: string
  access: 'signed_in' | 'public'
  summary: string
}

export interface EdgeFunctionInfo {
  slug: string
  status: 'active' | 'disabled'
  version: number
  /** Supabase checks the caller's JWT before the function runs. */
  verify_jwt: boolean
  /** Folder in this repo, or null when the code exists only in Supabase. */
  source: string | null
  summary: string
  routes: EdgeRoute[]
  /** Secrets it reads, by name only. SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase. */
  secrets: string[]
  /** Other Edge Functions it calls. */
  calls: string[]
  db_functions: string[]
  tables: string[]
  external: string[]
  callers: Array<{ label: string; route: string }>
  note?: string
}

const COPILOT_RPCS = [
  'copilot_create_account',
  'copilot_create_client',
  'copilot_create_life_application',
  'copilot_create_quote_request',
  'copilot_create_task',
  'copilot_get_life_application',
  'copilot_get_policy',
  'copilot_list_history',
  'copilot_list_policies',
  'copilot_record_interaction',
  'copilot_record_overview',
  'copilot_scheme_members',
  'copilot_search_records',
]

const SALES_RPCS = [
  'sales_book_grid',
  'sales_capture_enquiry',
  'sales_client_record',
  'sales_create_follow_up',
  'sales_create_offer',
  'sales_find_member',
  'sales_invite_link',
  'sales_invite_member',
  'sales_list_team',
  'sales_log_communication',
  'sales_mark_offer_sent',
  'sales_my_profile',
  'sales_offer_message',
  'sales_reassign_client',
  'sales_record_acceptance',
  'sales_record_sale',
  'sales_referral_funnel',
  'sales_setup_workspace',
]

const FRANCHISE_RPCS = [
  'franchise_client_attribution',
  'franchise_enquiry_grid',
  'franchise_invite_staff',
  'franchise_link_seller',
  'franchise_list',
  'franchise_outlet_detail',
  'franchise_performance',
  'franchise_sales',
  'franchise_setup',
  'franchise_update_outlet',
]

export const EDGE_FUNCTIONS: EdgeFunctionInfo[] = [
  {
    slug: 'ava-leads-worker',
    status: 'active',
    version: 1,
    verify_jwt: false,
    source: 'supabase/functions/ava-leads-worker',
    summary:
      'Ava Lead Intelligence (/ava-leads) server worker: claims queued automation jobs, runs bounded Fleet Hunter / research / enrich / score steps without a browser session. Cron via x-cron-secret or staff JWT.',
    routes: [
      { method: 'POST', path: '/', access: 'signed_in', summary: 'tick | run_job | health — process one queued automation job (also accepts x-cron-secret)' },
    ],
    secrets: ['AVA_LEADS_CRON_SECRET', 'GROWTH_CRON_SECRET', 'SUPABASE_SERVICE_ROLE_KEY'],
    calls: [],
    db_functions: [
      'ava_leads_claim_job',
      'ava_leads_update_job',
      'ava_leads_create_job',
      'ava_leads_upsert_prospect',
      'ava_leads_score_prospect',
      'ava_leads_ensure_engine',
      'ava_leads_seed_strategies',
    ],
    tables: [
      'automation_jobs',
      'automation_job_steps',
      'ava_leads_engine',
      'research_sources',
      'market_signals',
      'lead_prospects',
      'prospect_observations',
      'prospect_propositions',
    ],
    external: ['Configured research source URLs (read only)'],
    callers: [
      { label: 'Ava Lead Intelligence Control Centre', route: '/broker/lead-intelligence' },
      { label: 'Scheduled cron (x-cron-secret)', route: 'edge' },
    ],
  },
  {
    slug: 'lead-research',
    status: 'active',
    version: 4,
    verify_jwt: false,
    source: 'supabase/functions/lead-research',
    summary:
      'Russ "Generate leads": reads the request (Gemini Flash), researches the area and finds businesses (Perplexity Sonar through the fal OpenRouter router), reads their public pages and keeps a business only when a page shows its email, location and activity. Runs one bounded step per call within a time, search, page and cost budget; every write is a leadgen_* function as the signed-in broker.',
    routes: [
      { method: 'POST', path: '/parse', access: 'signed_in', summary: 'Request text to search filters (area, radius, function, category, industry, cover, count)' },
      { method: 'POST', path: '/runs', access: 'signed_in', summary: 'Create a lead search (idempotent per request)' },
      { method: 'POST', path: '/runs/:id/step', access: 'signed_in', summary: 'One bounded unit of research under a lease; returns progress' },
      { method: 'GET', path: '/runs/:id', access: 'signed_in', summary: 'The run, its sourced area findings and saved businesses' },
      { method: 'POST', path: '/runs/:id/cancel', access: 'signed_in', summary: 'Stop a run at its next check' },
      { method: 'GET', path: '/runs', access: 'signed_in', summary: 'Recent lead searches in the category' },
      { method: 'GET', path: '/health', access: 'public', summary: 'Models, default budget and whether fal is configured' },
    ],
    secrets: ['BCOVERED_FAL_API_KEY', 'BCOVERED_FAL_LLM_MODEL', 'BCOVERED_FAL_AREA_MODEL', 'BCOVERED_FAL_SEARCH_MODEL', 'LEADGEN_MAX_SECONDS', 'LEADGEN_MAX_SEARCHES', 'LEADGEN_MAX_PAGE_FETCHES', 'LEADGEN_MAX_COST_USD', 'LEADGEN_MAX_COUNT'],
    calls: [],
    db_functions: ['leadgen_create_run', 'leadgen_claim', 'leadgen_update_run', 'leadgen_save_lead', 'leadgen_cancel_run', 'leadgen_get_run', 'leadgen_list_runs'],
    tables: ['jobs', 'job_steps', 'lead_prospects', 'lead_prospect_matches', 'customers', 'leads', 'audit_events'],
    external: ['fal.ai OpenRouter router (google/gemini-3.8-flash, perplexity/sonar, perplexity/sonar-pro)', 'Public business websites (read only)'],
    callers: [
      { label: 'Russ in AR · Ava · Russ (?copilot=russ)', route: '/broker/workspace' },
      { label: 'Leads grid, run view (?run=)', route: '/broker/leads' },
      { label: 'Lead search job', route: '/broker/jobs/:jobId' },
    ],
  },
  {
    slug: 'growth-google-oauth',
    status: 'active',
    version: 1,
    verify_jwt: false,
    source: 'supabase/functions/growth-google-oauth',
    summary:
      'Ava Growth Radar Google OAuth: Search Console, Analytics, Ads, Keyword Planner; Business Profile only when eligible. Tokens referenced via secret_ref; never auto-launches campaigns.',
    routes: [
      { method: 'GET', path: '/status', access: 'signed_in', summary: 'List OAuth connection statuses' },
      { method: 'POST', path: '/start', access: 'signed_in', summary: 'Start OAuth for a provider' },
      { method: 'POST', path: '/revoke', access: 'signed_in', summary: 'Revoke a provider connection' },
    ],
    secrets: ['GROWTH_GOOGLE_CLIENT_ID', 'GROWTH_GOOGLE_CLIENT_SECRET'],
    calls: [],
    db_functions: ['growth_list_oauth_connections'],
    tables: ['growth_oauth_connections'],
    external: ['Google OAuth 2.0'],
    callers: [{ label: 'Growth connections', route: '/broker/growth-connections' }],
  },
  {
    slug: 'growth-metrics-sync',
    status: 'active',
    version: 1,
    verify_jwt: false,
    source: 'supabase/functions/growth-metrics-sync',
    summary:
      'Refresh Growth metric snapshots when Google connections are live, and run opportunity scan into growth_recommendations. Never publishes content or spends Ads budget.',
    routes: [
      { method: 'POST', path: '/', access: 'signed_in', summary: 'sync or scan (body.action)' },
    ],
    secrets: ['GROWTH_CRON_SECRET', 'SUPABASE_SERVICE_ROLE_KEY'],
    calls: [],
    db_functions: ['growth_run_opportunity_scan', 'growth_radar_metrics'],
    tables: ['growth_metric_snapshots', 'growth_recommendations', 'growth_oauth_connections', 'jobs'],
    external: ['Google Search Console / GA4 / Ads APIs when connected'],
    callers: [
      { label: 'Growth Radar', route: '/broker/growth-radar' },
      { label: 'Scheduled cron (x-cron-secret)', route: 'edge' },
    ],
  },
  {
    slug: 'provider-find',
    status: 'active',
    version: 1,
    verify_jwt: false,
    source: 'supabase/functions/provider-find',
    summary:
      'Concierge directory finder: simple area + trade search (no market trends). Email optional; phone or website is enough. Each step discovers or auto-saves one provider with structured address fields for maps.',
    routes: [
      { method: 'POST', path: '/runs', access: 'signed_in', summary: 'Start a directory search (area + trade required)' },
      { method: 'POST', path: '/runs/:id/step', access: 'signed_in', summary: 'One step: refill queue or auto-save the next provider' },
      { method: 'GET', path: '/runs/:id', access: 'signed_in', summary: 'Current run progress and saved providers' },
      { method: 'POST', path: '/runs/:id/cancel', access: 'signed_in', summary: 'Stop at the next check' },
      { method: 'GET', path: '/health', access: 'public', summary: 'Whether fal search is configured' },
    ],
    secrets: ['BCOVERED_FAL_API_KEY', 'BCOVERED_FAL_SEARCH_MODEL'],
    calls: [],
    db_functions: [
      'provider_find_create_run',
      'provider_find_get_run',
      'provider_find_update_run',
      'provider_find_cancel_run',
      'provider_find_save',
    ],
    tables: ['jobs', 'service_providers', 'service_provider_trades', 'service_provider_areas'],
    external: ['fal.ai OpenRouter router (perplexity/sonar-pro)'],
    callers: [{ label: 'Find providers (Concierge · Service providers)', route: '/broker/concierge/providers' }],
  },
  {
    slug: 'copilot-agent',
    status: 'active',
    version: 5,
    verify_jwt: true,
    source: 'supabase/functions/copilot-agent',
    summary:
      'Runs each AR, Ava and Russ turn: discovers the jobs on bcovered-mcp, plans with fixed rules (no language model), resolves records, calls the jobs as the signed-in broker and logs every outcome.',
    routes: [
      { method: 'POST', path: '/turn', access: 'signed_in', summary: 'One copilot turn; returns a result per step with references' },
      { method: 'GET', path: '/search', access: 'signed_in', summary: 'Typeahead for @ mentions: clients, accounts and policies' },
      { method: 'GET', path: '/jobs', access: 'signed_in', summary: 'The / jobs menu, from the MCP tools list' },
      { method: 'GET', path: '/health', access: 'signed_in', summary: 'Who am I, Sample and Live access, and MCP reachability' },
    ],
    secrets: [],
    calls: ['bcovered-mcp'],
    db_functions: ['copilot_log_action', 'copilot_whoami'],
    tables: ['copilot_actions', 'app_users', 'organisations'],
    external: [],
    callers: [
      { label: 'AR · Ava · Russ workspace', route: '/broker/workspace' },
      { label: 'Ask Ava on Person 360', route: '/broker/people/:personId' },
      { label: 'Personal policy', route: '/broker/personal/policies/:policyId' },
      { label: 'Client account', route: '/broker/accounts/:accountId' },
    ],
  },
  {
    slug: 'bcovered-mcp',
    status: 'active',
    version: 4,
    verify_jwt: true,
    source: 'supabase/functions/bcovered-mcp',
    summary:
      'MCP server (Streamable HTTP) with 44 jobs for records, policy lines, the sales book and the franchise channel. Every job runs a Postgres function as the signed-in broker in the category from x-data-category, so tenant, staff and Sample / Live row-level security apply. No service-role key.',
    routes: [
      { method: 'ALL', path: '/mcp', access: 'signed_in', summary: 'MCP endpoint: initialize, tools/list and tools/call' },
      { method: 'GET', path: '/health', access: 'signed_in', summary: 'Server name, version and job count' },
      { method: 'GET', path: '/', access: 'signed_in', summary: 'Endpoint index' },
    ],
    secrets: [],
    calls: [],
    db_functions: [...COPILOT_RPCS, ...SALES_RPCS, ...FRANCHISE_RPCS],
    tables: [
      'app_users',
      'audit_events',
      'brokerage_applications',
      'brokerage_invitations',
      'business_profiles',
      'client_interactions',
      'communications',
      'contact_assignment_events',
      'copilot_actions',
      'customer_persons',
      'customers',
      'franchise_outlet_staff',
      'franchise_outlets',
      'franchise_partners',
      'group_schemes',
      'insurers',
      'leads',
      'organisation_memberships',
      'organisations',
      'persons',
      'policies',
      'policy_parties',
      'quote_options',
      'quotes',
      'sales_enquiries',
      'sales_offers',
      'sales_records',
      'sales_team_members',
      'scheme_memberships',
      'tasks',
    ],
    external: [],
    callers: [{ label: 'copilot-agent (MCP client)', route: '/broker/workspace' }],
    note: 'The Sales book and Franchise screens call the same sales_* and franchise_* database functions directly, so a button and a copilot job write the same way.',
  },
  {
    slug: 'fal-ai',
    status: 'active',
    version: 3,
    verify_jwt: false,
    source: 'supabase/functions/fal-ai',
    summary:
      'fal.ai language model and image calls with the key held server-side. Checks the signed-in user itself; /health and /answer are public for website visitors (length-capped and rate-limited per IP). Image models are allow-listed.',
    routes: [
      { method: 'GET', path: '/health', access: 'public', summary: 'Whether a key is set, which one, the model and allowed image models' },
      { method: 'POST', path: '/answer', access: 'public', summary: 'Ava’s general insurance answers for visitors' },
      { method: 'POST', path: '/chat', access: 'signed_in', summary: 'Language model chat' },
      { method: 'POST', path: '/intake', access: 'signed_in', summary: 'Wording for intake replies' },
      { method: 'POST', path: '/image', access: 'signed_in', summary: 'Queue image generation or editing' },
      { method: 'GET', path: '/image/:request_id', access: 'signed_in', summary: 'Image job status and result' },
      { method: 'GET', path: '/pricing', access: 'signed_in', summary: 'Live model prices' },
    ],
    secrets: ['BCOVERED_FAL_API_KEY (set)', 'FAL_KEY (fallback)', 'BCOVERED_FAL_LLM_MODEL (optional, default google/gemini-3.8-flash)', 'BCOVERED_FAL_LLM_FALLBACK (optional)'],
    calls: [],
    db_functions: [],
    tables: [],
    external: ['fal.ai (OpenRouter router for chat, image model queue, pricing API)'],
    callers: [{ label: 'Ava · Find My Cover', route: '/assist' }],
  },
  {
    slug: 'qe-proxy',
    status: 'active',
    version: 1,
    verify_jwt: false,
    source: 'supabase/functions/qe-proxy',
    summary:
      'QE External Quote API proxy. Holds QE_API_URL and QE_API_KEY server-side. Validates motor requests, generates quotes, retrieves results. Live quoting requires QE_LIVE_ENABLED=true; sample book cannot use Live.',
    routes: [
      { method: 'GET', path: '/health', access: 'public', summary: 'Whether secrets are set (never returns the key)' },
      { method: 'POST', path: '/validate', access: 'signed_in', summary: 'Validate QE motor request shape and ITC consent' },
      { method: 'POST', path: '/generate', access: 'signed_in', summary: 'POST generate to QE; returns requestID' },
      { method: 'GET', path: '/result/:requestID', access: 'signed_in', summary: 'GET quote progress / results' },
    ],
    secrets: ['QE_API_URL', 'QE_API_KEY', 'QE_LIVE_ENABLED (optional)', 'QE_GENERATE_PATH / QE_RESULT_PATH (optional)'],
    calls: [],
    db_functions: ['qe_record_external_request', 'qe_update_external_request', 'qe_integration_status'],
    tables: ['qe_external_requests', 'customer_quote_requests'],
    external: ['QE External Quote API (orchestrator.ix.co.za)'],
    callers: [
      { label: 'Broker quotes', route: '/broker/quotes/sample-motor' },
      { label: 'Systems · Integrations', route: '/broker/systems/integrations' },
    ],
  },
  {
    slug: 'admin-user',
    status: 'active',
    version: 1,
    verify_jwt: true,
    source: 'supabase/functions/admin-user',
    summary:
      'Platform admin creates a Supabase Auth user (service role), ensures app_users, and optionally assigns the user to an org node via admin_assign_user.',
    routes: [{ method: 'POST', path: '/', access: 'signed_in', summary: 'Create Auth user + ensure app_users + optional org assignment' }],
    secrets: ['SUPABASE_SERVICE_ROLE_KEY'],
    calls: [],
    db_functions: ['admin_ensure_app_user', 'admin_assign_user'],
    tables: ['platform_staff', 'app_users', 'admin_user_assignments', 'org_nodes'],
    external: [],
    callers: [{ label: 'Admin Trix · Records', route: '/broker/admin/records' }],
  },
  {
    slug: 'seed-loader',
    status: 'disabled',
    version: 3,
    verify_jwt: true,
    source: null,
    summary: 'Loaded the Sample seed on 14 Nov 2026. It now answers every request with 410 “This loader is disabled.”',
    routes: [{ method: 'ALL', path: '/', access: 'signed_in', summary: 'Returns 410 Gone' }],
    secrets: [],
    calls: [],
    db_functions: [],
    tables: [],
    external: [],
    callers: [],
    note: 'Deployed only; there is no source in this repo. scripts/gen-supabase-columns.mjs falls back to it, so that script now needs SUPABASE_DB_URL. Delete the function once it is no longer needed.',
  },
]

/** Mermaid flowchart: screens → Edge Functions → database functions and tables, and the external fal.ai API. */
export const EDGE_FLOW_SOURCE = `flowchart LR
  subgraph app["Browser (signed-in broker or visitor)"]
    ws["AR · Ava · Russ workspace<br/>Person 360, policies, accounts"]
    book["Sales book and Franchise screens"]
    ava["Ava · Find My Cover"]
  end
  subgraph edge["Supabase Edge Functions"]
    ca["copilot-agent<br/>/turn /search /jobs /health"]
    mcp["bcovered-mcp<br/>MCP /mcp · 44 jobs"]
    fal["fal-ai<br/>/chat /answer /intake /image /pricing"]
    seed["seed-loader<br/>disabled · 410"]
  end
  subgraph db["Postgres · bcovered · row-level security"]
    rpcCopilot["copilot_* functions (13)"]
    rpcSales["sales_* functions (18)"]
    rpcFranchise["franchise_* functions (10)"]
    log["copilot_log_action · copilot_whoami"]
    tables[("${LIVE_TABLE_ROWS.length} tables")]
  end
  falai(["fal.ai API"])
  ws -->|JWT + x-data-category| ca
  ca -->|tools/list, tools/call| mcp
  ca --> log
  mcp --> rpcCopilot
  mcp --> rpcSales
  mcp --> rpcFranchise
  book -->|direct RPC| rpcSales
  book -->|direct RPC| rpcFranchise
  rpcCopilot --> tables
  rpcSales --> tables
  rpcFranchise --> tables
  log --> tables
  ava --> fal
  fal --> falai
  classDef off fill:#f5f7fa,stroke:#94a3b8,color:#64748b,stroke-dasharray: 4 3
  class seed off`
