# Fintastic Connections — architecture assessment

**Project:** B-Covered (`cgwgmzpcrvimoqaxgoop`)  
**Slice:** Phase 0–1 + demos 1–3  
**Copilots:** Ava and Russ only

## Stack

| Layer | Implementation |
| --- | --- |
| Experience | React/Vite SPA on Vercel; portals under `/my`, `/broker`, `/platform` |
| Intelligence | Ava (shell + intentions) and Russ (handoff / commercial jobs) |
| Process | `src/routes/` engine + intention runners |
| Connections | `business_capabilities` / `business_intentions` + MCP jobs |
| Infrastructure | Supabase Auth, RLS, Storage, Sample/Live `data_category` |

## Dual stack note

- **Stack A (authoritative):** Supabase RPCs and MCP jobs — Connections layer sits here.
- **Stack B (demo/local):** `src/server/**` — not registered as production-ready capabilities.

## Phase 0–1 changes

1. Workboard and Admin Trix routes registered in `src/App.tsx`.
2. Registry tables + RPCs applied via migration `20261204_0104_fintastic_connections_registry.sql`.
3. Edge MCP client gates every job through `authorizeCapabilityLocal`.
4. Ava panel tabs: Chat, Findings, Approvals, Results (+ Suggestions, Jobs).
5. Flagship intentions: `customer_profile`, `prepare_customer_meeting`, `create_followup_tasks`.

## Related docs

- [CAPABILITY_INVENTORY.md](./CAPABILITY_INVENTORY.md)
- [CONNECTIONS_LAYER.md](./CONNECTIONS_LAYER.md)
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)
- [../insurance/END_TO_END_PLATFORM_AUDIT.md](../insurance/END_TO_END_PLATFORM_AUDIT.md)
