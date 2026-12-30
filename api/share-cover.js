import { articleCoverJpeg, articlePath, loadPublishedArticle } from './_articleShare.js'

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
    const cover = article ? await articleCoverJpeg(article) : null
    if (!cover) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('Article image not found.')
      return
    }
    res.statusCode = 200
    res.setHeader('Content-Type', cover.type)
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.end(Buffer.from(cover.body))
  } catch (err) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end(err instanceof Error ? err.message : 'Article image could not be prepared.')
  }
}
