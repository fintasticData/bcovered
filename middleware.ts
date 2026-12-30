import { next, rewrite } from '@vercel/functions'

const CRAWLER = /facebookexternalhit|Facebot|WhatsApp|Twitterbot|Slackbot|LinkedInBot|Discordbot|TelegramBot|SkypeUriPreview|redditbot|Applebot|Iframely|Embedly|Pinterest|vkShare/i

export const config = {
  matcher: ['/news/:path*', '/result/Articles/:path*'],
  runtime: 'nodejs',
}

export default function middleware(request: Request) {
  const url = new URL(request.url)
  if (url.pathname === '/news' || url.pathname === '/news/') return next()
  if (!CRAWLER.test(request.headers.get('user-agent') || '')) return next()
  const dest = new URL('/api/news-share', url.origin)
  dest.searchParams.set('path', url.pathname)
  return rewrite(dest)
}
