---
name: fintastic-ux
description: >-
  Builds and reviews Fintastic star-view / centre-first screens and Trix
  (Fintastic Matrix Solution) workboards: role, focused record, decision and next
  action; horizontal route stops; Admin Trix / Brokerage / Individual / Business
  boards; relationship cards; carousel; contextual Add; landscape ActionCard
  right-click menus; three right-hand modes (complete record work drawer, thin
  focused-item inspect, task forms); working grids; dual entry (record drawer vs
  full queue); asset map, illustrated overview, site layout, places of use,
  portable items, Map view beside List and Cards; renewals, policies, business,
  quotes, claims, concierge and administration adaptations; mobile stack.
  Use when designing or implementing Fintastic-UX, Trix, Admin Trix, work matrix,
  fleet cover, star view, centre-first layouts, carousels, right-click action
  cards, slide-out forms, asset maps or illustrated overviews.
---

# Fintastic-UX

Start with the acting role, focused record, decision and next action. Use the accepted [fleet screen](assets/fleet.png) as the visual reference. Reuse the host product’s branding, permissions, data model and components.

## Switchboard vs Surface vs Trix

| Layer | Use for | Not for |
| --- | --- | --- |
| **Switchboard** | Intention and capability access in `/migration/app/switchboard` (Hub / Overview / Matrix / Select modes) | Replacing Trix journey stops, Ava Surface, or production `/broker` Menu |
| **Surface** | How records and results are presented (`/ava/surface` experimental engine) | A second navigation tree |
| **Trix** | Concurrent work instances with small circular route stops | Compact status Matrix mode on the Switchboard |

Compact Adaptive Surfaces are Switchboard **layout modes**, not a separate product. Architecture: `docs/fintastic/SWITCHBOARD.md`.

## Compose the star view

Treat the star as a visual arrangement of record relationships. Use existing links and IDs. Place the record title, workflow-specific status, dominant photo or evidence, primary action and compact copilot prompt down one central axis. Flank it with small related cards for people, values, documents or activities. Use the outer right edge for a selected preview or work panel. Keep the centre identifiable while the panel is open. Use factual amounts or a document preview when those are the subject. Choose statuses from the current workflow.

Use a user-controlled carousel to browse comparable objects. Label each thumbnail and provide keyboard, arrow and swipe navigation. Update the hero, actions and copilot together when the record changes. When browsing evidence for a pinned claim, change only the evidence. Keep grids for filtering, sorting and multi-select. Separate the focused row from checked records. Expose bulk scope with an explicit count.

**One primary CTA per view** — e.g. a single **Discuss renewal** on the star and a single **Discuss renewal** on the compact drawer (never two Discuss buttons in the same composition).

## Working grid contract

Place the working grid under the star (or alone when the star is collapsed). Default body height shows about **six** rows, adapting within **five to eight** visible rows where space permits. One or two results use natural height. Keep the toolbar and column headers sticky while the body scrolls. Support search, status and date-range filters with active chips, **Clear filters**, and a count such as **7 of 24 renewals**.

**Expand grid** gives the queue the available workspace height and reduces the star to a compact focused-record summary. **Collapse grid** restores the star and the previous grid scroll position. Preserve filters, sorting, checked IDs and focus across expand/collapse.

Keep **focused** ID separate from **checked** IDs. Show bulk count explicitly; if filters hide checked rows, report how many are hidden before a bulk action. Label the header checkbox with its actual scope (filtered vs all). Distinguish **No renewals yet** from **No renewals match these filters** (latter offers Clear filters).

### Queue-first / in-row star

When the table is the star of the page (e.g. My Business Assets & cover):

- Host the compact centre hub (`SelectedItemHubView`) **inside the expanded row** — do not place a hub band above the grid.
- One expanded row at a time; focused ID stays separate from checked IDs.
- Cap expander height with internal scroll so nearby rows remain scannable.
- Right drawer stays **thin focused-item inspect**; never nest a full centre-first star in the drawer.
- Classic / non-Fintastic mode may open the drawer on row open without an in-row hub.

## Trix (Fintastic Matrix Solution)

**Trix** means Fintastic Matrix Solution: each work row has its own horizontal route of small, actionable circular stops. Different journeys, current decisions and destinations are visible together. Organisation hierarchy controls scope. The work matrix occupies the main canvas.

### When to use which surface

| Surface | Use when |
|---|---|
| **Centre-first star** | One focused record with relationship flanks (fleet item, renewal change, policy hub) |
| **Map star** | Places and assets of use |
| **Trix work matrix** | Many concurrent work instances with staged journeys (Admin, Brokerage Workboard, and boards that reuse the shared kit) |
| **Queue-first in-row hub** | Table is the star; slim decision summary expands inside the focused row |

