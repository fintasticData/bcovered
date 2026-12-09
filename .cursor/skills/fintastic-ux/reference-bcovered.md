# B-Covered — Fintastic-UX host notes

Companion to [SKILL.md](SKILL.md). Visual canon: [assets/fleet.png](assets/fleet.png).

## Copilot

Use **Russ** (often via **Ava** routing). Pass role, focused record, selected IDs and active step. Compact prompt on the central axis; longer work in the tabbed right-hand slide-out.

## Task adaptations

| Task | Centre | Flanks / panel |
|---|---|---|
| Fleet / selected item | Vehicle, status, photo, primary action, Russ | People, value, documents, broker; preview on the right |
| **Map / Assets & cover** | Site layout or Illustrated overview (pins + place drill-down) | Places nav; working grid under map; thin Cover/Values/History inspect — see [references/asset-map.md](references/asset-map.md); canon [map-home](assets/map-home.jpg) · [map-fleet-depot](assets/map-fleet-depot.jpg) · [map-plant](assets/map-plant.jpg) · [map-retail](assets/map-retail.jpg) |
| Renewals | Material change + next action (e.g. Ubuntu Foods · Excess +R5,000) | Wide: Expiring \| proposed; below: `WorkingQueueGrid`; drawer: `RenewalTermsTable` |
| Policies | `SelectedItemHubView` — item/customer centre, one primary CTA, Russ | Spokes: Client, Insurer/policy, Items, Renewal/requests; working grid (~6 rows, expand, ⋯ menu); right drawer for inspect |
| Business Quotes & policies | Nearest renewal decision | `RenewalCompactPanel` + Open full queue → `/broker/renewals?view=fintastic&focus=` |
| Quotes | Reference offer | Aligned premium / excess / benefits; Russ under figures |
| Claims | Active step + booking | Asset, repairer, documents |
| Concierge | Pinned service request | Eligible providers (carousel / browse) |
| **Admin Trix** | Compact work matrix (~12 rows); in-row decision hub | Thin stop inspect Overview · Related · History; Records / Activity hub tabs |
| Brokerage Workboard | Trix matrix (5–8 rows default) | Stage inspect; Work / Transactions tabs |

## Surfaces — do not mix

| Surface | Use for | Placement |
|---|---|---|
| **Centre-first (wide)** | Selected-item hub, change review, reference comparison, active claim step, policy hub | Full main workspace **above** the working grid when a row is focused |
| **Map star** | Site layout or Illustrated overview for Assets & cover | Centre workspace above the working grid; places nav left — see [references/asset-map.md](references/asset-map.md) |
| **Trix work matrix** | Concurrent staged work (Admin, Brokerage Workboard; shared kit for other boards) | Main canvas; queue-first; in-row slim hub; stop → thin inspect |
| **Working grid** | Filter, sort, multi-select, ~6-row viewport (or ~12 compact Trix), expand/collapse | Full width under the star (including under Map), or alone for Trix |
| **Record work drawer** | Customer / business / admin entity operating surface (`size="record"`) | Complete tabbed drawer over the list — see [record-work-drawer.png](assets/record-work-drawer.png) |
| **Focused-item inspect** | Thin facts while the star / map / Trix row owns the item | `size="wide"`; Overview · Related · History on Trix stops; footer reminds primary CTA stays on the hub — see [item-inspect-panel.png](assets/item-inspect-panel.png) |
| **Task form slide-out** | Discuss, Get quote, create/link/edit, media attach, Find providers, admin Create / Delegate | Narrow / results panel; Save·Cancel or streamed results |

Never put a three-column centre-first composition inside a right slide-out — it will crush. Choose Field/Expiring/Proposed table from **panel** width. News-bar demos navigate to the host page; slide-outs stay for record work, inspect, or forms — not a second star.

## Right-click → form (B-Covered)

