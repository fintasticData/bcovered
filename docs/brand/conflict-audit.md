# Pre-implementation conflict audit

Captured before CI token cutover.

| System | Location | Conflict |
| --- | --- | --- |
| Teal/gold global theme | `src/index.css` | `brand-*` teal scale, gold CTAs, Inter/Fraunces, sand body |
| Identity remaps brand | `src/index.css` `[data-identity]` | Overrides `brand-*` with coral/cobalt |
| CSS/SVG logo | `src/components/Logo.tsx` | Hardcoded `#0f3d3e` / `#f5b841`; text wordmark |
| Boot / favicon | `index.html` | Teal/gold loader, Inter/Fraunces Google Fonts |
| Ava “B-Covered Sakura” | `src/ava/surface/themes/palettes.ts` | Naruto-inspired pink/claret labelled as B-Covered |
| Ava fonts | `src/ava/surface/surface.css`, `amazenga.css` | Outfit + Fraunces |
| PDF stack | `src/lib/documents/pdf.ts` | Helvetica + fixed RGB, not CI tokens |
| Document logo fallback | `src/lib/documents/logo.ts` | `/branding/bcovered-logo.png` only |
| Migration site | `src/pages/migration/migration.css` | Parallel navy/mint/Outfit |
| Growth chrome | `src/growth/GrowthLayout.tsx` | Separate layout styling |
| Broker settings logo | `/broker/settings/profile` | Org upload override (keep; falls back to brand pack) |

Resolution target: single source in `src/themes/bcovered/` inherited by Tailwind `@theme`, Ava `--sf-*`, shells, Trix, and documents.
