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

Also deferred: unified Bulk preview framework, live insurer quotes, Level-5 restricted execution.

## Switchboard (Phase 0 + 1)

- [x] Terminology: Compact Adaptive Surfaces = Switchboard layout modes — [`SWITCHBOARD.md`](./SWITCHBOARD.md)
- [x] Dense Icon Grid host in **`/migration/app`** (`src/migration-app/switchboard/`) — not `/broker` (Universal Ops freeze)
- [ ] Follow-on: Overview / Matrix / Select modes, contextual drill, Ava-generated response boards

## Align with insurance backlog

See [`../insurance/IMPLEMENTATION_BACKLOG.md`](../insurance/IMPLEMENTATION_BACKLOG.md) P0 sequence before Phase 5 orchestration.

## Where to review

| What | Path |
| --- | --- |
| Switchboard Hub | `/migration/app/switchboard` · bottom tab **Hub** |
| Ava panel | Broker shell → Ava · Migration App → `/migration/app/ava` |
| Customer Area | `/broker/customers` → select person → ask Ava |
| Workboard | `/broker/workboard` |
| Admin Trix | `/broker/admin` |
| Capabilities | `/broker/systems/agents` |
| Sample motor (unchanged) | `/broker/quotes/sample-motor` |
| Architecture note | [`SWITCHBOARD.md`](./SWITCHBOARD.md) |
