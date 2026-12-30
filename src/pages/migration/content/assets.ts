/** Local asset paths for the /migration public clone (sourced from www.bcovered.co.za). */

const CARTRACK_MEDIA_BASE =
  'https://cgwgmzpcrvimoqaxgoop.supabase.co/storage/v1/object/public/media-images/CarTrack'

function cartrackMedia(...segments: string[]) {
  return `${CARTRACK_MEDIA_BASE}/${segments.map(encodeURIComponent).join('/')}`
}

const STORAGE_BASE = 'https://cgwgmzpcrvimoqaxgoop.supabase.co/storage/v1/object/public'
const WEBSITE_TENANT = 'a0000000-0000-4000-8000-000000000001'

/** Public URL of a website image in the media-images bucket. */
export const websiteImage = (file: string) => `${STORAGE_BASE}/media-images/${WEBSITE_TENANT}/website/${file}`

/** Public URL of a website document in the website-docs bucket. */
export const websiteDoc = (file: string) => `${STORAGE_BASE}/website-docs/${WEBSITE_TENANT}/${file}`

export const migAssets = {
  logoLight: '/migration/logo-light.png',
  logoDark: '/migration/logo-dark.png',
  /** A/B Covered brand art used on the live home hero (right side) */
  heroBrand: '/migration/images/hero-brand.png',
  heroBanner: '/migration/images/hero-banner.png',
  aboutFeature: '/migration/images/about-page.jpg',
  aboutSide: '/migration/images/about-side.png',
  googleReviews: '/migration/images/google-reviews.png',
  covers: {
    'car-insurance': '/migration/images/cover-car.png',
    'home-contents-insurance': '/migration/images/cover-home-contents.png',
    'building-insurance': '/migration/images/cover-building.png',
    'pets-insurance': '/migration/images/cover-pets.png',
    'vehicle-tracking': '/migration/images/cover-vehicle-tracking.png',
  },
  productFeature: {
    'car-insurance': '/migration/images/product-car.jpg',
    'home-contents-insurance': '/migration/images/product-home-contents.jpg',
    'building-insurance': '/migration/images/product-building.jpg',
  },
  productPanel: {
    'car-insurance': '/migration/images/product-panel-car.jpg',
    'home-contents-insurance': '/migration/images/product-panel-home.jpg',
    'building-insurance': '/migration/images/product-panel-building.jpg',
  },
  partners: {
    'Budget Insurance': '/migration/partners/budget.png',
    '1st for Women': '/migration/partners/1st-for-women.png',
    Dialdirect: '/migration/partners/dialdirect.png',
    Virseker: '/migration/partners/virseker.png',
    'Auto & General': '/migration/partners/auto-general.png',
    Cartrack: cartrackMedia('Logo + Guidelines', 'Copy of logo_main_horiz.svg'),
  },
  cartrack: {
    logoHoriz: cartrackMedia('Logo + Guidelines', 'Copy of logo_main_horiz.svg'),
    logoVert: cartrackMedia('Logo + Guidelines', 'Copy of logo_main_vert.svg'),
    logoWhiteHoriz: cartrackMedia('Logo + Guidelines', 'Copy of logo_white_horiz.svg'),
    roadVision: cartrackMedia('Photos', 'BC-Road Camera_Small.png'),
    dualVision: cartrackMedia('Photos', 'Road Vision - Dual Camera_Front_Small.png'),
    tag: '/migration/images/cartrack-tag.png',
    quickSilver: '/migration/images/cartrack-quick-silver.png',
    app: cartrackMedia('Photos', 'Cartrack App.png'),
    lifestyle: cartrackMedia('Photos', 'Dual Vision Lifestyle_2 - Copy.jpg'),
  },
  benefitIcons: [
    '/migration/icons/save-money.png',
    '/migration/icons/multiple-insurers.png',
    '/migration/icons/client-centric.png',
    '/migration/icons/selected-insurers.png',
    '/migration/icons/free-quotes.png',
    '/migration/icons/save-time.png',
    '/migration/icons/no-spam.png',
    '/migration/icons/secure-forms.png',
  ],
  news: {
    'el-nino': '/migration/news/el-nino.png',
    'digital-ai': '/migration/news/digital-ai.png',
    'claims-rejected': '/migration/news/claims-rejected.png',
    'premiums-rising': '/migration/news/premiums-rising.png',
    'biztrends-2025': '/migration/news/biztrends-2025.png',
    'higher-premiums': '/migration/news/higher-premiums.png',
  },
} as const
