# B-Covered public site assets (migration clone)

Reference site: https://www.bcovered.co.za/  
Clone mount: `/migration`

## Brand logos (have)

| File | Use |
|------|-----|
| `logo-light.png` | Navy wordmark on light headers |
| `logo-dark.png` | White wordmark on navy / footer |
| `logo-existing.png` | Fallback from `public/branding/bcovered-logo.png` |

## Feature / section images (have — from live site)

| File | Use |
|------|-----|
| `images/hero-banner.png` | Optional home hero art (wave SVG currently primary) |
| `images/about-feature.png` | Home About split + About Us page panel |
| `images/about-side.png` | About decorative side art |
| `images/solutions-feature.png` | Home “Our Solutions” panel |
| `images/google-reviews.png` | Reviews section badge |
| `images/cover-car.png` | Cover card — Car |
| `images/cover-home-contents.png` | Cover card — Home contents |
| `images/cover-building.png` | Cover card — Building |
| `images/product-car.jpg` | Car product intro photo |
| `images/product-home-contents.jpg` | Home contents product intro |
| `images/product-building.jpg` | Building product intro |
| `images/product-panel-car.jpg` | Car page alternate panel |
| `images/product-panel-home.jpg` | Home contents alternate panel |
| `images/product-panel-building.jpg` | Building alternate panel |

## Partner logos (have)

| File | Partner |
|------|---------|
| `partners/budget.png` | Budget Insurance |
| `partners/1st-for-women.png` | 1st for Women |
| `partners/dialdirect.png` | Dialdirect |
| `partners/virseker.png` | Virseker |
| `partners/auto-general.png` | Auto & General |

## Benefit icons (have)

| File | Label |
|------|-------|
| `icons/save-money.png` | Save money |
| `icons/multiple-insurers.png` | Multiple Insurers |
| `icons/client-centric.png` | Client centric |
| `icons/selected-insurers.png` | Only receive calls from selected insurers |
| `icons/free-quotes.png` | Free independent quotes |
| `icons/save-time.png` | Save time |
| `icons/no-spam.png` | No spam calls |
| `icons/secure-forms.png` | Safe, secure and encrypted forms |

## News thumbnails (have)

| File | Article id |
|------|------------|
| `news/el-nino.png` | el-nino |
| `news/digital-ai.png` | digital-ai |
| `news/claims-rejected.png` | claims-rejected |
| `news/premiums-rising.png` | premiums-rising |
| `news/biztrends-2025.png` | biztrends-2025 |
| `news/higher-premiums.png` | higher-premiums |

## Still outstanding / optional

| Asset | Notes |
|-------|-------|
| Full article body photography | News pages list thumbs only; article HTML not cloned |
| Live QE vehicle photo set | Live car quote wizard uses insurer/QE assets — out of Sample scope |
| Chat widget avatar | Optional; current UI is text + lucide icon |
| Favicon / apple-touch | Use brand mark if desired |
| iX Online Motoring footer badge | Present on live; optional attribution |

## Theme tokens (applied site-wide under `[data-site='bcovered-public']`)

| Token | Value | Role |
|-------|-------|------|
| `--mig-navy` | `#1a2b56` | Headings, primary navy buttons, heroes |
| `--mig-navy-deep` | `#122043` | Footer |
| `--mig-mint` | `#8ed8c1` | CTAs, eyebrows, accents |
| `--mig-mint-deep` | `#6bc4a8` | Hover / active nav |
| `--mig-mist` | `#f4f7fb` | Alternating section backgrounds |
| Font | Outfit | All migration pages |

## Buttons in clone

| Control | Class | Where |
|---------|-------|-------|
| Primary mint CTA | `mig-btn mig-btn-mint` | Hero, Solutions, Tracking, Cookie, Quote submit |
| Primary navy CTA | `mig-btn mig-btn-navy` | Product Compare, About More, Contact Submit |
| Ghost / secondary | `mig-btn mig-btn-ghost` | Tracking devices, News VIEW ALL, Contact Reset |
| Header mail | `mig-mail-btn` | Circle mint envelope |
| Chat floater | `mig-chat` | Fixed bottom-right |
| Cookie accept | `mig-btn mig-btn-mint` | Cookie banner |

## Forms in clone

| Form | Route | Fields | Backend |
|------|-------|--------|---------|
| Quick Quote | `/migration/{product}#quote` | Full name, Email, Phone, Cover, Consent | `website_submit_enquiry` → Sample sales enquiry |
| Contact | `/migration/contact-us` | Name, Surname, Phone, Email, Cover, Comments, Consent, Marketing | Same RPC, channel `contact` |
| PI lookup | `/migration/pi` | Email or cell | UI only — identity gate notice (no data dump) |

Live site also has a multi-step vehicle QE (year/make/model/variant, claims history, address, licence, ID). That remains **out of scope** for the Sample migration intake.

## Review screens

1. `http://localhost:5176/migration` — cover cards, partners, about/solutions photos, benefits, news thumbs  
2. `…/migration/about-us` — feature image + mint CTA  
3. `…/migration/car-insurance` — product photo, Tracking Device, Quick Quote form  
4. `…/migration/news` — article thumbnails  
5. `…/migration/contact-us` — contact form  

## Database

None for asset wiring.
