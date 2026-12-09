# B Covered Digital Design System

Reference: Brand Guidelines 2025, Version 1.1 (`B_Covered_Brand_CI_2.pdf`).

## Principle

- **Fintastic** owns interaction architecture (star views, Trix, drawers, Ava registries).
- **B Covered CI** owns colours, typography, logos, and visual communication.

## Official brand colours (HEX source of truth)

| Token | Name | HEX |
| --- | --- | --- |
| `--brand-primary` | Cello Blue | `#243665` |
| `--brand-accent` | Vista Blue | `#8BD8BD` |
| `--brand-white` | White | `#FFFFFF` |
| `--brand-black` | Black | `#000000` |

RGB values printed in the CI PDF do not match these HEX values; digital work uses HEX pending confirmation.

## Brand values

**Active · Friendly · Accessible** — influence Ava copy, process presentation, and interaction tone.

## Typography

| Role | Font |
| --- | --- |
| Body | Arial, sans-serif |
| Headings | `"Arial Narrow", Arial, sans-serif` |

Arista 2.0 and Publica Play are logo construction fonts only — never application fonts.

Until a licensed Arial Narrow webfont is available, system Arial Narrow with Arial fallback is used (see extension register).

### Application type scale (proposed)

| Element | Font | Size |
| --- | --- | --- |
| Marketing headline | Arial Narrow Bold | 36–48px |
| Page heading | Arial Narrow Bold | 24–28px |
| Section heading | Arial Narrow Bold | 18–20px |
| Widget heading | Arial Bold | 14–16px |
| Body | Arial Regular | 14px |
| Table data | Arial Regular | 13–14px |
| Table headers | Arial Bold | 12–13px |
| Secondary labels | Arial Regular | 12px |
| KPI values | Arial / Arial Narrow Bold | 24–32px |
| Buttons | Arial Bold | 13–14px |

## Logo usage

Approved artwork lives under `/brand/bcovered/`. Never recreate the logo with CSS, text, or AI.

| Variation | Usage |
| --- | --- |
| Landscape | Headers, reports |
| Stacked | Login, onboarding |
| Symbol | Collapsed sidebar, favicon |
| Dark / mint treatments | Matching backgrounds |

## Code map

| Asset | Path |
| --- | --- |
| CSS tokens | `src/themes/bcovered/tokens.css` |
| TS config | `src/themes/bcovered/brand.config.ts` |
| Cursor rule | `.cursor/rules/bcovered-brand-ci.mdc` |
| Extension register | `docs/brand/brand-extension-register.md` |
| CI preview | `/broker/admin/design-system` |

## Functional colours

Software status colours are a **brand extension**, not logo colours. See `brand-extension-register.md`.
