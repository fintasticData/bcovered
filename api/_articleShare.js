/** Crawler-safe article share cards and JPEG covers, following the Fintastic Music share pattern. */

export const SITE_ORIGIN = 'https://bcovered.vercel.app'
const SUPABASE_URL = 'https://cgwgmzpcrvimoqaxgoop.supabase.co'
const OG_MAX_BYTES = 280_000

function env(name) {
  return (process.env[name] || '').trim()
}

function supabaseKey() {
  return env('VITE_SUPABASE_PUBLISHABLE_KEY')
    || env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')
    || env('SUPABASE_PUBLISHABLE_KEY')
    || env('VITE_SUPABASE_ANON_KEY')
    || env('NEXT_PUBLIC_SUPABASE_ANON_KEY')
    || 'sb_publishable_syH4-vQmxT4TL7ZJC9piaQ_Tp1LPPMD'
}

function supabaseUrl() {
  return env('VITE_SUPABASE_URL') || env('NEXT_PUBLIC_SUPABASE_URL') || SUPABASE_URL
}

export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function articlePath(raw) {
  if (!raw) return ''
  let path = String(raw)
  try { path = decodeURIComponent(path) } catch { /* keep the raw path */ }
  if (!path.startsWith('/')) path = `/${path}`
  if (path.includes('..') || path.includes('\\')) return ''
  if (path.startsWith('/news/') || path.startsWith('/result/Articles/')) return path
  return ''
}

export function articleHref(path) {
  return path.split('/').map(encodeURIComponent).join('/')
}

export function articleShareUrl(path) {
  return `${SITE_ORIGIN}${articleHref(path)}`
}

export function articleCoverUrl(path) {
  return `${SITE_ORIGIN}/api/share-cover?path=${encodeURIComponent(path)}`
}

export async function loadPublishedArticle(path) {
  const key = supabaseKey()
  if (!key) throw new Error('Supabase is not configured for article sharing.')
  const url = `${supabaseUrl()}/rest/v1/news_articles?select=path,title,excerpt,image_url,published_at&status=eq.published&path=eq.${encodeURIComponent(path)}&limit=1`
  const res = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  if (!res.ok) throw new Error(`Article lookup failed (${res.status}).`)
  const rows = await res.json()
  return Array.isArray(rows) ? rows[0] || null : null
}

async function previewJpeg(bytes) {
  try {
    const { default: sharp } = await import('sharp')
    for (const quality of [82, 68, 55]) {
      const out = await sharp(bytes, { failOn: 'none' })
        .rotate()
        .flatten({ background: '#243665' })
        .resize(1200, 630, { fit: 'cover' })
        .jpeg({ quality, mozjpeg: true })
        .toBuffer()
      if (out.byteLength <= OG_MAX_BYTES || quality === 55) return out
    }
  } catch (err) {
    console.warn('[share-cover] jpeg conversion failed', err instanceof Error ? err.message : err)
  }
  return null
}

export async function articleCoverJpeg(article) {
  const source = article?.image_url
  if (!source || !/^https:\/\//i.test(source)) return null
  const res = await fetch(source)
  if (!res.ok) return null
  const bytes = new Uint8Array(await res.arrayBuffer())
  const jpeg = await previewJpeg(bytes)
  if (jpeg) return { body: jpeg, type: 'image/jpeg' }
  const type = res.headers.get('content-type') || 'image/webp'
  return { body: bytes, type }
}

export function shareCardHtml(article) {
  const title = esc(`${article.title} | BCovered`)
  const description = esc(article.excerpt || article.title)
  const url = esc(articleShareUrl(article.path))
  const image = esc(articleCoverUrl(article.path))
  const redirect = `<script>location.replace(${JSON.stringify(articleShareUrl(article.path)).replace(/</g, '\\u003c')})</script>`
  return `<!DOCTYPE html>
<html lang="en-ZA">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${title}</title>
<meta name="description" content="${description}"/>
<meta property="og:type" content="article"/>
<meta property="og:site_name" content="BCovered"/>
<meta property="og:locale" content="en_ZA"/>
<meta property="og:title" content="${title}"/>
<meta property="og:description" content="${description}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${image}"/>
<meta property="og:image:secure_url" content="${image}"/>
<meta property="og:image:alt" content="${title}"/>
<meta property="og:image:type" content="image/jpeg"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${title}"/>
<meta name="twitter:description" content="${description}"/>
<meta name="twitter:image" content="${image}"/>
<link rel="canonical" href="${url}"/>
</head>
<body>
  <p><a href="${url}">${title}</a></p>
  <p><img src="${image}" alt="${title}" width="1200" height="630"/></p>
  ${redirect}
</body>
</html>`
}

export function isCrawler(userAgent) {
  return /facebookexternalhit|Facebot|WhatsApp|Twitterbot|Slackbot|LinkedInBot|Discordbot|TelegramBot|SkypeUriPreview|redditbot|Applebot|Iframely|Embedly|Pinterest|vkShare/i.test(userAgent || '')
}
