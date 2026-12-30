import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { websiteImage } from '../content/assets'
import { ADD_ONS, BENEFITS, COVERS, PARTNERS, PET_COVER, QUOTE_LINK, STEPS, type Art, type Faq } from '../content/website'
import { articleHref } from '../content/seo'
import { formatNewsDate, newsDay, type NewsCard } from '../lib/websiteApi'
import { ShareArticle } from './ShareArticle'

const ICONS = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  mail: 'M3 6h18v13H3zM3 7l9 7 9-7',
  chat: 'M4 20l1.3-4.2A8 8 0 1 1 8.5 19zM9 9c0 3.5 2.5 6 6 6l.5-2-2-.8-1 .8c-1-.5-1.7-1.2-2-2l.8-1L10.5 8z',
  insta: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 7v.01',
  fb: 'M14 21v-8h3l.5-3.5H14V7.5c0-1 .5-1.7 1.8-1.7H17.5V3H15c-2.8 0-4.3 1.6-4.3 4.2v2.3H8V13h2.7v8',
  x: 'M4 4l16 16M20 4L4 20',
}
export type IconName = keyof typeof ICONS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

export function Img({ file, w, h, alt = '', lazy = true }: Art & { alt?: string; lazy?: boolean }) {
  return <img src={websiteImage(file)} alt={alt} width={w} height={h} loading={lazy ? 'lazy' : undefined} />
}

export function Logo({ light, lazy = false }: { light: boolean; lazy?: boolean }) {
  return (
    <Link to="/" className="logo">
      <Img file={light ? 'logo-light.webp' : 'logo-dark.webp'} alt="BCovered home" w={194} h={201} lazy={lazy} />
    </Link>
  )
}

export function Wave() {
  return (
    <svg className="wave" viewBox="0 0 1440 330" preserveAspectRatio="none" aria-hidden="true">
      <path fill="#8bd8bd" d="M0 292C170 250 262 178 372 112 520 24 690 46 880 58 1120 72 1290 58 1440 0V330H0Z" />
      <path fill="#fff" d="M0 330C210 306 306 226 428 160 566 88 720 92 900 98 1130 106 1300 98 1440 52V330Z" />
    </svg>
  )
}

export function CompareCta() {
  return (
    <Link to={QUOTE_LINK} className="bc-btn">
      Compare quotes in under 3 minutes <Icon name="arrow" />
    </Link>
  )
}

export function Hero({ title, lead, art, pic, action, parent, crumb }: { title: string; lead?: ReactNode; art?: Art; pic?: { src: string; alt: string }; action?: ReactNode; parent?: { to: string; label: string }; crumb?: string }) {
  const hasArt = Boolean(art || pic)
  return (
    <section className={`hero inner dark${parent ? ' article' : ''}`}>
      <div className="wrap">
        <div className={hasArt ? undefined : 'solo'}>
          <nav className="crumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            {parent && (
              <>
                <Link to={parent.to}>{parent.label}</Link>
                <span aria-hidden="true">/</span>
              </>
            )}
            <span>{crumb ?? (parent ? 'Article' : title)}</span>
          </nav>
          <h1 tabIndex={-1}>{title}</h1>
          {lead && <p className="lead">{lead}</p>}
          {action && <div className="hero-acts">{action}</div>}
        </div>
        {art && (
          <div className="tile">
            <Img {...art} lazy={false} />
          </div>
        )}
        {pic && (
          <div className="tile photo">
            <img src={pic.src} alt={pic.alt} />
          </div>
        )}
      </div>
      <Wave />
    </section>
  )
}

export function CoverCards() {
  return (
    <div className="covers">
      {COVERS.map((c) => (
        <Link key={c.to} to={c.to}>
          <Img {...c.art} lazy={false} />
          {c.label}
          <Icon name="arrow" />
        </Link>
      ))}
    </div>
  )
}

function ExtraCard({ c }: { c: typeof PET_COVER }) {
  return (
    <Link to={c.to}>
      <img src={c.src} alt="" width={c.w} height={c.h} />
      {c.label}
      <Icon name="arrow" />
    </Link>
  )
}

export function HomeCovers() {
  return (
    <div className="cover-groups">
      <div>
        <h3 className="cover-label">Personal cover</h3>
        <div className="covers four">
          {COVERS.map((c) => (
            <Link key={c.to} to={c.to}>
              <Img {...c.art} lazy={false} />
              {c.label}
              <Icon name="arrow" />
            </Link>
          ))}
          <ExtraCard c={PET_COVER} />
        </div>
      </div>
      <div>
        <h3 className="cover-label">Add-ons</h3>
        <div className="covers addon">
          {ADD_ONS.map((c) => <ExtraCard key={c.to} c={c} />)}
        </div>
      </div>
    </div>
  )
}

export function HubCard({ to, title, body, icon }: { to: string; title: string; body: string; icon: ReactNode }) {
  return (
    <Link to={to}>
      <span className="hub-ico" aria-hidden="true">{icon}</span>
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
      <Icon name="arrow" />
    </Link>
  )
}

