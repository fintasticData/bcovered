/**
 * Build-time prerender for published Growth URLs.
 * Emits dist/growth/.../index.html with unique meta, canonical and JSON-LD
 * so crawlers receive indexable HTML before SPA hydration.
 *
 * Usage: node scripts/growth-prerender.mjs
 * Runs after `vite build`. Paths can be overridden via GROWTH_PRERENDER_PATHS JSON.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const templatePath = join(dist, 'index.html')

const DEFAULT_PAGES = [
  {
    path: '/growth/b/naledi',
    title: 'Naledi Mokoena · Personal insurance broker | B-Covered',
    description:
      'Speak to Naledi Mokoena at B-Covered about motor, home and contents insurance in Johannesburg. Request a quotation online.',
    type: 'InsuranceAgency',
  },
  {
    path: '/growth/cover/car-insurance',
    title: 'Car insurance quotations | B-Covered',
    description:
      'Compare car insurance options with B-Covered. Request a broker-led quotation with clear excesses and exclusions.',
    type: 'WebPage',
  },
  {
    path: '/growth/tools/excess-compare',
    title: 'Car insurance excess comparison tool | B-Covered',
    description:
      'Illustrative excess vs premium comparison for car insurance. Request a broker quotation for accurate options.',
    type: 'WebApplication',
  },
  {
    path: '/growth/b/lerato',
    title: 'Lerato Dube · Insurance broker | B-Covered',
    description: 'Speak to Lerato Dube at B-Covered about motor and personal insurance.',
    type: 'InsuranceAgency',
  },
]

const origin = process.env.GROWTH_PUBLIC_ORIGIN || 'https://www.bcovered.co.za'
const pages = process.env.GROWTH_PRERENDER_PATHS
  ? JSON.parse(process.env.GROWTH_PRERENDER_PATHS)
  : DEFAULT_PAGES

if (!existsSync(templatePath)) {
  console.error('growth-prerender: dist/index.html missing — run vite build first')
  process.exit(1)
}

const template = readFileSync(templatePath, 'utf8')

function inject(html, page) {
  const canonical = `${origin}${page.path}`
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': page.type || 'WebPage',
    name: page.title,
    description: page.description,
    url: canonical,
  })
  let out = html
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`)
  out = out.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeAttr(page.description)}" />`,
  )
  if (!/rel="canonical"/.test(out)) {
    out = out.replace('</head>', `  <link rel="canonical" href="${canonical}" />\n  <script type="application/ld+json">${jsonLd}</script>\n</head>`)
  } else {
    out = out.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${canonical}" />`)
  }
  out = out.replace(
    '<div id="root">',
    `<div id="root"><noscript><p>${escapeHtml(page.title)}</p><p>${escapeHtml(page.description)}</p><p><a href="${canonical}">Continue</a></p></noscript>`,
  )
  return out
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;')
}

for (const page of pages) {
  const rel = page.path.replace(/^\//, '')
  const outFile = join(dist, rel, 'index.html')
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, inject(template, page), 'utf8')
  console.log('prerendered', page.path, '→', outFile.replace(root + '\\', '').replace(root + '/', ''))
}

// Refresh sitemap beside dist copy (vite already copies public/)
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(
    (p) => `  <url>
    <loc>${origin}${p.path}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`
writeFileSync(join(dist, 'sitemap.xml'), sitemap, 'utf8')
console.log('growth-prerender: wrote', pages.length, 'pages + sitemap.xml')
