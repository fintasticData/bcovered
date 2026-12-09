# Asset map and illustrated overview

Companion to [SKILL.md](../SKILL.md). Visual canon:

- [map-home.jpg](../assets/map-home.jpg) — personal home cutaway
- [map-fleet-depot.jpg](../assets/map-fleet-depot.jpg) — logistics depot
- [map-plant.jpg](../assets/map-plant.jpg) — manufacturing plant
- [map-retail.jpg](../assets/map-retail.jpg) — retail store floor

Reuse the host working grid, ActionCard, focused-item inspect drawer and cover-status colours from the main skill. Map is a **view mode** of Assets & cover, not a separate product.

## View mode

On business and personal **Assets & cover**, expose **List | Cards | Map**.

| Mode | Role |
|---|---|
| List | Working grid / queue-first patterns |
| Cards | Card browse of the same asset set |
| Map | Spatial star: places nav + Site layout or Illustrated overview + grid + thin inspect |

Intended deep links (implement when building the app): `?view=map` or `?layout=map` beside existing List/Cards toggles. Prefer restoring place and focused asset from URL (`place=`, `item=` / asset id, `panel=` for inspect).

## Composition

Desktop layout (matches visual canon):

1. **Places nav** (left) — head office / branches / rooms, or personal places (My home, My car, Away from home).
2. **Map star** (centre) — Site layout or Illustrated overview with status pins, zoom controls, legend, breadcrumbs / selected place.
3. **Working grid** (below) — scoped to the current place / drill level; ~six visible rows; Expand grid still applies.
4. **Focused-item inspect** (right) — thin drawer: Cover · Values · History (or Overview · Cover · Documents · Activity as host tabs allow). Footer: primary action stays on the map hub — do not duplicate the star CTA.

Never put a three-column centre-first star inside the right slide-out.

```text
Places nav → Map star → Working grid
                ↓ assetId
         Thin focused-item inspect
```

## Two map styles — one component

| Style | When | Render |
|---|---|---|
| **Site layout** | Place has a supplied floor plan (`floor_plan_url` or equivalent) | Plan image + positioned asset pins |
| **Illustrated overview** | No floor plan | Reusable place / area illustrations, category icons, dashed links for typical use. Label the chrome **Illustrated overview** so grouping is clear |

Same clickable status icons, cover colours, asset grid and right-hand panel for both styles. Industry packs reuse illustrations (restaurant kitchen, depot, plant bay, retail aisle, home cutaway) across customers.

## Drill-down

Levels: **Customer overview → Site → Area → Asset**.

- Overview: business or personal at centre; sites / rooms around it; optional **Portable items** group.
- Site (e.g. Woodstock): illustrated cards for Kitchen, Front of house, Stockroom (or industry equivalents).
- Area: assets assigned to that room / bay; unassigned site items sit under **Branch items** (or **Place items**) until an area is set.
- Asset: pin focus + grid highlight + thin inspect.

Breadcrumbs zoom back out. Keep focused asset if it remains in the new scope; otherwise clear focus and close inspect.

## Data shape

Conceptual fields (map to the host asset / place tables when implementing):

```text
Asset
  id
  label
  mobility_type: fixed | portable | vehicle
  usual_base_place_id?          # one usual base
  typically_used_place_ids[]    # customer-confirmed; multi
  cover_status                  # covered | awaiting_cover | review_due
  insured_value, excess, premium
  # policy coverage territory lives on policy/cover — NOT on places of use

Place / Area
  id
  parent_id?
  kind: site | area | portable_group
  floor_plan_url?               # if set → Site layout for that place
```

### Conceptual schema note (implement later)

```sql
-- Align table/column names with the host assets schema when applying.
ALTER TABLE /* assets */ ADD COLUMN IF NOT EXISTS mobility_type text
  CHECK (mobility_type IN ('fixed', 'portable', 'vehicle'));
ALTER TABLE /* assets */ ADD COLUMN IF NOT EXISTS usual_base_place_id uuid;
-- Junction for typically used places (count asset once in totals):
-- CREATE TABLE asset_places_of_use (asset_id uuid, place_id uuid, relationship text DEFAULT 'typically_used', PRIMARY KEY (asset_id, place_id));
-- Keep policy_coverage_territory on policy/cover rows, separate from places_of_use.
```

