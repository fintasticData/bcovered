import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PageHero } from './components/PageHero'
import { migAssets } from './content/assets'
import { about, MIGRATION_BASE, partners } from './content/site'

export default function MigrationAboutPage() {
  return (
    <>
      <PageHero title="About Us" crumbs={[{ label: 'About Us' }]} />
      <section className="mig-section">
        <div className="mig-wrap mig-split">
          <div className="mig-panel mig-panel-media">
            <img src={migAssets.aboutFeature} alt="" />
          </div>
          <div>
            <span className="mig-eyebrow">About Us</span>
            <h2 className="mig-title">{about.pageTitle}</h2>
            <p className="mig-lead" style={{ margin: 0, textAlign: 'left', maxWidth: 'none' }}>
              {about.pageBody}
            </p>
          </div>
        </div>
      </section>
      <section className="mig-section mig-section-mist">
        <div className="mig-wrap mig-center">
          <span className="mig-eyebrow">Our trusted partners</span>
          <h2 className="mig-title" style={{ marginBottom: '1.25rem' }}>
            Insurance panel and Trackers partner
          </h2>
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
          <p className="mig-fine" style={{ marginTop: '1rem' }}>
            Insurance partners hold valid FSP licences. Cartrack appears here as our tracking partner.
          </p>
        </div>
      </section>
      <section className="mig-section">
        <div className="mig-wrap mig-center">
          <h2 className="mig-title">{about.trustTitle}</h2>
          <p className="mig-lead">{about.trustBody}</p>
          <div style={{ marginTop: '1.5rem' }}>
            <Link className="mig-btn mig-btn-mint" to={`${MIGRATION_BASE}/car-insurance#quote`}>
              Compare quotes in under 3 minutes <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
