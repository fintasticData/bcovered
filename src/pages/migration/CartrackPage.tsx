import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Camera,
  Check,
  Download,
  MapPin,
  Phone,
  Radio,
  Shield,
} from 'lucide-react'
import { PageHero } from './components/PageHero'
import { cartrack, MIGRATION_BASE } from './content/site'

export default function MigrationCartrackPage() {
  const { partner, hero, trust, appAccess, capabilities, dashcamPlans, trackingPlans, valueAdds, pricingNote } =
    cartrack

  return (
    <>
      <PageHero title="Cartrack" crumbs={[{ label: 'Cartrack' }]} />

      <section className="mig-section">
        <div className="mig-wrap mig-split">
          <div>
            <span className="mig-eyebrow">{hero.eyebrow}</span>
            <h2 className="mig-title" style={{ marginTop: '0.85rem' }}>
              {hero.title}
            </h2>
            <p className="mig-lead" style={{ margin: '0 0 1.25rem', textAlign: 'left', maxWidth: 'none' }}>
              {hero.lead}
            </p>
            <div className="mig-form-actions">
              <a className="mig-btn mig-btn-navy" href="#packages">
                View packages <ArrowRight size={16} />
              </a>
              <a className="mig-btn mig-btn-ghost" href={cartrack.brochurePdf} download>
                Download brochure <Download size={16} />
              </a>
            </div>
          </div>
          <div className="mig-quote-box mig-cartrack-contact">
            <h3>Cartrack South Africa</h3>
            <p>
              <Phone size={16} aria-hidden />
              <a href={partner.phoneHref}>{partner.phone}</a>
            </p>
            <p>
              <MapPin size={16} aria-hidden />
              <span>{partner.address}</span>
            </p>
            <a className="mig-btn mig-btn-mint" href={partner.website} target="_blank" rel="noreferrer">
              Visit cartrack.co.za <ArrowRight size={16} />
            </a>
            <p className="mig-fine" style={{ textAlign: 'left', maxWidth: 'none', marginTop: '1rem', marginBottom: 0 }}>
              BCovered helps you compare car cover. Tracking and dashcam products are supplied by Cartrack under their
              own terms.
            </p>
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
          <p className="mig-lead" style={{ margin: '1.25rem 0 0', textAlign: 'left', maxWidth: '42rem' }}>
            {trust.body}
          </p>
        </div>
      </section>

      <section className="mig-section">
        <div className="mig-wrap">
          <span className="mig-eyebrow">Cartrack App</span>
          <h2 className="mig-title">Our app gives you access to</h2>
          <div className="mig-cartrack-feature-grid">
            {appAccess.map((item) => (
              <article key={item.title} className="mig-cartrack-feature">
                <span className="mig-check" aria-hidden>
                  <Check size={16} strokeWidth={3} />
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap">
          <span className="mig-eyebrow">Protection stack</span>
          <h2 className="mig-title">Tracking, recovery and Vision dashcams</h2>
          <div className="mig-benefit-grid" style={{ marginTop: '1.5rem' }}>
            {capabilities.map((item) => (
              <div key={item.title} className="mig-cartrack-capability">
                <span className="mig-cover-icon mig-cartrack-capability-icon" aria-hidden>
                  {item.title.includes('Dashcam') || item.title.includes('Vision') ? (
                    <Camera size={22} strokeWidth={1.75} />
                  ) : item.title.includes('TAG') ? (
                    <Radio size={22} strokeWidth={1.75} />
                  ) : (
                    <Shield size={22} strokeWidth={1.75} />
                  )}
                </span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section" id="packages">
        <div className="mig-wrap">
          <span className="mig-eyebrow">Vision dashcams</span>
          <h2 className="mig-title">Dashcam packages</h2>
          <p className="mig-lead" style={{ marginBottom: '1.25rem', textAlign: 'left' }}>
            Monthly service and rental (minimum 36 months). Cash hardware options are shown where available.
          </p>
          <div className="mig-cartrack-plan-grid">
            {dashcamPlans.map((plan) => (
              <article key={plan.name} className="mig-cartrack-plan">
                <h3>{plan.name}</h3>
                <p className="mig-cartrack-price">
                  <strong>{plan.monthly}</strong>
                  <span>/ month</span>
                </p>
                <p className="mig-cartrack-meta">Data: {plan.data}</p>
                {'cash' in plan && plan.cash ? (
                  <p className="mig-cartrack-meta">
                    Cash: {plan.cash.upfront} upfront · {plan.cash.monthly}/mo service
                  </p>
                ) : null}
                <ul>
                  {plan.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap">
          <span className="mig-eyebrow">Tracking</span>
          <h2 className="mig-title">Cartrack tracking packages</h2>
          <p className="mig-lead" style={{ marginBottom: '1.25rem', textAlign: 'left' }}>
            Recovery-linked tracking with live GPS, telematics and optional TAG or panic button.
          </p>
          <div className="mig-cartrack-plan-grid">
            {trackingPlans.map((plan) => (
              <article key={plan.name} className="mig-cartrack-plan">
                <h3>{plan.name}</h3>
                <p className="mig-cartrack-price">
                  <strong>{plan.monthly}</strong>
                  <span>/ month rental</span>
                </p>
                {'cash' in plan && plan.cash ? (
                  <p className="mig-cartrack-meta">
                    Cash: {plan.cash.hardware} hardware · {plan.cash.monthly}/mo service
                  </p>
                ) : (
                  <p className="mig-cartrack-meta">Cash option not listed on brochure for this pack</p>
                )}
                <ul>
                  {plan.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section">
        <div className="mig-wrap mig-split">
          <div>
            <span className="mig-eyebrow">Value-add services</span>
            <h2 className="mig-title">Optional extras</h2>
            <p className="mig-lead" style={{ margin: '0 0 1rem', textAlign: 'left', maxWidth: 'none' }}>
              All value-add prices include VAT.
            </p>
            <div className="mig-cartrack-value-grid">
              <div>
                <h3>With dashcam plans</h3>
                <ul>
                  {valueAdds.dashcam.map((item) => (
                    <li key={item.name}>
                      <span>{item.name}</span>
                      <strong>{item.price}</strong>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>With tracking plans</h3>
                <ul>
                  {valueAdds.tracking.map((item) => (
                    <li key={item.name}>
                      <span>{item.name}</span>
                      <strong>{item.price}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mig-fine" style={{ textAlign: 'left', maxWidth: 'none', marginTop: '1.25rem' }}>
              {pricingNote}
            </p>
          </div>
          <div className="mig-quote-box">
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--mig-navy)', fontSize: '1.15rem' }}>
              Pair tracking with car cover
            </h3>
            <p style={{ margin: '0 0 1.25rem', color: 'var(--mig-muted)', lineHeight: 1.55 }}>
              Many motor policies need a working recovery tracker. Compare car insurance on BCovered, then talk to
              Cartrack about the device that fits your schedule.
            </p>
            <div className="mig-form-actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <Link className="mig-btn mig-btn-mint" to={`${MIGRATION_BASE}/car-insurance#quote`}>
                Compare car insurance <ArrowRight size={16} />
              </Link>
              <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}/car-insurance#tracking-device`}>
                Tracking &amp; cover notes <ArrowRight size={16} />
              </Link>
              <a className="mig-btn mig-btn-navy" href={cartrack.brochurePdf} download>
                Download brochure PDF <Download size={16} />
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
