# Migration Ava — handover (My Day · view protocol · lead regression)

## Routes

Canonical paths live in `src/lib/routes.ts`. Old `/migration/...` links redirect here. The former InsureFlow demo is the Development environment at `/dev`, gated by `site_access_roles` ([`20261228_0143_site_access_roles.sql`](../../../../supabase/migrations/20261228_0143_site_access_roles.sql)). The system owner manages roles at `/account/settings?panel=users`.

| Path | Purpose |
| --- | --- |
| `/ava` | Ava desktop: permanent **My Day** + work tabs + Ava rail |
| `/ava/desk/:threadId` | Reopen a persisted local thread |
| `/mcp` | MCP Capabilities / Activity / Coverage (operator, developer or system owner) |
| `/broker/ava-desk` | Same desk inside broker shell |
| `/ava/surface` | **Ava Surface V1** experimental adaptive workspace (does not replace this desk) — see [`src/ava/surface/HANDOVER.md`](../../../ava/surface/HANDOVER.md) |

## Regression fix (Lerato · lead oriented view)

| Field | Value |
| --- | --- |
| Role | Broker (Demo as Lerato Molefe) |
| Workspace mode | Browser · Demo |
| Requested tool | `ava.workspace.open_view` · domain `leads` |
| Handler | [`services/openView.ts`](services/openView.ts) → [`services/leadsBook.ts`](services/leadsBook.ts) `queryBrokerLeads` → `listLeads` |
| Rendered tab | **Leads** queue tab · component `leads_followup_grid` |
| Model | Chip = `chip`; typed paraphrase = local classify `text`; Flash = Edge `/interpret` · env `BCOVERED_FAL_LLM_MODEL` (default `google/gemini-3.8-flash`) |

**Failing path was:** Build my own view → free text fell through to `falApi.answer` chat with empty **My call list**.  
**Fixed path:** pending `build_view` + classify / chip / Flash interpret → shared `openView` → broker book leads on the board.

## My Day

- Permanent pinned first tab (`kind: 'my_day'`) for every session; cannot close.
- Role widgets: customer / broker / manager / admin / other via [`services/myDay.ts`](services/myDay.ts).
- Persist: `ava_my_day_widget_instances` + team defaults (SQL [`20261208_0115_ava_my_day_widgets.sql`](../../../../supabase/migrations/20261208_0115_ava_my_day_widgets.sql)).

## View protocol

1. Pending activity `build_view` in store (chip / + / speech / text).
2. Exact chips skip Flash; free text uses local classify then optional `falApi.interpret`.
3. Server validates capability; app queries and mounts registered components.
4. Zero rows = success + Clear filters / Change scope; permission failure distinct.
5. MCP run log: source, role/mode, model id, tool, component, outcome (no raw PII).

## Choice-first chips

| State | Choices |
| --- | --- |
| My Day | Leads · Renewals · Build a view |
| Build a view | Leads · Renewals · Claims · Quotes · More (endorsements/documents/valuations) |
| Lead workspace | Due today · Group by stage · Save view |
| Selected renewal | Compare · Prepare option (Send gated on selection) |

**Stale chip:** Send Option A with **No client selected** → blocked recovery (does not send Polo).

## Seven STI templates

Idempotent seed: `seedSevenStiTemplates` — Lead follow-ups, Motor renewals, Quote comparison, Claims follow-up, Endorsements, Documents, Valuations.

## Model configuration (no secrets)

| Key | Resolved default |
| --- | --- |
| `BCOVERED_FAL_LLM_MODEL` | `google/gemini-3.8-flash` |
| `BCOVERED_FAL_LLM_FALLBACK` | `google/gemini-3.5-flash` |
| Interpret route | `POST /functions/v1/fal-ai/interpret` (authenticated) |

Vitest uses **simulated** local classify (`text` / `chip`). Live Gemini runs require signed-in fal + secret.

## SQL

- [`supabase/migrations/20261208_0115_ava_my_day_widgets.sql`](../../../../supabase/migrations/20261208_0115_ava_my_day_widgets.sql)

```sql
CREATE TABLE public.ava_my_day_widget_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.organisations(id),
  user_id uuid NOT NULL,
  role_key text NOT NULL,
  layout_version int NOT NULL DEFAULT 1,
  widget_type text NOT NULL,
  position jsonb NOT NULL DEFAULT '{}'::jsonb,
  size jsonb NOT NULL DEFAULT '{"w":1,"h":1}'::jsonb,
  bindings jsonb NOT NULL DEFAULT '{}'::jsonb,
  data_category text NOT NULL DEFAULT 'sample'
    CHECK (data_category IN ('sample', 'live')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

Applied on **bcovered** (`cgwgmzpcrvimoqaxgoop`) via Supabase MCP as `ava_my_day_widgets_0115`.

## Tests

`npx vitest run src/pages/migration/ava/__tests__/migrationAva.test.ts` — includes lead-oriented sentence + paraphrases + chip parity + Send Option A gate + My Day + seven templates.

## Review navigation

1. Demo as **Lerato** → `/ava` → My Day → **Build a view** → **Leads** (0 typed) and typed “i want a lead oriented view”.
2. Board shows **Leads** tab with broker book rows (same stages as `/broker/leads`).
3. Hide Ava → reopen → conversation + tab preserved.
4. MCP activity drawer for model/tool/outcome.
5. No client selected + Send Option A → blocked.
6. Manager/customer roles: My Day widgets differ; customer cannot open broker leads.

## Primary changed files

- `services/openView.ts`, `leadsBook.ts`, `myDay.ts`, `contextActions.ts`, `migrationTurn.ts`
- `avaWorkspaceStore.ts`, `types.ts`, `AvaSideChat.tsx`, `DeskCanvas.tsx`, `ObjectHost.tsx`, `AvaWorkspacePage.tsx`
- `lib/fal/api.ts`, `supabase/functions/fal-ai/index.ts`
- `services/starterPacks.ts`, `viewTemplates.ts`, `viewDb.ts`, `availability.ts`
- `supabase/migrations/20261208_0115_ava_my_day_widgets.sql`
- `__tests__/migrationAva.test.ts`, this handover
