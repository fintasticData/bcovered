# Implementation plan — Fintastic ABCs on B-Covered

## Done in this slice (Phase 0–1 + demos 1–3)

- [x] Register `/broker/workboard` and `/broker/admin*` routes
- [x] Capability + intention registry (DB + seed + Edge mirror)
- [x] Gate MCP calls for Ava/Russ
- [x] Ava Findings / Approvals / Results tabs
- [x] Demos: customer profile, meeting brief, approved follow-up tasks
- [x] Systems → Agents capability list
- [x] Docs under `docs/fintastic/`

## Deferred (do not start until P0 honesty)

| Demo | Depends on |
| --- | --- |
| 4 Claims investigation (Russ) | Honest claims queues / evidence |
| 5 Portfolio renewals | P0-5 renewal foundation |
| 6 Monday brokerage review | Workboard sources + renewals + commissions |

Also deferred: unified Bulk preview framework, live insurer quotes, full switchboard UI, Level-5 restricted execution.

## Align with insurance backlog

See [`../insurance/IMPLEMENTATION_BACKLOG.md`](../insurance/IMPLEMENTATION_BACKLOG.md) P0 sequence before Phase 5 orchestration.

## Where to review

| What | Path |
| --- | --- |
| Ava panel | Broker shell → Ava → Chat / Findings / Approvals / Results |
| Customer Area | `/broker/customers` → select person → ask Ava |
| Workboard | `/broker/workboard` |
| Admin Trix | `/broker/admin` |
| Capabilities | `/broker/systems/agents` |
| Sample motor (unchanged) | `/broker/quotes/sample-motor` |
