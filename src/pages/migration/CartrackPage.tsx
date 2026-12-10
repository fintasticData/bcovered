import { Link } from 'react-router-dom'
import { ArrowRight, Check, Download, ExternalLink } from 'lucide-react'
import { PageHero } from './components/PageHero'
import { migAssets } from './content/assets'
import { cartrack, MIGRATION_BASE } from './content/site'

const packageImages = {
  roadVision: migAssets.cartrack.roadVision,
  dualVision: migAssets.cartrack.dualVision,
} as const

export default function MigrationCartrackPage() {
  const { hero, trust, packages, contractNote, pricingNote, landingUrl, brochurePdf } = cartrack

  return (
    <div className="mig-cartrack-brand">
      <PageHero title="Trackers" crumbs={[{ label: 'Trackers' }]} />

      <section className="mig-section">
        <div className="mig-wrap mig-split">
          <div>
            <img
              className="mig-cartrack-logo"
              src={migAssets.cartrack.logoHoriz}
              alt="Cartrack"
              width={220}
              height={80}
            />
            <span className="mig-eyebrow" style={{ display: 'block', marginTop: '1.25rem' }}>
              {hero.eyebrow}
            </span>
            <h2 className="mig-title mig-cartrack-title" style={{ marginTop: '0.85rem' }}>
              {hero.title}
            </h2>
            <p className="mig-lead mig-cartrack-body" style={{ margin: '0 0 1.25rem', textAlign: 'left', maxWidth: 'none' }}>
              {hero.lead}
            </p>
            <div className="mig-form-actions">
              <a className="mig-btn mig-cartrack-btn" href="#packages">
                Explore our packages <ArrowRight size={16} />
              </a>
              <a
                className="mig-btn mig-cartrack-btn-outline"
                href={landingUrl}
                target="_blank"
                rel="noreferrer"
              >
                Continue to Cartrack <ExternalLink size={16} />
              </a>
              <a className="mig-btn mig-btn-ghost" href={brochurePdf} download>
                Download brochure <Download size={16} />
              </a>
            </div>
          </div>
          <div className="mig-cartrack-hero-media">
            <img src={migAssets.cartrack.lifestyle} alt="" />
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap">
          <div className="mig-cartrack-stats">
            <div>
              <strong>{trust.recoveries}</strong>
              <span>{trust.recoveriesLabel}</span>
            </div>
            <div>
              <strong>{trust.subscribers}</strong>
              <span>{trust.subscribersLabel}</span>
            </div>
          </div>
          <p className="mig-lead mig-cartrack-body" style={{ margin: '1.25rem 0 0', textAlign: 'left', maxWidth: '42rem' }}>
            {trust.body}
          </p>
        </div>
      </section>

      <section className="mig-section" id="packages">
        <div className="mig-wrap">
          <span className="mig-eyebrow">Packages</span>
          <h2 className="mig-title mig-cartrack-title">Choose a Cartrack package</h2>
          <p className="mig-lead mig-cartrack-body" style={{ marginBottom: '0.5rem', textAlign: 'left' }}>
            Monthly rental Incl. VAT. Cartrack is the sole tracking partner featured on this page.
          </p>
          <p className="mig-cartrack-contract">{contractNote}</p>
          <div className="mig-cartrack-plan-grid">
            {packages.map((plan) => {
              const imageSrc = plan.imageKey ? packageImages[plan.imageKey] : null

              return (
                <article key={plan.id} className="mig-cartrack-plan">
                  {imageSrc ? (
                    <div className="mig-cartrack-plan-media">
                      <img src={imageSrc} alt="" />
                    </div>
                  ) : (
                    <div className="mig-cartrack-plan-media mig-cartrack-plan-media-empty" aria-hidden>
                      <span>{plan.kind === 'tracking' ? 'Tracking' : 'Camera'}</span>
                    </div>
                  )}
                  <h3>{plan.name}</h3>
                  <p className="mig-cartrack-price">
                    <strong>{plan.monthly}</strong>
                    <span>/ month rental</span>
                  </p>
                  <p className="mig-cartrack-meta">{contractNote}</p>
                  <ul>
                    {plan.highlights.map((h) => (
                      <li key={h}>
                        <Check size={14} strokeWidth={3} aria-hidden />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              )
            })}
          </div>
          <p className="mig-fine mig-cartrack-body" style={{ textAlign: 'left', maxWidth: '48rem', marginTop: '1.25rem' }}>
            {pricingNote}
          </p>
          <div className="mig-form-actions" style={{ marginTop: '1.25rem' }}>
            <a
              className="mig-btn mig-cartrack-btn"
              href={landingUrl}
              target="_blank"
              rel="noreferrer"
            >
              Continue to Cartrack <ExternalLink size={16} />
            </a>
            <a className="mig-btn mig-btn-ghost" href={brochurePdf} download>
              Download brochure <Download size={16} />
            </a>
            <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}/car-insurance#tracking-device`}>
              Tracking &amp; car cover notes <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
