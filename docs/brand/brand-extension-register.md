# B Covered Brand Extension Register

Approved software extensions beyond Brand Guidelines 2025 v1.1. These must never recolour the official logo.

## Functional status colours (proposed — pending brand approval)

| Role | HEX | Use |
| --- | --- | --- |
| Success | `#15803D` | Completed, paid, approved |
| Information | `#2563EB` | Processing, informational updates |
| Attention | `#D4A52C` | Current stage, pending, requires attention |
| Warning / error | `#B91C1C` | Declined, failed, overdue |
| Neutral / inactive | `#6B7280` | Inactive, archived, unavailable |
| Journey boundary | `#000000` | Trix start/closed boundary |

## Application surfaces (proposed)

| Token | HEX | Use |
| --- | --- | --- |
| Page surface | `#F5F6F7` | App background |
| Card surface | `#FFFFFF` | Working panels |
| Body text | `#252525` | Primary reading text |
| Muted text | `#6B7280` | Secondary labels |
| Default border | `#E2E5E9` | Dividers, field borders |

## Open confirmations

| Item | Position |
| --- | --- |
| HEX vs RGB discrepancy in CI PDF | Use HEX provisionally |
| Original SVG logo assets | Interim PNG copies from `/branding/bcovered-logo.png` until SVGs arrive |
| Compact logo clear space | Proportional scale pending approval |
| Chart colour palettes | Require approval |
| Dark application theme | Proposed only — not default |
| Arial Narrow webfont | System/fallback until licensed asset available |
| Component dimensions | Fintastic standards + token control heights |

## Public website (approved 29 Dec 2026)

The approved public website redesign has its own exception, scoped to `.bc-site` in `src/pages/migration/website.css`.

| Item | Value |
| --- | --- |
| Headings | Baloo 2 (`/fonts/baloo-2-latin-wght-normal.woff2`) |
| Body text | Montserrat (`/fonts/montserrat-latin-wght-normal.woff2`) |
| Navy / deep navy | `#243665` / `#1A2850` |
| Mint | `#8BD8BD` for "Compare quotes" buttons |
| Coral | `#F84C39` for small touches and "Start your quote" buttons; text on coral `#0A1430` |
| Logos | `logo-light.webp`, `logo-dark.webp`, `icon.png` in `media-images/a0000000-0000-4000-8000-000000000001/website/` |

## Segment accents (not brand)

Personal (`personal-*`), business (`business-*`), short-term and long-term term colours remain product segment cues. They must not override immutable `--brand-*` tokens on branded chrome.
