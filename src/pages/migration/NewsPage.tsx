import { useState } from 'react'
import { Hero, Post } from './components/site'
import { useNews } from './lib/websiteApi'

const PAGE = 12

export default function MigrationNewsPage() {
  const [size, setSize] = useState(PAGE)
  const news = useNews(0, size)
  const items = news.data?.items ?? []
  return (
    <>
      <Hero title="News" lead="Keep up to date with our latest news & blog articles." />
      <section className="band tight">
        <div className="wrap">
          <h2 className="vh">All articles</h2>
          {news.isPending && <p role="status">Loading articles…</p>}
          {news.isError && (
            <div className="more" role="alert">
              <p>We couldn’t load the articles just now.</p>
              <div className="more">
                <button type="button" className="bc-btn line" onClick={() => news.refetch()}>
                  Try again
                </button>
              </div>
            </div>
          )}
          {news.isSuccess && items.length === 0 && <p>New articles will appear here soon.</p>}
          <div className="posts">
            {items.map((a) => (
              <Post key={a.id} a={a} />
            ))}
          </div>
          {(news.data?.total ?? 0) > items.length && (
            <div className="pager">
              <button type="button" className="bc-btn line" onClick={() => setSize((s) => s + PAGE)}>
                Show more articles
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
