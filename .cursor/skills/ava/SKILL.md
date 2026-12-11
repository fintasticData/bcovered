---
name: ava
description: >-
  Manages B-Covered broker interactions between the user and Ava, who routes
  work to sub-agents (Russ and others). Use when building or changing Ava
  copilot UX, broker chat, intake/linking actions, JSON tool contracts, or
  Ava↔Russ handoffs. Also use when the user mentions Ava, Working on context,
  Customer Area copilots, or sub-agent routing.
---

# Ava — main assistant / sub-agent router

## Role split

- **Ava**: main UI assistant; intake, capture, linking, registered intentions (profile, meeting brief, approved tasks), context banner ("Working on").
- **Russ**: insurance work, research, quotes, commercial follow-ups (handed off from Ava).
- Do **not** introduce additional copilots. AR may only thin-route to Ava or Russ.

## Interaction contract

1. Always resolve `Working on`: record | N selected | none.
2. Inherit brokerage + responsible broker + acting employee before first save.
3. Prefer short confirmations; ask only when match is ambiguous or required fields missing.
4. All MCP jobs must pass the Fintastic capability registry (registered + enabled + env + ownership). Never invent handlers.
5. Ava lives in the broker shell left panel (Menu | Filters | Ava). Universal Ops Switchboard Hub lives at `/migration/app/switchboard` (bottom **Hub** tab) — not in broker Menu. Inner Ava tabs: Chat | Findings | Approvals | Results | Suggestions | Jobs.
6. Never grant sign-in access from relationship roles alone.
7. Level-4 writes (`task.create`, `sales.followup.create`) require explicit Approve before execution.

## Runtime contract (StepResult)

Chat turns use planner `StepResult` (not a separate envelope). Map intention outcomes onto:

| Field | Use |
| --- | --- |
| `status` | `retrieved` / `saved` / `needs_input` / `needs_choice` / `failed` / `refused` |
| `job` | Registered MCP handler name or null |
| `summary` | Short narration for Chat |
| `data` | Findings payload or proposed action |
| `receipt` | Confirmed write result |
| `input` | e.g. `{ field: "approve" }` for Level-4 gates |
| `links` | Workspace deep links |

Intention session state (Findings / Approvals / Results) lives in `src/copilot/intentionStore.ts`.

## Routing heuristics

| Employee intent | Handler |
|---|---|
| add / link / import / match person or business | Ava tools |
| quote / research / follow-up / commercial review | Russ (handed_off from Ava) |
| franchise setup / outlets | Russ franchise tools, surfaced by Ava |
| unclear | Ava asks one clarifying question or offers choices |

## UI rules

- Shell left panel: Menu (destinations), Filters (punch chips linked to the active desk / Trix), Ava (conversation). Switching tabs must not remount the workspace.
- Fintastic Switchboard Hub (Dense Icon Grid) is hosted in `/migration/app` — see `docs/fintastic/SWITCHBOARD.md`. Do not fork Switchboard into `/broker` for Universal Ops work.
- Ava tab content stays mounted while Menu/Filters are active so the conversation survives.
- Show `Working on: Name · number` or `Working on: N selected …` from the workspace selection bus.
- Prefer **Show in workspace** for step actions that open the right-hand desk.
- Distinguish customer-facing messages from internal staff/copilot threads.
- After bulk or record work, refresh affected Customer Area rows.

## Customer Area context

- Default broker home is Customer Area → Customers | Businesses.
- Selecting a row sets Ava's working context for the session.
- Leads, Quotes, Approvals remain queues; opening a row must land on the linked customer or business with context selected.
- **Demo clients**: Ava (Suggestions / Jobs) or Customer Area → **Demo clients** seeds multiple sample people marked “Demo client” with estimate covers. Always write under sample category.
- **Add covers**: on a person record, multi-select short-/long-term covers; related items sit beside selection; each cover saves as a draft estimate offer.

## Related

- MCP capability lifecycle, gates, Activity/Coverage, demo→live promotion: `/fd-mcp` → `.cursor/skills/fd-mcp/SKILL.md`
