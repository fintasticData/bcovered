import { articlePath, articleShareUrl, isCrawler, loadPublishedArticle, shareCardHtml } from './_articleShare.js'

export default async function handler(req, res) {
  const host = req.headers.host || 'bcovered.vercel.app'
  const url = new URL(req.url || '/', `https://${host}`)
  const path = articlePath(url.searchParams.get('path') || '')
  if (!path) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end('Provide a published article path.')
    return
  }
  try {
    const article = await loadPublishedArticle(path)
    if (!article) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('Article not found.')
      return
    }
    if (!isCrawler(req.headers['user-agent'])) {
      res.statusCode = 302
      res.setHeader('Location', articleShareUrl(article.path))
      res.end()
      return
    }
    res.statusCode = 200
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400')
    res.end(shareCardHtml(article))
  } catch (err) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end(err instanceof Error ? err.message : 'The article share card could not be prepared.')
  }
}
