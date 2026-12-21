import { Link } from 'react-router-dom'
import { ArrowRight, Check, Radio, Shield } from 'lucide-react'
import { migAssets } from './content/assets'
import {
  about,
  benefits,
  cartrack,
  coverChoices,
  coverGroups,
  faqs,
  howItWorks,
  MIGRATION_BASE,
  newsItems,
  partners,
  reviews,
} from './content/site'

export default function MigrationHomePage() {
  return (
    <>
      <section className="mig-hero">
        <div className="mig-hero-bg" aria-hidden>
          <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
            <rect width="1440" height="900" fill="#243665" />
            <path
              fill="#8ed8c1"
              d="M980,0
                 C1120,120 1240,280 1440,380
                 L1440,900
                 L760,900
                 C860,620 900,220 980,0 Z"
            />
            <path
              fill="#ffffff"
              d="M1040,0
                 C1180,140 1300,300 1440,420
                 L1440,900
                 L820,900
                 C920,640 960,240 1040,0 Z"
            />
          </svg>
        </div>
        <div className="mig-wrap mig-hero-grid">
          <div className="mig-hero-copy">
            <h1>Insurance as simple as</h1>
            <div className="mig-abc" aria-hidden>
              <span className="mig-abc-tile">A</span>
              <span className="mig-abc-tile">B</span>
              <span className="mig-abc-word">Covered.</span>
            </div>
            <Link className="mig-btn mig-btn-mint mig-btn-hero" to={`${MIGRATION_BASE}/car-insurance#quote`}>
              Compare quotes in under 3 minutes <ArrowRight size={18} />
            </Link>
          </div>
          <div className="mig-hero-spacer" aria-hidden />
        </div>
      </section>

      <section className="mig-section" id="cover">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">Cover Options</span>
          <h2 className="mig-title">Choose Your Cover</h2>
          <p className="mig-lead">What type of insurance do you want to compare?</p>
          <div className="mig-cover-groups">
            {coverGroups.map((group) => (
              <div key={group.id} className="mig-cover-group">
                <h3 className="mig-cover-group-label">{group.label}</h3>
                <div className="mig-cover-tiles">
                  {group.slugs.map((slug) => {
                    const p = coverChoices.find((c) => c.slug === slug)
                    if (!p) return null
                    const art = (
                      <>
                        <span className="mig-cover-tile-art">
                          <img src={migAssets.covers[p.slug]} alt="" />
                        </span>
                        <span className="mig-cover-tile-label">{p.shortLabel}</span>
                        {p.comingSoon ? <span className="mig-cover-soon">Coming soon</span> : null}
                      </>
                    )
                    if (p.comingSoon || !p.href) {
                      return (
                        <div key={p.slug} className="mig-cover-tile is-soon" aria-disabled="true">
                          {art}
                        </div>
                      )
                    }
                    return (
                      <Link key={p.slug} to={p.href} className="mig-cover-tile">
                        {art}
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="mig-fine" style={{ marginTop: '1.35rem' }}>
            Need a recovery tracker or dashcam for car cover?{' '}
            <Link to={cartrack.href} style={{ color: 'var(--mig-navy)', fontWeight: 700 }}>
              Explore Cartrack
            </Link>
          </p>
        </div>
      </section>

      <section className="mig-section mig-section-mist" id="cartrack">
        <div className="mig-wrap mig-split">
          <div>
            <span className="mig-eyebrow">{cartrack.hero.eyebrow}</span>
            <h2 className="mig-title">{cartrack.hero.title}</h2>
            <p className="mig-lead" style={{ margin: '0 0 1.25rem', textAlign: 'left', maxWidth: 'none' }}>
              {cartrack.hero.lead}
            </p>
            <div className="mig-cartrack-home-points">
              {cartrack.capabilities.slice(0, 4).map((item) => (
                <div key={item.title} className="mig-benefit">
                  <span className="mig-check">
                    <Check size={16} strokeWidth={3} />
                  </span>
                  {item.title}
                </div>
              ))}
            </div>
            <div className="mig-form-actions" style={{ marginTop: '1.35rem' }}>
              <Link className="mig-btn mig-btn-navy" to={cartrack.href}>
                Explore Trackers packages <ArrowRight size={16} />
              </Link>
              <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}/car-insurance#tracking-device`}>
                Tracking &amp; car cover <ArrowRight size={16} />
              </Link>
            </div>
          </div>
          <div className="mig-quote-box">
            <div
              className="mig-cover-icon"
              style={{ marginBottom: '1rem', width: 72, height: 72, borderRadius: 16 }}
              aria-hidden
            >
              <Radio size={32} strokeWidth={1.75} />
            </div>
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--mig-navy)', fontSize: '1.15rem' }}>
              Trusted vehicle technology
            </h3>
            <div className="mig-cartrack-stats" style={{ marginBottom: '1rem' }}>
              <div>
                <strong>{cartrack.trust.recoveries}</strong>
                <span>{cartrack.trust.recoveriesLabel}</span>
              </div>
              <div>
                <strong>{cartrack.trust.subscribers}</strong>
                <span>{cartrack.trust.subscribersLabel}</span>
              </div>
            </div>
            <p style={{ margin: '0 0 1.15rem', color: 'var(--mig-muted)', lineHeight: 1.55 }}>
              {cartrack.trust.body}
            </p>
            <a className="mig-btn mig-btn-mint" href={cartrack.brochurePdf} download>
              Download brochure <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-tight">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">Our trusted partners</span>
          <div className="mig-partners">
            {partners.map((p) => {
              const logo = migAssets.partners[p.name as keyof typeof migAssets.partners]
              return (
                <div key={p.name} className="mig-partner-logo">
                  {logo ? <img src={logo} alt={p.name} /> : <span style={{ color: p.color }}>{p.name}</span>}
                </div>
              )
            })}
          </div>
          <p className="mig-fine">
            Insurance partners on our panel hold valid FSP licences and are vetted for compliance. Cartrack is our
            tracking partner featured under Trackers.
          </p>
        </div>
      </section>

      <section className="mig-section">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">{about.eyebrow}</span>
          <h2 className="mig-title">{about.title}</h2>
          <p className="mig-lead">{about.body}</p>
          <div style={{ marginTop: '1.35rem' }}>
            <Link className="mig-btn mig-btn-navy" to={`${MIGRATION_BASE}/about-us`}>
              More <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">What We Do</span>
          <h2 className="mig-title">{about.trustTitle}</h2>
          <p className="mig-lead">{about.trustBody}</p>
          <div className="mig-reviews-head">
            <img src={migAssets.googleReviews} alt="Google Reviews" className="mig-reviews-badge" />
            <h3>Read Our Latest Reviews</h3>
          </div>
          <div className="mig-reviews">
            {reviews.map((r) => (
              <blockquote key={r.name} className="mig-review">
                <p>“{r.quote}”</p>
                <strong>{r.name}</strong>
              </blockquote>
            ))}
          </div>
          <div className="mig-benefit-grid">
            {benefits.map((b, i) => (
              <div key={b} className="mig-benefit">
                {migAssets.benefitIcons[i] ? (
                  <span className="mig-benefit-icon">
                    <img src={migAssets.benefitIcons[i]} alt="" />
                  </span>
                ) : (
                  <span className="mig-check">
                    <Check size={16} strokeWidth={3} />
                  </span>
                )}
                {b}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-navy">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">How It Works</span>
          <h2 className="mig-title">Four simple steps</h2>
          <div className="mig-steps">
            {howItWorks.map((s) => (
              <article key={s.step} className="mig-step">
                <div className="mig-step-num">{s.step}</div>
                <h4>{s.title}</h4>
                <p>{s.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">Our Solutions</span>
          <p className="mig-lead" style={{ marginBottom: '1.5rem' }}>
            {about.solutionsBody}
          </p>
          <div className="mig-form-actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link className="mig-btn mig-btn-mint" to={`${MIGRATION_BASE}/car-insurance#quote`}>
              Compare quotes in under 3 minutes <ArrowRight size={18} />
            </Link>
            <Link className="mig-btn mig-btn-ghost" to={cartrack.href}>
              Trackers — Cartrack packages <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">FAQ</span>
          <h2 className="mig-title">Got Questions?</h2>
          <div className="mig-faq">
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">Our Blog</span>
          <h2 className="mig-title">Read Our Latest News & Blog</h2>
          <p className="mig-lead">Keep up to date with our latest news & blog articles.</p>
          <div className="mig-news-grid">
            {newsItems.slice(0, 6).map((n) => (
              <Link key={n.id} to={`${MIGRATION_BASE}/news#${n.id}`} className="mig-news-card">
                <div
                  className="mig-news-thumb"
                  style={{
                    backgroundImage: `url(${migAssets.news[n.id as keyof typeof migAssets.news] ?? ''})`,
                  }}
                />
                <div className="mig-news-body">
                  <time>{n.date}</time>
                  <h5>{n.title}</h5>
                </div>
              </Link>
            ))}
          </div>
          <div style={{ marginTop: '1.75rem' }}>
            <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}/news`}>
              VIEW ALL
            </Link>
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist" aria-hidden>
        <div className="mig-wrap mig-center">
          <Shield size={28} color="var(--mig-mint-deep)" style={{ marginInline: 'auto' }} />
          <p className="mig-fine" style={{ marginTop: '0.75rem' }}>
            Indicative quotes only. Final underwriting and policy issue sit with your selected insurer.
          </p>
        </div>
      </section>
    </>
  )
}
