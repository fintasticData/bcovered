# Fintastic Growth — Ava Growth Radar (B-Covered reference)

Reusable inbound digital lead generation kit, demonstrated on B-Covered.

## Surfaces

| Kind | URL |
| --- | --- |
| Amazenga My Day / Growth | `/ava/amazenga` (Broker toggle) |
| Broker microsite | `/growth/b/:slug` (PoC: `naledi`, `lerato`) |
| Product landing | `/growth/cover/:slug` (PoC: `car-insurance`) |
| Public tools | `/growth/tools/:slug` |
| Growth Radar (staff) | `/broker/growth-radar` |
| Google connections | `/broker/growth-connections` |
| Lead Hunter inbound | `/broker/leads?view=inbound` |

## Amazenga (primary broker desk)

Route: `/ava/amazenga`

- **Broker** toggle: My Day includes Growth enquiries / conversions KPIs, Growth Radar strip, **Inbound Growth → Customers** grid (Customer column), and Growth recommendations.
- **Customer** toggle: personal day only — Growth nav and acquisition tools are hidden.
- Left rail **Growth Radar** (broker-only) opens the Growth desk.
- Utterances: `Open Growth Radar`, `Show inbound Growth customers`, `Show Growth recommendations`.
- Module: `src/growth/amazenga/growthMyDay.ts`

## SQL migrations

- [`supabase/migrations/20261208_0120_growth_radar_foundation.sql`](../../supabase/migrations/20261208_0120_growth_radar_foundation.sql)
- [`supabase/migrations/20261208_0121_growth_enquiry_attribution.sql`](../../supabase/migrations/20261208_0121_growth_enquiry_attribution.sql)
- [`supabase/migrations/20261208_0122_growth_metrics_jobs.sql`](../../supabase/migrations/20261208_0122_growth_metrics_jobs.sql)
- [`supabase/migrations/20261208_0123_growth_tools_and_scan.sql`](../../supabase/migrations/20261208_0123_growth_tools_and_scan.sql)
- [`supabase/migrations/20261208_0124_growth_enquiry_force_new.sql`](../../supabase/migrations/20261208_0124_growth_enquiry_force_new.sql)

## Module kit

- App code: `src/growth/`
- Amazenga My Day: `src/growth/amazenga/growthMyDay.ts`
- Calculators: `src/growth/tools/calculators.ts`
- Prerender: `scripts/growth-prerender.mjs` (runs after `vite build`)
- SEO: `public/robots.txt`, `public/sitemap.xml`
- Edge: `supabase/functions/growth-google-oauth`, `supabase/functions/growth-metrics-sync`

## Governance

- No auto-publish of insurance advice.
- No auto-launch of paid campaigns (`growth.ads.propose_campaign` is Level-4 / Approvals).
- Recommendations lifecycle: `proposed` → `approved` → `published` | `rejected`.

## Review navigation

1. `/ava/amazenga` → **Broker** view → My Day (Growth KPIs + Inbound Growth → Customers)
2. Toggle **Customer** → Growth disappears; toggle **Broker** → Growth returns
3. Rail **Growth Radar** or ask Ava: `Open Growth Radar`
4. Public: `/growth/b/naledi` → submit enquiry
5. Staff: `/broker/leads?view=inbound` → Customer Area person
6. `/broker/growth-radar` → full metrics + approvals
7. SEO: View Source after `npm run build`; `/sitemap.xml`; `/robots.txt`