Ship a real single `ALTER` / migration `.sql` path in chat only when app work starts.

## Portable items and places of use

A portable asset can have **one owner, one usual base, several places of use**.

| Surface | Behaviour |
|---|---|
| Business or personal overview | **Portable items** group (phone, laptop, tablet icons). Each asset appears **once** in the register and financial totals. |
| Branch or room | Fixed equipment inside its area. Compact **Also used here** strip for portable items linked to that place. Selecting the item opens the **same** record from any linked place. |
| Item details (inspect) | **Usual base**, **Typically used**, **Covered where** (policy territory). Customer edits places of use or asks the broker to check cover. |

**Typically used** is customer-confirmed. Russ may suggest likely places from item type and existing places, then **Confirm** or **Edit**. A phone icon at Woodstock means *usually used here*; the insurance badge comes from the policy separately.

Broker prompt example: *“You’ve said this laptop travels between branches. Shall we check its away-from-premises cover?”*

Adding a place of use must **not** change insured-value totals, shared premiums or commissions (count once).

## Status legend (shared)

Use the same colours and icons on pins, grid badges and drawer banners:

| Status | Meaning |
|---|---|
| **Covered** (green / teal check) | Insured and in good standing |
| **Awaiting cover** (amber / yellow) | Cover not yet active |
| **Review due** (pink / red calendar or clock) | Needs review soon |

## Click semantics (map-specific)

| Interaction | Result |
|---|---|
| Click place card / site in nav | Zoom into that place; update breadcrumbs and grid scope |
| Click area card | Zoom into area; show assigned assets + Also used here |
| Click asset pin | Focus asset; highlight grid row; open thin inspect |
| Click grid row body | Same sync as pin (focused ID; not bulk check) |
| Click **Also used here** chip | Focus the **same** asset ID (not a duplicate record) |
| Click breadcrumb | Zoom out; preserve focus when still in scope |
| Right-click / ⋯ on pin, card or row | ActionCard on that asset; then task form / inspect as usual |
| Checkbox | Bulk only; keep map focus and Russ context |

Nested controls stopPropagation. Bind drafts to the asset ID captured at open.

## Industry illustration packs

Same shell; swap place trees and illustration sets:

| Industry | Example places | Canon |
|---|---|---|
| Personal | My home, My car, Away from home; rooms | [map-home.jpg](../assets/map-home.jpg) |
| Logistics / fleet | Depots, bays, vehicles | [map-fleet-depot.jpg](../assets/map-fleet-depot.jpg) |
| Manufacturing | Plants, machine shop, fabrication bay | [map-plant.jpg](../assets/map-plant.jpg) |
| Retail | Stores, aisles, stockroom, chilled display | [map-retail.jpg](../assets/map-retail.jpg) |
| Hospitality (Thali) | Head office, Woodstock, Claremont; Kitchen, FOH, Stockroom | Illustrated overview first |

## Demo acceptance

### Thali House (business)

1. Illustrated overview: Head office, Woodstock, Claremont around the business.
2. Fixed **cold room** assigned to Woodstock (Kitchen or Branch items → Kitchen).
3. Manager’s **phone**: portable; typically used at Woodstock and Claremont; usual base e.g. Head office.
4. Clicking the phone from either branch opens the **same** asset record (same ID in pin, grid, inspect).
5. Adding the second branch to typically used leaves **total asset value** and **policy coverage territory** unchanged; premiums/commissions still counted once.

### My home & belongings (personal)

1. Illustrated overview of home (and other personal places as available).
2. One **laptop**: typically used at Home and Work.
3. Same sync rules; count once.

### Then apply the shell

Fleet depot, retail store and manufacturing plant using their own sites, assets and illustrations (Site layout when a plan exists).

## Verify

- Pin ↔ grid ↔ inspect agree on focused asset ID.
- Portable from two places → one record; totals unchanged after adding a place of use.
- Places of use ≠ policy coverage territory in the inspect panel.
- Expand / Collapse grid under Map preserves filters, sort, checked IDs, focus and scroll.
- ActionCard on pin and row opens the same handlers as List/Cards.
- Mobile: map summary → facts → full-height sheet for forms; preserve record and draft through resize.
- One primary CTA on the map composition; thin inspect does not duplicate it.
