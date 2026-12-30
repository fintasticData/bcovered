import { websiteImage } from './assets'
import { FAQS, PRODUCTS, SITE_ORIGIN, SOCIAL, type Faq } from './website'

export type PageMeta = {
  path: string
  title: string
  description: string
  noindex?: boolean
  image?: string
  type?: 'website' | 'article'
  jsonLd?: unknown
}

const abs = (path: string) => `${SITE_ORIGIN}${path}`

/** Article addresses are stored decoded; encode each segment for links. */
export const articleHref = (path: string) => path.split('/').map(encodeURIComponent).join('/')

function graph(path: string, title: string, extra: { service?: string; faqs?: Faq[] } = {}) {
  const url = abs(path)
  const g: unknown[] = []
  if (path === '/') {
    g.push(
      { '@type': 'Organization', '@id': `${SITE_ORIGIN}/#org`, name: 'BCovered', legalName: 'B-Covered (PTY) LTD', url: `${SITE_ORIGIN}/`, logo: websiteImage('icon.png'), areaServed: 'ZA', sameAs: SOCIAL.map((s) => s.href) },
      { '@type': 'WebSite', name: 'BCovered', url: `${SITE_ORIGIN}/` },
    )
  } else {
    g.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: title.split(' |')[0], item: url },
      ],
    })
  }
  if (extra.service) g.push({ '@type': 'Service', name: `${extra.service} comparison`, provider: { '@id': `${SITE_ORIGIN}/#org` }, areaServed: 'ZA', url })
  if (extra.faqs) g.push({ '@type': 'FAQPage', mainEntity: extra.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
  return { '@context': 'https://schema.org', '@graph': g }
}

const page = (path: string, title: string, description: string, extra?: { service?: string; faqs?: Faq[]; noindex?: boolean }): PageMeta => ({
  path, title, description, noindex: extra?.noindex, jsonLd: graph(path, title, extra),
})

export const PAGES: PageMeta[] = [
  page('/', 'Insurance Marketplace | BCovered', 'Welcome to BCovered, South Africa’s digital insurance marketplace. Insurance. Simplified. All in One Place.', { faqs: FAQS }),
  page('/about-us', 'About Us | BCovered', 'Our brand is built on trust, accessibility, and modern simplicity, so you can feel empowered, protected, and informed at every step.'),
  ...PRODUCTS.map((p) => page(`/${p.slug}`, `${p.title} | BCovered`, p.description, { service: p.title, faqs: p.faqs })),
  page('/news', 'News | BCovered', 'Insurance news and practical guides for South African drivers and homeowners, from BCovered.'),
  page('/other', 'Other | BCovered', 'Business insurance, Ava and My App from BCovered.'),
  page('/pets', 'Pet Insurance | BCovered', 'Protect the four-legged members of your family. Compare pet insurance options with BCovered.'),
  page('/cartrack', 'Trackers | BCovered', 'Protect your vehicle with wireless tags, live GPS tracking, and Vision cameras from Cartrack.'),
  page('/contact-us', 'Contact Us | BCovered', 'Have a question or need help choosing the right cover? Our friendly support team is here to assist you every step of the way.'),
  page('/pi', 'Personal Information | BCovered', 'The BCovered adheres to all regulations and guarantees that none of your information will be used unlawfully or unethically'),
  page('/terms', 'Terms & Conditions | BCovered', 'Read the full BCovered terms and conditions. This page lays out all the provisions and policies related to this website.'),
  page('/sitemap', 'Sitemap | BCovered', 'Every page on the BCovered website.'),
  page('/calculators', 'Calculators | BCovered', 'Illustrative insurance and money calculators from BCovered.'),
  page('/account', 'Profile | BCovered', 'Your BCovered profile, quotes and policy documents.', { noindex: true }),
]

export const NOT_FOUND_META: PageMeta = { path: '/404', title: 'Page not found | BCovered', description: '', noindex: true }

export const pageMeta = (path: string) => {
  const clean = path.replace(/\/+$/, '') || '/'
  return PAGES.find((p) => p.path === clean) ?? (clean.startsWith('/account/') ? PAGES.find((p) => p.path === '/account') : undefined) ?? (clean.startsWith('/pets/') ? PAGES.find((p) => p.path === '/pets') : undefined)
}

/** Same-origin JPEG so WhatsApp and other crawlers can fetch the article picture. */
export function articleCoverUrl(path: string) {
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${SITE_ORIGIN}/api/share-cover?path=${encodeURIComponent(clean)}`
}

export function articleMeta(a: { path: string; title: string; excerpt: string; image_url: string | null; published_at: string | null; updated_at?: string }): PageMeta {
  const url = abs(articleHref(a.path))
  const image = a.path ? articleCoverUrl(a.path) : (a.image_url || websiteImage('share.png'))
  return {
    path: articleHref(a.path),
    title: `${a.title} | BCovered`,
    description: a.excerpt || a.title,
    image,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: 'News', item: `${SITE_ORIGIN}/news` },
            { '@type': 'ListItem', position: 3, name: a.title, item: url },
          ],
        },
        { '@type': 'NewsArticle', headline: a.title, description: a.excerpt || a.title, image, datePublished: a.published_at, dateModified: a.updated_at ?? a.published_at, mainEntityOfPage: url, publisher: { '@id': `${SITE_ORIGIN}/#org` } },
      ],
    },
  }
}

export type HeadTag = { tag: 'meta' | 'link'; attrs: Record<string, string> }

export function headTags(m: PageMeta): HeadTag[] {
  if (m.noindex) return [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } }]
  const url = abs(m.path)
  return [
    { tag: 'meta', attrs: { name: 'description', content: m.description } },
    { tag: 'link', attrs: { rel: 'canonical', href: url } },
    { tag: 'meta', attrs: { property: 'og:type', content: m.type ?? 'website' } },
    { tag: 'meta', attrs: { property: 'og:site_name', content: 'BCovered' } },
    { tag: 'meta', attrs: { property: 'og:locale', content: 'en_ZA' } },
    { tag: 'meta', attrs: { property: 'og:title', content: m.title } },
    { tag: 'meta', attrs: { property: 'og:description', content: m.description } },
    { tag: 'meta', attrs: { property: 'og:url', content: url } },
    { tag: 'meta', attrs: { property: 'og:image', content: m.image ?? websiteImage('share.png') } },
    { tag: 'meta', attrs: { property: 'og:image:secure_url', content: m.image ?? websiteImage('share.png') } },
    ...(m.type === 'article'
      ? [
          { tag: 'meta' as const, attrs: { property: 'og:image:type', content: 'image/jpeg' } },
          { tag: 'meta' as const, attrs: { property: 'og:image:width', content: '1200' } },
          { tag: 'meta' as const, attrs: { property: 'og:image:height', content: '630' } },
        ]
      : []),
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
    { tag: 'meta', attrs: { name: 'twitter:image', content: m.image ?? websiteImage('share.png') } },
  ]
}
