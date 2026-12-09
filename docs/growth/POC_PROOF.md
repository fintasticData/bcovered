# Growth Radar PoC proof path

## Published assets

1. Broker microsite: `/growth/b/naledi`
2. Product landing: `/growth/cover/car-insurance`
3. Tool: `/growth/tools/excess-compare`

## Enquiry → opportunity

1. Open `/growth/b/naledi` (sample).
2. Submit enquiry with name, phone or email, and POPIA consent.
3. Staff sign-in → `/broker/leads?view=inbound` — row shows `growth_microsite` attribution and page path.
4. Open Customer Area person → follow-up task already created by `app.create_enquiry`.
5. Create / advance quotation via existing quote panels or DemoAdvanceBar on sample leads.
6. On policy activation (demo), record conversion in attribution / Radar totals (seeded commission metrics illustrate the funnel).

## Indexing eligibility

1. `npm run build` emits prerendered HTML under `dist/growth/.../index.html` with unique title, description, canonical, JSON-LD.
2. `/robots.txt` allows `/growth/` and disallows `/broker/`, `/ava/`, etc.
3. `/sitemap.xml` lists the three PoC URLs.
4. Verify with View Source (not only DevTools after hydrate) and Search Console URL Inspection once GSC is connected.

## Approvals

- Growth recommendations on `/broker/growth-radar` require Approve before Publish.
- Campaign-type recommendations stay held (no Ads spend without Level-4).
