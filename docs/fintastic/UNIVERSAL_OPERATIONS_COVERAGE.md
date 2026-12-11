# Universal Operations — capability coverage matrix

Status key: **Implemented** (MCP + usable) · **Demo** (browser/sample only) · **Partial** · **Missing** · **Planned**

Six validation journeys for `/migration/app`.

| Journey | Primary capabilities | Coverage | Notes |
| --- | --- | --- | --- |
| 1. Concierge onboarding | concierge profile / assets / policies APIs; planned `migration.app.concierge.*` | Partial | Existing `/my/concierge` APIs; new shell reads them |
| 2. Multi-asset portfolio review | policies.list, items, surface.valuations.*, planned intelligence | Demo / Partial | Surface PoC patterns; live valuations often sparse |
| 3. Bulk fleet import + quotation | QE generate/compare; fleet workspace | Partial | Grouped vs parallel per QE personal/commercial rules |
| 4. Ava lead discovery + allocation | `ava.leads.discover_businesses`, enrich, score, assign, list_prospects | Implemented | First E2E on `/migration/app`; Control Centre remains |
| 5. Policy renewal + comparison | `ava.renewals.*`, `ava.offers.*`, `qe.compare_quotes` | Demo / Partial | Migration Ava Polo journey; promote carefully |
| 6. Claim + service-provider coordination | claims.create, service provider RPCs, concierge_requests | Partial | Broker/customer concierge exist; wire as Process View |

## Building-block readiness

| Block | Status | Evidence |
| --- | --- | --- |
| Item | Partial → Implemented in app kit | UniversalItemView + entityConfig |
| Collection | New | `work_collections` + DynamicCollectionView |
| Relationship | Partial | entityConfig related types; Surface RELATIONSHIP_REGISTRY as reference |
| Action | Partial | actionMatrix + capability gate |
| Process | Partial → Implemented for leads | automation_jobs + JobMonitor |
| Journey | Planned / Partial | Concierge + event stubs |
| Automation | Partial | automation_jobs / rules (Ava Leads); extend |

## Review navigation

| Surface | Path |
| --- | --- |
| Migration App | `/migration/app` |
| MCP console | `/migration/mcp` |
| Lead Intelligence | `/broker/lead-intelligence` |
| Marketing (frozen) | `/migration` |
| Broker Customer Area (frozen) | `/broker/customers` |
