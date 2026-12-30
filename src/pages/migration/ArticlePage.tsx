import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, Banknote, Car, Check, CircleCheck, CloudLightning, Cpu, FileText, House, ShieldCheck, TriangleAlert, Users } from 'lucide-react'
import { ArticleBlocks } from './components/ArticleBody'
import { ShareArticle } from './components/ShareArticle'
import { FinalCta, Hero, Icon, Post, Wave } from './components/site'
import { websiteImage } from './content/assets'
import { articleMeta, NOT_FOUND_META } from './content/seo'
import { blocksOf, guessCategory, normaliseProfile, plain, type HighlightIcon } from './lib/articleProfile'
import { usePageMeta } from './lib/usePageMeta'
import { formatNewsDate, newsDay, useArticle, useNews, type NewsArticle } from './lib/websiteApi'
import MigrationNotFoundPage from './NotFoundPage'

const HIGHLIGHT = { car: Car, home: House, money: Banknote, shield: ShieldCheck, weather: CloudLightning, tech: Cpu, document: FileText, alert: TriangleAlert, people: Users, check: CircleCheck } satisfies Record<HighlightIcon, unknown>

function decode(path: string) {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function Related({ a, category }: { a: NewsArticle; category: string }) {
  const q = useNews(0, 24)
  const items = (q.data?.items ?? []).filter((x) => x.id !== a.id)
  const same = (x: (typeof items)[number]) => ((x.profile as { category?: string } | undefined)?.category ?? guessCategory(`${x.title} ${x.excerpt}`)) === category
  const picks = [...items.filter(same), ...items.filter((x) => !same(x))].slice(0, 3)
  if (!picks.length) return null
  return (
    <section className="band mist">
      <div className="wrap">
        <h2>Keep reading</h2>
        <div className="posts" style={{ marginTop: 28 }}>
          {picks.map((x) => <Post key={x.id} a={x} />)}
        </div>
        <div className="more">
          <Link to="/news" className="bc-btn line">Back to all articles</Link>
        </div>
      </div>
    </section>
  )
}

function Article({ a }: { a: NewsArticle }) {
  const p = useMemo(() => normaliseProfile(a.profile, a), [a])
  const blocks = useMemo(() => blocksOf(a.body), [a.body])
  const [open, setOpen] = useState<Set<number>>(() => new Set())
  const [checked, setChecked] = useState<Set<number>>(() => new Set())
  const sources = (a.sources ?? []).filter((s) => /^https?:\/\//.test(s.url))
  const allOpen = p.sections.length > 0 && open.size === p.sections.length

  const toggle = (set: Set<number>, i: number) => {
    const next = new Set(set)
    if (next.has(i)) next.delete(i)
    else next.add(i)
    return next
  }
  const reveal = (i: number) => {
    setOpen((s) => new Set(s).add(i))
    const el = document.getElementById(`part-${i}`)
    el?.scrollIntoView({ block: 'start' })
    el?.querySelector('button')?.focus({ preventScroll: true })
  }

  return (
    <>
      <article className="story">
        <header className="hero dark story-hero">
          <div className="wrap">
            <div className="story-intro">
              <nav className="crumb" aria-label="Breadcrumb">
                <Link to="/">Home</Link>
                <span aria-hidden="true">/</span>
                <Link to="/news">News</Link>
                <span aria-hidden="true">/</span>
                <span>Article</span>
              </nav>
              <div className="story-meta">
                <span className="story-cat">{p.category}</span>
                {a.published_at && <time dateTime={newsDay(a.published_at)}>{formatNewsDate(a.published_at)}</time>}
                <span><Icon name="clock" /> {p.read_minutes} min read</span>
                <ShareArticle title={a.title} path={a.path} excerpt={a.excerpt} imageUrl={a.image_url} />
              </div>
              <h1 tabIndex={-1}>{a.title}</h1>
              {p.big_picture && (
                <div className="story-big">
                  <b>The big picture</b>
                  <p>{p.big_picture}</p>
                </div>
              )}
            </div>
            <div className="story-art">
              <img src={a.image_url || websiteImage('news-1.webp')} alt="" width={960} height={540} />
            </div>
          </div>
          <Wave />
        </header>

        <div className="wrap story-main">
          {p.facts.length > 0 && (
            <section aria-labelledby="story-facts">
              <h2 id="story-facts" className="vh">Key facts</h2>
              <ul className={`story-facts n${p.facts.length}`}>
                {p.facts.map((f, i) => (
                  <li key={i}>
                    <strong>{f.value}</strong>
                    <span>{f.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {p.highlights.length > 0 && (
            <section className="story-block" aria-labelledby="story-glance">
              <p className="story-kicker">The short version</p>
              <h2 id="story-glance">At a glance</h2>
              <ul className={`story-glance n${p.highlights.length}`}>
                {p.highlights.map((h, i) => {
                  const I = HIGHLIGHT[h.icon]
                  const inner = (
                    <>
                      <span className="story-ico" aria-hidden="true"><I /></span>
                      <span className="story-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                      <strong>{h.title}</strong>
                      <span className="story-text">{h.text}</span>
                      {h.section >= 0 && <span className="story-go">Read more <Icon name="arrow" /></span>}
                    </>
                  )
                  return (
                    <li key={i}>
                      {h.section >= 0 ? <button type="button" onClick={() => reveal(h.section)}>{inner}</button> : <div>{inner}</div>}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {(p.audience.length > 0 || p.checklist.length > 0) && (
            <section className="story-you" aria-label="What this means for you">
              {p.audience.length > 0 && (
                <div className="story-who">
                  <h2>Who this affects</h2>
                  <ul>{p.audience.map((w) => <li key={w}>{w}</li>)}</ul>
                </div>
              )}
              {p.checklist.length > 0 && (
                <div className="story-check">
                  <h2>Worth checking</h2>
                  <ul>
                    {p.checklist.map((c, i) => (
                      <li key={i}>
                        <label>
                          <input type="checkbox" checked={checked.has(i)} onChange={() => setChecked((s) => toggle(s, i))} />
                          <span className="story-box" aria-hidden="true"><Check /></span>
                          <span>{c}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {p.sections.length > 0 && (
            <section className="story-block story-deep" aria-labelledby="story-deep">
              <p className="story-kicker">The full story</p>
              <h2 id="story-deep">Go deeper</h2>
              <p className="lead">Open any part for the detail.</p>
              <div className="story-tools">
                <button type="button" className="pause" onClick={() => setOpen(allOpen ? new Set() : new Set(p.sections.map((_, i) => i)))}>
                  {allOpen ? 'Collapse all' : 'Expand all'}
                </button>
              </div>
              <ol className="story-parts">
                {p.sections.map((s, i) => {
                  const isOpen = open.has(i)
                  const part = blocks.slice(s.start, p.sections[i + 1]?.start ?? blocks.length)
                  const shown = part[0]?.kind === 'heading' && plain(part[0].text).toLowerCase() === s.title.toLowerCase() ? part.slice(1) : part
                  return (
                    <li key={i} id={`part-${i}`} className={isOpen ? 'on' : undefined}>
                      <h3>
                        <button type="button" aria-expanded={isOpen} aria-controls={`part-body-${i}`} onClick={() => setOpen((o) => toggle(o, i))}>
                          <span className="story-step" aria-hidden="true">{i + 1}</span>
                          <span className="story-part-head">
                            <span className="story-part-title">{s.title}</span>
                            {s.summary && <span className="story-part-sum">{s.summary}</span>}
                          </span>
                          <Icon name="plus" />
                        </button>
                      </h3>
                      <div id={`part-body-${i}`} className="story-part-body" hidden={!isOpen}>
                        <ArticleBlocks blocks={shown} />
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          )}

          {sources.length > 0 && (
            <aside className="story-sources" aria-labelledby="story-src">
              <h2 id="story-src">Sources</h2>
              <ul>
                {sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
                      <small>{host(s.url)}</small>
                      <span>{s.title || s.url}</span>
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
          )}
          <div className="story-share">
            <ShareArticle title={a.title} path={a.path} excerpt={a.excerpt} imageUrl={a.image_url} />
          </div>
          <p className="note">This article is general information and is not financial advice.</p>
        </div>
      </article>
      <Related a={a} category={p.category} />
      <FinalCta />
    </>
  )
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
  return <Article key={a.id} a={a} />
}