Admin Trix, Brokerage Workboard and future Individual / Business boards **reuse the same Trix kit** (`src/trix/` or board re-exports). Register board-specific work types; do not fork grid/stop/drawer behaviour.

### Compact Trix density

- Standard working grid: about **six** rows (five to eight).
- **Compact Trix** (Admin Workboard default): about **twelve** visible single-line rows on a desktop viewport comparable to the approved Admin mockup. Slim header, compact Create, sticky column headings.
- Keep item, route and next action readable when the thin drawer is open.

### Trix columns (Admin default)

Selection · work item · branch · type · case journey (route stops) · owner · next action · overflow. Support sorting, search, scrolling, expansion and configurable secondary columns. Group by branch→team, owner, type→current stop, customer/organisation, or due date where applicable.

### Route stop visuals

| State | Visual |
|---|---|
| Completed | Checked circle |
| Current | Outlined ring |
| Upcoming | Hollow point |
| Blocked | Explicitly labelled blocked |

Reserve chip colours for **work types**, not stop state. Circles need generous hit targets, accessible names and keyboard focus. Routes may differ in length and end early.

### Trix interaction contract

| Target | Result |
|---|---|
| Row or work-item name | Focus the case; expand slim inline decision summary (subject, context, one primary action) |
| Circle | Open thin stop inspect for that **exact** instance and stage; highlight the selected circle independently of the workflow current stop. **Inspection never advances a route** |
| Type chip | Filter to comparable work; reveal stage labels for that type |
| Checkbox | Add/remove from bulk selection only; independent of row focus. Distinguish select-visible vs select-all-filtered |
| Right-click or ⋯ | Same ActionCard with explicit target: row → case, stop → stage, selection → named records |
| Drawer close / back | Restore focus, scroll, filters, sorting, group expansion and selection. Another circle updates the same drawer. Mobile: full-width detail with vertical stops |

### Stop inspect drawer (thin)

Header: subject · work type · stop. Tabs: **Overview · Related · History**, stacked vertically.

- Completed stop → outcome; current → decision + permitted actions; blocked → reason + responsible party; upcoming → prerequisites.
- **Related:** linked entities, evidence, documents, child work; expose **+ Add related** (Create new / Link existing) with scope, parent, customer, broker and stop prefilled.
- **History:** transitions, actor, timestamp, evidence used.
- Footer: primary action stays on the in-row hub when the hub owns the decision; drawer actions call the **same handlers** as ActionCard and copilot.

### Bulk and scope

Offer only actions common to every selected record. Show target count before apply. Right-clicking a selected row operates on the named selection; right-clicking an unselected row targets that row alone. Recheck eligibility on submit; report per-record outcomes; retry eligible failures without duplicating completed work. Changing authorised branch/scope clears ineligible selections. Server authority always wins over UI filters.

### Copilot on Trix

Pass active role, authorised scope, filters, selected records, work instance and selected stop. Copilot may propose or invoke the same permitted actions with the same confirmation behaviour as the UI.

### B-Covered Trix entry points

| Board | Path |
|---|---|
| Admin Trix (Workboard default) | `/broker/admin` · Records `/broker/admin/records` · Activity `/broker/admin/activity` |
| Brokerage Workboard | `/broker/workboard` |

## Dual entry points

The same record can open from a **customer/business drawer** (compact) or the **full queue** (star + working grid).

- From a record drawer: show a compact detail panel; closing returns to that record.
- **Open full queue** navigates to the queue with the same ID focused. Restore prior queue filters from session/URL when present. If those filters exclude the focused record, show that explicitly and offer **Show this renewal** (or equivalent).

Use the same identifiers for both entry points.

## Composition by panel width

Choose composition from the **panel’s available width**, not only the viewport. A wide desktop can still host a narrow drawer.

| Width | Renewals / change review |
|---|---|
| Wide main workspace (≥ ~52rem container) | Three-column star: Expiring \| Decision + Russ \| Proposed |
| Narrow drawer / constrained panel | **Field / Expiring / Proposed** table (excess first); stack labelled values when even narrower |

Never put a three-column centre-first star inside a right slide-out.

## Click semantics

| Interaction | Result |
|---|---|
| Click row body | Focus that record in the star; keep queue position; keyboard Enter/Space equivalent |
| Click row body (queue-first) | Toggle expand + focus; render in-row hub (not a hub above the table) |
| Click checkbox | Toggle bulk selection only; keep focus and copilot context |
| Click linked policy, person or document | Open that object in the right-hand drawer; keep parent focus |
| Click supporting card | Inspect the named relationship for the focused record |
| Click Add or Edit | Open drawer form with parent already bound; heading names the target |
| Right-click or ⋯ | Credit-card ActionCard beside the target; role/lifecycle aware |
| Click column heading | Sort that column; show direction |
| Details / `?panel=` (queue-first) | Open thin inspect drawer; keep the row expanded |