1. Row / card / carousel **right-click** or **⋯** → `ActionCard` (landscape icon grid).
2. Action resolves against the clicked object + role + lifecycle.
3. Form actions open `RightSlideout` in the correct mode with parent ID bound; preview actions may open inspect without leaving hub focus.
4. Customer Area person row → record work drawer; item spoke / grid while hub is open → inspect; Add / Edit / Upload → task form.

Handlers are shared across Add, ActionCard, drawer chrome and Russ / Ava.

## Dual entry (renewals)

1. Customer Area → person **Policies** or business **Quotes & policies** → compact renewal → **Open full queue**.
2. Broker → **Renewals** → star + working grid with `?focus=` and session-restored filters.

## Code map

- Module: `src/fintastic-ux/`
- Shared Trix kit: `src/trix/` (grid, route stops, stop inspect, work contracts) — re-exported by broker workboard and Admin
- Admin Trix: `src/broker/admin/` — `/broker/admin` · `/broker/admin/records` · `/broker/admin/activity`
- Brokerage Workboard: `src/broker/workboard/` — `/broker/workboard`
- Demo links: `fintasticDemoLinks.ts` → `FintasticDemoHost` / `FintasticNewsBar` / Demo Studio / updates `fintastic-drawers`
- Demo data: `renewalsDemo.ts` (≥9 rows; Ubuntu Foods = `r1`)
- Terms table: `RenewalTermsTable.tsx`
- Compact drawer panel: `RenewalCompactPanel.tsx`
- Working grid: `WorkingQueueGrid.tsx`
- Change review star: `ChangeReviewView.tsx`
- Policy hub: `SelectedItemHubView.tsx` on policy detail Overview
- Slide-out: `src/broker/shared/RightSlideout.tsx` (`size="record"` | `wide` | `default` | `results`)
- Landscape action card: `ActionCard.tsx`
- Inspect deep-link: `YourPageView` `?item=&panel=1` (or tab name)
- View switch: `?view=fintastic` via `useLayoutView` / `ViewModeToggle`
- Map view (intended; not yet in app): Assets & cover **List | Cards | Map** → `?view=map` or `?layout=map` with optional `place=` / `item=` / `panel=`
- Policies queue type: `?queue=policies|requests` (layout still uses `view`)
- Record drawer: `/broker/customers/people/{VIP_PERSON_ID}` (Naledi)
- Item inspect: `…/your-page?view=fintastic&item=Toyota%20Fortuner&panel=1`
- Task form: `/broker/concierge/providers?job=1&personId={VIP_PERSON_ID}`
- Renewals: `/broker/renewals?view=fintastic&focus=r1`
- Policies: `/broker/policies?view=fintastic`
- Business bridge: Customer Area → Businesses → Ubuntu Foods → Quotes & policies
- **Map demos (intended paths — build when implementing asset-map):**
  - Thali House Map (illustrated overview + portable phone): `/demo/my/business?view=map` (or business-page Assets & cover → Map) — cold room @ Woodstock; phone typically used @ Woodstock + Claremont
  - My home & belongings Map: personal Assets & cover `?view=map&item=Laptop` — laptop typically used @ Home + Work
  - Fleet depot Site layout / illustrated: logistics Assets & cover → Map — see [map-fleet-depot.jpg](assets/map-fleet-depot.jpg)
  - Retail / plant variants: same shell — [map-retail.jpg](assets/map-retail.jpg), [map-plant.jpg](assets/map-plant.jpg)
- Map contract: [references/asset-map.md](references/asset-map.md)

## Media attach (generally available)

Use [`MediaAttachPanel`](../../src/components/MediaAttachPanel.tsx) for one-or-more images, PDFs and docs (`uploadMediaMany` → BCovered media buckets). Bind `ownerTable` / `ownerId` (e.g. `policy_covers` + policy id). Place on Documents spokes, **Add document · {record}** drawers, ActionCard **Upload files**, and inspect drawers. Single form fields still use `MediaField`.

Reuse host branding (`brand-*` / navy), permissions and the same handlers from Add, menu, drawer and copilot. Never invent a parallel design system.
