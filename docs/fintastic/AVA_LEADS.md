# Ava Lead Intelligence (`/ava-leads`)

Continuous, server-side lead intelligence for B-Covered — owned by **Ava**. Brokers configure and monitor; jobs keep running without an open browser.

## Surfaces

| Kind | URL |
| --- | --- |
| Control Centre | `/broker/lead-intelligence` |
| My Day briefing | `/ava/amazenga` (Broker) |
| Prospect routes | `/broker/routes` → group **Ava Leads** |
| Lead Hunter (pipeline) | `/broker/leads` |
| Growth inbound (sibling) | `/broker/leads?view=inbound` |
| MCP Capabilities / Activity | `/migration/mcp` |

## Operating modes

1. `research_only` — market research & discovery  
2. `research_profile` — + progressive profiles (**Fleet Hunter pilot default**)  
3. `research_profile_qualify` — + score & propositions & allocate  
4. `full_allocate` / `contact_eligible` — contact only after eligibility + approval  

## Controls

- Master **ON/OFF**
- Strategy **Start / Stop / Pause / Resume**
- Job **Pause / Cancel / Run now**
- Daily prospect limit + daily/monthly research budgets

## SQL migrations

- [`supabase/migrations/20261211_0126_ava_leads_intelligence.sql`](../../supabase/migrations/20261211_0126_ava_leads_intelligence.sql)
- [`supabase/migrations/20261211_0127_ava_leads_rpcs.sql`](../../supabase/migrations/20261211_0127_ava_leads_rpcs.sql)
- [`supabase/migrations/20261211_0128_ava_leads_capabilities.sql`](../../supabase/migrations/20261211_0128_ava_leads_capabilities.sql)

### Immediate schema note

```sql
ALTER TABLE lead_prospects ALTER COLUMN email DROP NOT NULL;
```

(Already included in 0126 — allows pre-contact profiles.)

## Edge worker (`ava-leads-worker`)

**What it is:** Supabase Edge Function that claims queued `automation_jobs` and runs Fleet Hunter live research without needing an open browser.

| | |
| --- | --- |
| Code | `supabase/functions/ava-leads-worker/` (`index.ts`, `pipeline.ts`, `fal.ts`, `fetchPage.ts`, `schema.ts`) |
| URL | `https://cgwgmzpcrvimoqaxgoop.supabase.co/functions/v1/ava-leads-worker` |
| Project | `bcovered` (`cgwgmzpcrvimoqaxgoop`) → Edge Functions → **ava-leads-worker** |

**How FAL is used**

1. Control Centre **Run Fleet Hunter now** → `ava_leads_create_job` + browser `POST` tick (staff JWT).
2. Worker claims the job (`ava_leads_claim_job`) with `x-data-category: live|sample`.
3. Pipeline: area news (`perplexity/sonar`) → company discovery (`perplexity/sonar-pro`) → page fetch → verify/parse (`google/gemini-3.8-flash` via OpenRouter on fal).
4. Verified companies upsert into `lead_prospects` / signals / evidence; spend logged when configured.

**Secrets (Edge Function Secrets)**

| Secret | Role |
| --- | --- |
| `BCOVERED_FAL_API_KEY` | Required for live fal OpenRouter calls (fallback name `FAL_KEY`) |
| `BCOVERED_FAL_LLM_MODEL` | Optional reader override — set to `google/gemini-3.8-flash`. Retired `google/gemini-2.5-flash` is ignored by `pickModel` in `fal-ai`, `ava-leads-worker`, and `lead-research` |
| `AVA_LEADS_CRON_SECRET` / `GROWTH_CRON_SECRET` | Cron ticks without a user JWT |
| Or DB | `ava_leads_platform_secrets.secret_key = AVA_LEADS_CRON_SECRET` |

If fal history is idle while jobs fail, check worker logs for model/availability errors before assuming the key is missing.

**Auth:** staff JWT **or** `x-cron-secret`. Always send `x-data-category` so PostgREST RLS / RPCs match the job category.