Nested controls stopPropagation so checkbox/link/menu never also fire row focus. Bind draft forms to the record ID captured at open until save or cancel.

## Add in context

Place a compact, labelled + Add vehicle in the fleet toolbar, + Add document on the vehicle’s Documents card, or + Assign provider on a concierge request. Use a short chooser if several child types are available. Offer Create new and Link existing where both relationships are supported. Inherit the account and parent ID from the initiating control and show that context in the form header. Bind an open draft to that original target throughout editing.

## Right-click ActionCard

Right-clicking the centre, a related card, a carousel item or a grid row opens a thin landscape credit-card-shaped pop-up near the pointer (`ActionCard`). Use a small grid of labelled icons (about three columns). Resolve actions against the **clicked object**, role, permissions and lifecycle — not against bulk-checked rows unless the action is explicitly bulk. Examples: fleet manager requests cover on Van 04; broker requests invoice; driver adds inspection photo; broker opens Create offer / Add covers / Preview page on a customer.

Expose the same menu through a visible **⋯** and keyboard. Keep the card inside the viewport; Escape / outside-click dismisses and restores focus to the initiating control. Nested controls stopPropagation so the card never also fires row focus.

**ActionCard → form handoff:** choosing an action that needs a panel closes the card and opens the matching right-hand form (task, tab, and bound record ID already set). Do not nest a second menu inside the drawer for the same action set.

## Right-hand forms — three modes

Use **one** `RightSlideout` host. Choose mode from purpose, not from viewport alone. Visual canon: [record work drawer](assets/record-work-drawer.png) vs [item inspect panel](assets/item-inspect-panel.png).

| Mode | Size | When | Completeness rule |
|---|---|---|---|
| **Record work drawer** | `size="record"` (~65vw) | Customer / business / account is the focused work surface (list behind, no centre-first star) | **Must feel complete** — identity, lifecycle, next action, tabs with counts, overview facts, related timelines |
| **Focused-item inspect** | `size="wide"` / `default` | Star / centre hub already owns the item; panel is a selected preview | **Intentionally thin** — facts, gaps, deep tabs only. Footer: *Primary action stays in the centre hub.* Never duplicate the star CTA |
| **Task form** | `default` / `wide` / `results` | Create, link, edit, Get quote, Discuss, Find providers, attach media | Lead with task + target; Save / Cancel (or stream results); bind draft to the ID captured at open |

### Record work drawer (complete)

Lead with the person or business name as title and a short working-on line (ID + workflow status). Place role-aware header actions (e.g. Concierge requests, Create job, Service providers) and secondary row actions (Preview / Share page, Add covers, **one** primary CTA such as Create offer). Show lifecycle badges and a status banner when a sale / offer / cover date is active.

Tabs carry the full operating set with counts where useful, e.g. Overview · Items & cover · Policies · Financials · Claims · Quotes & decisions (n) · Activity & documents (n). Overview includes: items summary with jump buttons, labelled fact grid (client number, assigned to, mobile, account, stage, referral, email, first enquiry), **What happens next**, collapsible enquiries, and referred / handled / sold timeline. Closing returns to the list row that opened it.

### Focused-item inspect (thin by design)

Header is the item label + type · details. Tabs stay short: Overview · Cover · Documents · Activity · Quote (only those that apply). Overview is a compact labelled grid (Status, Value, Premium, Insurer / policy) plus gap alerts. Leave empty space rather than inventing filler cards that belong on the star. Closing dismisses the panel only — **keep the hub focused** on the same item.

### Task form

Header names the task and target (*Add document · Toyota Fortuner*). Open on the relevant tab (Details, Documents, Activity). Keep Save and Cancel reachable. Reuse the same handler from Add, ActionCard, drawer and copilot. On save refresh the affected relationship, count, grid and preview. Preserve input on failure; prevent duplicate saves. Prompt on unsaved edits before replacing the drawer. Restore focus, selection, filters and scroll on close.

**Never** put a three-column centre-first star inside any right slide-out.

## Adapt by task and size

For renewals, flank the central change with expiring and proposed terms; working grid below; compact Field/Expiring/Proposed table in drawers. For policies, centre the focused policy with next action and Russ; spokes for schedule, requests, premium and claims. For business Quotes & policies, show the nearest renewal compact panel and **Open full queue**. For quotes, centre the reference offer and align premiums, excess and benefits. For claims, centre the current step and booking action. For concierge, pin the service request while browsing eligible providers. For **Admin Trix**, use compact queue-first Trix (~12 rows); scope selector + include-descendants; Workboard · Records · Activity hub; stop inspect Overview · Related · History. Use Russ in B-Covered and the product’s configured copilot elsewhere.

