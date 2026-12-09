# B Covered CI — Implementation report

Date: 2026-03-09  
Programme: Corporate Identity and Application Design System (Brand Guidelines 2025 v1.1)

## Summary

Central brand tokens and typed config now drive Tailwind `@theme`, Ava Surface palettes, shells, Trix journey colours, Growth/Migration chrome, and generated PDF headers. Fintastic interaction architecture was retained. No database or MCP changes.

## Files added

| Path | Purpose |
| --- | --- |
| `src/themes/bcovered/tokens.css` | CSS custom properties |
| `src/themes/bcovered/brand.config.ts` | Typed brand + Ava context |
| `src/themes/bcovered/index.ts` | Barrel export |
| `.cursor/rules/bcovered-brand-ci.mdc` | Always-on Cursor rule |
| `docs/brand/digital-design-system.md` | CI mapping |
| `docs/brand/brand-extension-register.md` | Functional extensions |
| `docs/brand/conflict-audit.md` | Pre-cutover conflicts |
| `docs/brand/implementation-report.md` | This report |
| `public/brand/bcovered/*` | Logo pack (interim PNG) |
| `src/broker/admin/DesignSystemPage.tsx` | CI playground |

## Files updated (high impact)

- `src/index.css` — Cello/Vista scale, Arial stacks, utilities, identity no longer remaps `brand-*`
- `index.html` — boot/favicon/theme-color; removed Inter/Fraunces
- `src/ava/surface/themes/palettes.ts` — `bcovered` / `bcovered_navy`; Sakura demoted to experiment
- `src/ava/surface/surface.css`, `amazenga.css` — Arial; removed Outfit/Fraunces
- Surface/Amazenga defaults and Design Studio → B Covered
- `src/components/Logo.tsx`, `Header.tsx`, `Footer.tsx`, `ui/button.tsx`
- `src/broker/BrokerLayout.tsx`, `navConfig.ts`, `App.tsx`
- `src/trix/RouteStops.tsx` — CI + Attention current stop
- `src/growth/GrowthLayout.tsx`, `src/pages/migration/migration.css`
- `src/lib/documents/pdf.ts`, `logo.ts`
- Ava `buildContext` / types — `brandDesign` payload

## Tests performed

- `vitest` `amazengaEngine.test.ts` — passed (B Covered palette assertions)
- `vitest` `pdf.test.ts` — passed
- IDE lints on touched TSX — clean

## Follow-up fixes (post initial cutover)

- Restored missing `formatFilters` used by `SurfacePage` pursuits list (shared via `src/ava/surface/formatFilters.ts`) — fixed `/ava/surface` crash.
- Revised `bcovered` Surface palette so primary CTAs use Cello + white (not Vista-as-primary); Vista retained on soft KPI/muted surfaces.
- Forced Surface boot off persisted Sakura → B Covered.
- Fixed left-nav cut-off: overflow containment on Surface + Migration Ava sidebars; compact `DataSourceBadge` / `RoleSwitcher` so “Browser · Demo” no longer overflows the rail.
- Locked Surface + Migration Ava shells to `100dvh` with internal scroll only — left rail no longer moves/clips when the work surface scrolls (`overflow-x: hidden` on the shell had broken sticky).
- Migration Ava primary CTA (`+ Add widget`) remapped from amber to Cello; nav colours aligned to Cello / Vista.

## Outstanding deviations

| Item | Status |
| --- | --- |
| Official SVG logos | Interim PNG copies of legacy mark |
| Arial Narrow webfont license | System/fallback only |
| PDF font | Helvetica (pdf-lib); colours are CI |
| Chart palette approval | Provisional series on design-system page |
| Dark application theme | `bcovered_navy` available; not global default |
| Exhaustive page-by-page gold/teal class sweep | Token remap covers most Tailwind `brand-*` / `gold-*`; residual local styles may remain |

## Review navigation

| Surface | Path |
| --- | --- |
| CI playground | `/broker/admin/design-system` |
| Broker shell | `/broker` |
| Admin Trix | `/broker/admin` |
| Ava Surface | `/ava/surface` |
| Amazenga | `/ava/amazenga` |
| Public | `/` |
| Migration | `/migration` |
| Growth | `/growth/cover/car-insurance` |

## Database

None.