export function Partners() {
  const [stopped, setStopped] = useState(false)
  return (
    <section className={`band${stopped ? ' stopped' : ''}`}>
      <div className="wrap">
        <h2>Our trusted partners</h2>
        <p className="lead">
          Every insurance partner we work with holds a valid FSP licence and undergoes a thorough internal vetting process to ensure they align with our compliance requirements and quality benchmarks.
        </p>
      </div>
      <div className="slider">
        <div className="track">
          {[0, 1, 2, 3].map((k) => (
            <ul key={k} className="partners" aria-hidden={k ? true : undefined}>
              {PARTNERS.map((p) => (
                <li key={p.file}>
                  <Img file={p.file} w={p.w} h={p.h} alt={k ? '' : p.name} lazy={false} />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <div className="wrap">
        <button className="pause" type="button" onClick={() => setStopped((s) => !s)}>
          {stopped ? 'Play logos' : 'Pause logos'}
        </button>
      </div>
    </section>
  )
}

const N = '#041830', G = '#6ac7a2', D = '#56b590', L = '#90ffd4', C = '#f84c39'
const STEP_ART = {
  doc: (
    <>
      <rect x="24" y="12" width="62" height="83" rx="8" fill={N} />
      <rect x="31" y="20" width="48" height="67" rx="3" fill="#fff" />
      <rect x="39" y="6" width="32" height="14" rx="4" fill={G} />
      <g fill="none" stroke={G} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M38 36l4 4 7-8M38 53l4 4 7-8M38 70l4 4 7-8" />
        <path d="M57 37h14M57 54h14M57 71h8" />
      </g>
      <g transform="rotate(38 88 58)">
        <rect x="82" y="30" width="12" height="44" fill={C} />
        <path d="M82 30v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3z" fill={N} />
        <path d="M82 74h12l-6 13z" fill={L} />
        <path d="M85.2 81h5.6L88 87z" fill={N} />
      </g>
    </>
  ),
  mail: (
    <>
      <path d="M16 46 60 14l44 32v10H16z" fill={N} />
      <rect x="28" y="8" width="64" height="66" rx="6" fill={G} />
      <path d="M66 8h8l17 35v16zM80 8h6l6 12v13z" fill={L} />
      <circle cx="45" cy="25" r="8" fill="#fff" />
      <path d="M41.5 25l2.5 2.6 4.6-5.4" fill="none" stroke={D} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M59 25h20M39 41h40" stroke={N} strokeWidth="5" strokeLinecap="round" />
      <path d="M16 46l44 30 44-30v42a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8z" fill={N} />
      <path d="M20 92l31-24M100 92 69 68" stroke="#283a58" strokeWidth="3" strokeLinecap="round" />
      <circle cx="98" cy="46" r="10" fill={C} />
    </>
  ),
  pick: (
    <>
      <rect x="14" y="10" width="82" height="84" rx="9" fill={N} />
      <circle cx="35" cy="31" r="11" fill={G} />
      <path d="M30 31l4 4 7-8" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M56 26h28M56 37h18" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="24" y="54" width="62" height="24" rx="8" fill={C} />
      <path d="M72 60l34 14-14 5.5-6 14.5z" fill={G} stroke="#fff" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" />
      <path d="M72 60l34 14-14 5.5z" fill={L} />
    </>
  ),
  phone: (
    <>
      <path d="M33 14c-9 3-14 11-12 22 5 27 24 47 50 54 11 3 20-2 23-11 1-3 0-6-3-8l-15-9c-3-2-6-1-8 1l-5 6c-12-5-20-14-25-26l6-5c3-2 3-5 2-8l-6-14c-1-2-4-3-7-2z" fill={N} />
      <path d="M35 23l5 12M71 80l12-1" stroke={G} strokeWidth="5" strokeLinecap="round" />
      <g fill="none" strokeWidth="6" strokeLinecap="round">
        <path d="M64 34a15 15 0 0 1 13 14" stroke={D} />
        <path d="M66 18a31 31 0 0 1 27 29" stroke={G} />
      </g>
      <circle cx="61" cy="50" r="5" fill={C} />
    </>
  ),
}

export function HowItWorks() {
  return (
    <section className="band mist">
      <div className="wrap">
        <h2>How it works</h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.art} className="step">
              <svg className="stepart" viewBox="0 0 120 104" aria-hidden="true">
                <ellipse cx="60" cy="96" rx="50" ry="7" fill="#d5ebe7" />
                {STEP_ART[s.art]}
              </svg>
              <div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function Pic({ file, w, h }: Art) {
  return (
    <span className="pic">
      <Img file={file} w={w} h={h} />
    </span>
  )
}

export function Benefits() {
  return (
    <ul className="benefits">
      {BENEFITS.map((b) => (
        <li key={b.file}>
          <Pic {...b} />
          {b.label}
        </li>
      ))}
    </ul>
  )
}

export function Faqs({ items }: { items: Faq[] }) {
  return (
    <div className="faq">
      {items.map((f) => (
        <details key={f.q}>
          <summary>
            {f.q}
            <Icon name="plus" />
          </summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  )
}

export function Post({ a }: { a: NewsCard }) {
  const p = (a.profile ?? {}) as { category?: string; read_minutes?: number }
  return (
    <article className="post">
      <Link className="post-link" to={articleHref(a.path)}>
        <img src={a.image_url || websiteImage('news-1.webp')} alt="" width={640} height={360} loading="lazy" />
        <div>
          {p.category && <span className="post-cat">{p.category}</span>}
          {a.published_at && (
            <span className="post-meta">
              <time dateTime={newsDay(a.published_at)}>{formatNewsDate(a.published_at)}</time>
              {p.read_minutes ? ` · ${p.read_minutes} min read` : ''}
            </span>
          )}
          <h3>{a.title}</h3>
          {a.excerpt && <p>{a.excerpt}</p>}
        </div>
      </Link>
      <div className="post-share">
        <ShareArticle title={a.title} path={a.path} excerpt={a.excerpt} imageUrl={a.image_url} />
      </div>
    </article>
  )
}

export function FinalCta() {
  return (
    <section className="band dark cta">
      <div className="wrap">
        <h2>Ready to compare?</h2>
        <CompareCta />
      </div>
    </section>
  )
}