On phones, place the focused record, status and next action first. Stack supporting cards vertically, allow only the thumbnail strip to scroll horizontally, and open forms in a full-height sheet. Preserve the record and draft through resizing.

## Map insured assets and places of use

For business cover maps, personal belongings, branch layouts or portable assets used across places, implement [references/asset-map.md](references/asset-map.md).

- Add **Map** beside **List** and **Cards** on Assets & cover (business and personal).
- One reusable map shell: **Site layout** when a floor plan exists (positioned pins); otherwise **Illustrated overview** from sites, areas and asset categories with reusable illustrations and icons.
- Drill-down customer → site → area → asset, with breadcrumbs to zoom out.
- Synchronise pin, working-grid row, ActionCard and thin focused-item inspect by **asset ID**. Map is the star; drawer stays thin; do not duplicate the primary CTA.
- Mobility: **Fixed** | **Portable** | **Vehicle**. Store usual base and optional typically-used places; allow missing locations. Show portable assets under **Also used here** at each linked place. Count each asset once in customer totals.
- Keep **places of use** and **policy coverage territory** as separate fields. Same cover-status colours and icons across industries.
- First demos: Thali House — fixed cold room at Woodstock + manager’s phone typically used at Woodstock and Claremont; My home & belongings — laptop typically used at Home and Work. Then the same shell for logistics, retail and manufacturing.
- Visual canon: [map-home](assets/map-home.jpg), [map-fleet-depot](assets/map-fleet-depot.jpg), [map-plant](assets/map-plant.jpg), [map-retail](assets/map-retail.jpg).

### B-Covered demo entry points

Shared links live in `src/fintastic-ux/fintasticDemoLinks.ts` (news bar, Demo Studio, updates). Prefer these when verifying or linking examples:

| Example | Mode | Path |
|---|---|---|
| Naledi VIP customer | **Record work drawer** | `/broker/customers/people/{VIP_PERSON_ID}` — see [record-work-drawer.png](assets/record-work-drawer.png) |
| Toyota Fortuner + hub | **Focused-item inspect** | `…/your-page?view=fintastic&item=Toyota%20Fortuner&panel=1` — see [item-inspect-panel.png](assets/item-inspect-panel.png) |
| Create job for Naledi | **Task form** | `/broker/concierge/providers?job=1&personId={VIP_PERSON_ID}` |
| Delivery van 04 | Centre-first hub | Person `rtab=items&view=fintastic&item=Delivery%20van%2004` |
| Ubuntu Foods renewal | Centre-first + optional compact drawer | `/broker/renewals?view=fintastic&focus=r1` |
| Thali House assets (queue-first) | **In-row star** | `/demo/my/business?view=fintastic` — expand an asset row; Details opens thin inspect |
| Thali House Map | **Illustrated overview** | Assets & cover → **Map** (intended `?view=map`) — cold room @ Woodstock; phone @ Woodstock + Claremont — see [asset-map.md](references/asset-map.md) |
| My home Map | **Illustrated overview** | Personal Assets & cover → **Map** — laptop typically used @ Home + Work — [map-home.jpg](assets/map-home.jpg) |
| Admin Trix | **Compact Trix matrix** | `/broker/admin` — Workboard first; Records and Activity as hub tabs |
| Brokerage Workboard | **Trix matrix** | `/broker/workboard` |

`?panel=1` (or `overview` / `cover` / `documents` / `activity` / `quote`) focuses the item and opens the thin inspect slide-out without duplicating the star CTA.

## Verify through normal entry points

At desktop, laptop and phone widths, add a document to Van 04 from its card, retry a failed save, and verify it appears once under Van 04. Open the same form from the context menu. Check keyboard and touch equivalents. With several rows checked, verify a single-record edit targets the clicked record and bulk actions name the checked count. Verify drawer dismissal restores the initiating control and that preview, carousel highlight and copilot scope agree.

Drawer modes: open **Record drawer** from Demo Studio / news bar and confirm full tabs + header CTAs. Open **Item inspect** and confirm the hub stays primary with the panel footer *Primary action stays in the centre hub.* Open **Task form** (Create job) and confirm person context in the header; cancel restores focus. Right-click / ⋯ on a grid row → ActionCard → same task form.

Renewals-specific: use a demo queue with **more than eight** renewals. Open from customer/business → **Open full queue** with focus preserved. Expand/collapse preserves filters, sort, checked rows and scroll. Filter to one then zero results; Clear filters restores the queue. Confirm amounts readable in a **narrow drawer on a wide desktop**, and that **Discuss renewal** appears once per view.
