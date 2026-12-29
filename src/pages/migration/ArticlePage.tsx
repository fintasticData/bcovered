import { Link, useLocation } from 'react-router-dom'
import { ArticleBody } from './components/ArticleBody'
import { FinalCta, Hero } from './components/site'
import { websiteImage } from './content/assets'
import { articleMeta, NOT_FOUND_META } from './content/seo'
import { usePageMeta } from './lib/usePageMeta'
import { formatNewsDate, newsDay, useArticle } from './lib/websiteApi'
import MigrationNotFoundPage from './NotFoundPage'

function decode(path: string) {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

export default function ArticlePage() {
  const { pathname } = useLocation()
  const q = useArticle(decode(pathname.replace(/\/+$/, '')))
  const a = q.data
  usePageMeta(a ? articleMeta(a) : q.isSuccess ? NOT_FOUND_META : null)

  if (q.isPending)
    return (
      <section className="band">
        <div className="wrap">
          <p role="status">Loading article…</p>
        </div>
      </section>
    )
  if (q.isError)
    return (
      <>
        <Hero title="News" parent={{ to: '/news', label: 'News' }} />
        <section className="band tight">
          <div className="wrap" role="alert">
            <p>We couldn’t load this article just now.</p>
            <div className="more">
              <button type="button" className="bc-btn line" onClick={() => q.refetch()}>
                Try again
              </button>
            </div>
          </div>
        </section>
      </>
    )
  if (!a) return <MigrationNotFoundPage />

  const sources = (a.sources ?? []).filter((s) => /^https?:\/\//.test(s.url))
  return (
    <>
      <Hero title={a.title} lead={a.excerpt || undefined} parent={{ to: '/news', label: 'News' }} />
      <section className="band tight">
        <div className="wrap">
          <article className="prose">
            <img className="article-img" src={a.image_url || websiteImage('news-1.webp')} alt="" width={372} height={193} />
            {a.published_at && (
              <p className="note">
                <time dateTime={newsDay(a.published_at)}>{formatNewsDate(a.published_at)}</time>
              </p>
            )}
            <ArticleBody body={a.body} />
            {sources.length > 0 && (
              <aside className="sources" aria-label="Sources">
                <h2>Sources</h2>
                <ul>
                  {sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
                        {s.title || s.url}
                      </a>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
            <p className="note">This article is general information and is not financial advice.</p>
            <div className="more">
              <Link to="/news" className="bc-btn line">
                Back to all articles
              </Link>
            </div>
          </article>
        </div>
      </section>
      <FinalCta />
    </>
  )
}
