# Ava Surface — database handover pack

**Source of truth:** Live Supabase `cgwgmzpcrvimoqaxgoop` (bcovered) + `supabase/migrations/`  
**Machine registries in app:** `src/ava/surface/data/entityRegistry.ts`, `capabilityRegistry.ts`, `componentRegistry.ts`, `processRegistry.ts`  
**Human map:** [docs/insurance/INSURANCE_DATA_MODEL.md](../insurance/INSURANCE_DATA_MODEL.md)

## Core entities (reconciled)

| Entity | Table | PK | Tenant | Sample/live |
| --- | --- | --- | --- | --- |
| Organisation | `organisations` | id | root | n/a |
| Person | `persons` | id | yes | yes |
| Business | `business_profiles` | id | yes | yes |
| Policy | `policies` | id | yes | yes |
| Policy version | `policy_versions` | id | yes | yes |
| Insured item | `insured_items` | id | yes | yes |
| Valuation | `insured_item_valuations` | id | yes | yes (often sparse) |
| Claim | `claims` | id | yes | yes |
| Renewal / service | `policy_service_requests` | id | yes | yes |
| Lead | `leads` | id | yes | yes |
| Document | `customer_documents` | id | yes | yes |
| Capability | `business_capabilities` | capability_key+version | n/a | env flags |

## Cardinalities (logical)

```
organisation 1──* person
person 1──* insured_item
person 1──* policy (via policy_cover)
policy 1──* policy_version
policy_version *──* insured_item (via policy_version_items)
insured_item 1──* valuation
policy 1──* claim
policy 1──* policy_service_requests (renewals/endorsements)
```

## Surface tables (0116)

See [supabase/migrations/20261208_0116_ava_surface_prefs.sql](../../supabase/migrations/20261208_0116_ava_surface_prefs.sql)

- `surface_components` — allowlisted renderers  
- `surface_workspace_prefs` — layout/theme/density/width  
- `surface_saved_workspaces` — saved adaptive views  
- `surface_bulk_jobs` — governed bulk with idempotency  

## Capability gaps relevant to Surface PoC

| Gap | Impact |
| --- | --- |
| Personal valuations often empty live | Over-insured demo uses synthetic fixtures; live mode refuses demo-only tools |
| No `policies.expiry_date` | Renewals use service requests / demo horizon |
| QE compare_quotes missing until key live | Chart/compare use demo analytics capability |

## Security

- No service-role keys in frontend or model context  
- Ava receives registry **references**, not full schema dumps per turn  
- RLS on Surface prefs/saved/bulk via `organisation_memberships.tenant_id`  
- `data_category` sample/live isolation retained  