Actions: `tick`, `run_job`, `health`

Schedule (example):

```http
POST /functions/v1/ava-leads-worker
x-cron-secret: <AVA_LEADS_CRON_SECRET>
x-data-category: live
Content-Type: application/json

{"action":"tick","category":"live"}
```

### How to get 5 live leads (operator)

1. Production workspace on `/broker/lead-intelligence`.
2. Master ON → Fleet Hunter Start.
3. Regions/industries set (e.g. Gauteng).
4. **Run Fleet Hunter now** — wait for pipeline stages (often 2–8 minutes).
5. Stored Intelligence / Prospect pool shows ≥5 verified businesses; convert via drawer → CRM `/broker/leads?source=ava_leads`.

In-app: open **Usage guide** on the Control Centre header. Broker why + how: [`LEAD_INTELLIGENCE_BROKER_GUIDE.md`](./LEAD_INTELLIGENCE_BROKER_GUIDE.md).

## Client briefing PDF (email)

Branded A4 PDF from stored research + Deep enrich (`research.broker_brief`).

| | |
| --- | --- |
| Code | `src/lib/documents/prospectBrief/` |
| Client PDF | `buildProspectBriefPdf` — Download PDF / Email PDF from the prospect drawer |
| Broker guide PDF | `buildUsageGuidePdf` — Download guide PDF on the usage guide panel |
| Email | Downloads the file, then Share sheet (when the browser can attach files) or `mailto:` so the broker attaches the PDF |

## MCP capabilities (`owned_by_copilot: ava`)

See `business_capabilities` / `capabilityRegistry.ts` for `ava.leads.*`  
Handlers in `supabase/functions/bcovered-mcp/ava-leads-jobs.ts`

## Routes (Trix journeys)

| definition_id | Purpose |
| --- | --- |
| `prospect_intelligence` | Signal → discover → profile → score → proposition → allocate |
| `fleet_hunter_cycle` | Strategy cycle |
| `convert_prospect_to_lead` | Promote into existing CRM (eligibility gate) |

## Review navigation

1. `/broker/lead-intelligence` (Production) → tabs **Work · News & research · Prospects · Sources · Engine**
2. **Usage guide** → why brokers need this → **Download guide PDF**
3. Switch on → Start Fleet Hunter → **Run Fleet Hunter**
4. **Prospects** tab → **Deep enrich** → open drawer → **Client briefing** → **Download PDF** / **Email PDF**
5. Same drawer → **Convert to CRM lead** (CRM `/broker/leads?source=ava_leads` stays empty until convert)
6. **News & research** = Amazenga-style signal / citation / opportunity columns
7. fal history: [fal.ai dashboard → Recent History](https://fal.ai/dashboard/recent-history)
8. Worker logs: Supabase → Edge Functions → **ava-leads-worker** → Logs
9. `/ava/amazenga` → Broker → Morning briefing
10. `/broker/leads?source=ava_leads` — CRM after Convert
11. Brand tokens: `/broker/admin/design-system`
12. Broker write-up: [`docs/fintastic/LEAD_INTELLIGENCE_BROKER_GUIDE.md`](./LEAD_INTELLIGENCE_BROKER_GUIDE.md)

### Live run notes (11 Dec 2026)

- Root cause of idle fal: reader model `google/gemini-2.5-flash` retired on OpenRouter; worker now defaults to `google/gemini-3.8-flash` and ignores that retired id.
- `ava-leads-worker`: live research + email-optional profiles + **Deep enrich (AI)** (`enrich_profiles`) via fal / Perplexity — company overview, insurance outlook, market & competitors, broker talking points (bulk select on Prospects tab).
- Example Production cycle (job `aa43d7d1-…`): 5+ prospects stored (e.g. Fastway Couriers, X International Couriers, KasiD, UrgentGo Courier, QikTruck, Transglobal).  

## Compliance

Public research / profiling / scoring / internal propositions: automated.  
External marketing: **blocked** until `ava.leads.contact_eligible` + approval.
