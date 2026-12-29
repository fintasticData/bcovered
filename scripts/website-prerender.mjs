/**
 * Build-time metadata for the public BCovered website.
 * Writes one HTML file per public page and published article, the 404 page, the app shell and sitemap.xml.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { loadEnv } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const shellPath = join(dist, 'app.html')
if (!existsSync(join(dist, 'index.html'))) {
  console.error('website-prerender: dist/index.html missing — run vite build first')
  process.exit(1)
}
const template = readFileSync(existsSync(shellPath) ? shellPath : join(dist, 'index.html'), 'utf8')
writeFileSync(shellPath, template, 'utf8')

const bundle = join(root, 'node_modules', '.cache', 'website-seo.mjs')
await build({
  stdin: { contents: "export * from './seo'; export { SITE_ORIGIN } from './website'", resolveDir: join(root, 'src/pages/migration/content'), loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundle,
  logLevel: 'error',
})
const seo = await import(pathToFileURL(bundle).href)

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function render(meta, content = '') {
  const tags = seo.headTags(meta).map((t) => `<${t.tag} data-bc-head="" ${Object.entries(t.attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')} />`)
  if (meta.jsonLd) tags.push(`<script type="application/ld+json" data-bc-head="">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>`)
  tags.push('<link rel="preload" href="/fonts/baloo-2-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin />')
  return template
    .replace('<html lang="en">', '<html lang="en-ZA">')
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(meta.title)}</title>`)
    .replace(/\s*<meta name="description" content="[^"]*"\s*\/?>/, '')
    .replace('</head>', () => `  ${tags.join('\n    ')}\n  </head>`)
    .replace(/<noscript>[^<]*<\/noscript>/, () => `<noscript><h1>${esc(meta.title.replace(/ \| BCovered$/, ''))}</h1><p>${esc(meta.description)}</p>${content}</noscript>`)
}

function write(rel, html) {
  const file = join(dist, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html, 'utf8')
}

for (const page of seo.PAGES) write(page.path === '/' ? 'index.html' : `${page.path.slice(1)}/index.html`, render(page))
write('404.html', render(seo.NOT_FOUND_META))

const env = { ...loadEnv('production', root, ['VITE_', 'NEXT_PUBLIC_']), ...process.env }
const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
let articles = []
if (url && key) {
  try {
    const res = await fetch(`${url}/rest/v1/news_articles?select=path,title,excerpt,body,image_url,published_at,updated_at&status=eq.published&order=published_at.desc&limit=1000`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw new Error(`status ${res.status}`)
    articles = await res.json()
  } catch (e) {
    console.warn('website-prerender: could not load articles:', e.message)
  }
} else {
  console.warn('website-prerender: Supabase is not configured, so articles are left out')
}

for (const a of articles) {
  const body = a.body.split(/\n{2,}/).map((b) => (b.startsWith('## ') ? `<h2>${esc(b.slice(3))}</h2>` : `<p>${esc(b)}</p>`)).join('')
  write(`${a.path.slice(1)}/index.html`, render(seo.articleMeta(a), body))
}

const growthFile = join(dist, 'growth-paths.json')
const growth = existsSync(growthFile) ? JSON.parse(readFileSync(growthFile, 'utf8')) : []
rmSync(growthFile, { force: true })

const extra = ['/pets', '/cartrack', '/business', '/business/fleet', '/business/risks']
const entries = [
  ...seo.PAGES.map((p) => ({ loc: p.path })),
  ...extra.map((loc) => ({ loc })),
  ...articles.map((a) => ({ loc: seo.articleHref(a.path), lastmod: (a.updated_at || a.published_at || '').slice(0, 10) })),
  ...growth.map((loc) => ({ loc })),
]
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url><loc>${esc(seo.SITE_ORIGIN + e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`
write('sitemap.xml', sitemap)
console.log(`website-prerender: ${seo.PAGES.length} pages, ${articles.length} articles, ${entries.length} sitemap entries`)
