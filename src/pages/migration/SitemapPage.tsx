import { Link } from 'react-router-dom'
import { Hero } from './components/site'
import { articleHref } from './content/seo'
import { ADD_ONS, NAV, PET_COVER } from './content/website'
import { useNews } from './lib/websiteApi'

const PAGES = [...NAV, PET_COVER, ...ADD_ONS, { to: '/calculators', full: 'Calculators' }, { to: '/pi', full: 'Personal Information' }, { to: '/terms', full: 'Terms & Conditions' }]

export default function MigrationSitemapPage() {
  const news = useNews(0, 200)
  return (
    <>
      <Hero title="Sitemap" lead="Every page on our website." />
      <section className="band tight">
        <div className="wrap split">
          <div>
            <h2>Pages</h2>
            <ul className="links">
              {PAGES.map((p) => (
                <li key={p.to}>
                  <Link to={p.to}>{p.full}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Articles</h2>
            <ul className="links">
              {(news.data?.items ?? []).map((a) => (
                <li key={a.id}>
                  <Link to={articleHref(a.path)}>{a.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
