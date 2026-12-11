# Fintastic Dynamic Switchboard

**Host:** [`/migration/app/switchboard`](../../src/migration-app/switchboard/) — Universal Ops shell  
**Code:** `src/migration-app/switchboard/`  
**Principle:** Intention and capability access — not a second navigation product.

Compact Adaptive Surfaces are **layout modes** of this Switchboard. Do not implement them as a separate system.

> **Freeze:** Framework Switchboard work lives under `/migration/app` only. Do not fork into production `/broker/*` for this programme ([`UNIVERSAL_OPERATIONS_FRAMEWORK.md`](./UNIVERSAL_OPERATIONS_FRAMEWORK.md)).

## Evolution

| Original Switchboard | Evolved Switchboard |
| --- | --- |
| Nine navigation buttons | Adaptive, compact icon grids |
| Static labels | Live counts (honest sources only) |
| Contextual submenus | Dynamically generated capabilities (follow-on) |
| Navigate to a page | Expand a workspace (follow-on) |
| Select a function | Select items or collections (follow-on) |
| Fixed arrangement | Personalised, role-based layouts (follow-on) |
| Manual navigation | Manual or Ava-driven navigation (follow-on) |

## Layer distinctions

| Layer | Role |
| --- | --- |
| **Switchboard** | Intention and capability access; see, select, initiate |
| **Surface** | Presentation (`/ava/surface` stays experimental Surface) |
| **Trix** | Journeys / route stops (Process board) |
| **DOTS** | Organisational intelligence and digital twins |
| **Ava** | Intelligence and orchestration (rail + `/migration/app/ava`) |
| **MCP** | Governed business capability access |

Tiles resolve from Universal Ops destinations and honest metrics. Never invent ad-hoc handlers.

**Matrix Switchboard mode ≠ Trix.** Matrix is a compact status cross-tab. Trix keeps circular journey stops on the Process board.

## Layout modes

| Mode | Mockup | Status |
| --- | --- | --- |
| **Hub** | Dense icon grid | Phase 1 — `/migration/app/switchboard` + bottom **Hub** tab |
| **Overview** | Mini dashboard tiles | Follow-on |
| **Matrix** | Category × status table | Follow-on |
| **Select** | Multi-select + bulk actions | Follow-on |

## Phase 1 behaviour

- Destinations: My Day, Collections, Prospects, Jobs, Approvals, Process board, Journeys, Concierge, Vehicles, Quotes, AI Helpers, Ava, Demos, Help, MCP.
- Honest badges only: collections count, running jobs, prospect collection size, DEMO quote/vehicle counts, jobs needing review.
- No fabricated deltas when a source is empty or unavailable.
- Tile click navigates inside `/migration/app` (or `/migration/mcp`).
- Contextual drill and Ava-generated response boards are Phase 2+.

## Review

| What | Path |
| --- | --- |
| Switchboard Hub | `/migration/app/switchboard` or bottom tab **Hub** |
| Ava | `/migration/app/ava` · desktop Ava rail |
| My Day | `/migration/app/my-day` |
| Process (Trix-style) | `/migration/app/process-board` |
| MCP console | `/migration/mcp` |
| Package handover | `src/migration-app/HANDOVER.md` |

## Related

- Universal Ops: [`UNIVERSAL_OPERATIONS_FRAMEWORK.md`](./UNIVERSAL_OPERATIONS_FRAMEWORK.md)
- Connections: [`CONNECTIONS_LAYER.md`](./CONNECTIONS_LAYER.md)
- Implementation: [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md)
