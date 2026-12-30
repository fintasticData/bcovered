import { Link } from 'react-router-dom'
import { Check, Download, ExternalLink } from 'lucide-react'
import { Hero, Icon } from './components/site'
import { migAssets } from './content/assets'
import { cartrack } from './content/site'

const packageImages = {
  tag: migAssets.cartrack.tag,
  quickSilver: migAssets.cartrack.quickSilver,
  roadVision: migAssets.cartrack.roadVision,
  dualVision: migAssets.cartrack.dualVision,
} as const

export default function MigrationCartrackPage() {
  const { hero, trust, packages, contractNote, pricingNote, landingUrl, brochurePdf } = cartrack

  return (
    <div className="trackers">
      <Hero
        title="Trackers"
        lead={hero.lead}
        pic={{ src: migAssets.cartrack.lifestyle, alt: '' }}
        action={
          <a className="bc-btn go" href="#packages">
            Explore our packages <Icon name="arrow" />
          </a>
        }
      />

      <section className="band tight">
        <div className="wrap">
          <img className="track-logo" src={migAssets.cartrack.logoHoriz} alt="Cartrack" width={220} height={80} />
          <h2>{hero.title}</h2>
          <p className="lead track-lead">{trust.body}</p>
          <div className="track-acts">
            <a className="bc-btn go" href={landingUrl} target="_blank" rel="noreferrer">
              Continue to Cartrack <ExternalLink size={16} aria-hidden />
            </a>
            <a className="bc-btn line" href={brochurePdf} download>
              Download brochure <Download size={16} aria-hidden />
            </a>
          </div>
        </div>
      </section>

      <section className="band mist">
        <div className="wrap">
          <h2>Trusted recovery support</h2>
          <div className="track-stats">
            <div>
              <strong>{trust.recoveries}</strong>
              <span>{trust.recoveriesLabel}</span>
            </div>
            <div>
              <strong>{trust.subscribers}</strong>
              <span>{trust.subscribersLabel}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="band" id="packages">
        <div className="wrap">
          <h2>Choose a Cartrack package</h2>
          <p className="lead">Monthly rental Incl. VAT. Cartrack is the sole tracking partner featured on this page.</p>
          <p className="track-note">{contractNote}</p>
          <div className="track-plans">
            {packages.map((plan) => {
              const imageSrc = plan.imageKey ? packageImages[plan.imageKey] : null
              return (
                <article key={plan.id} className="track-plan">
                  {imageSrc ? <img src={imageSrc} alt="" /> : <div className="empty">{plan.name}</div>}
                  <div>
                    <h3>{plan.name}</h3>
                    <p className="price">
                      {plan.monthly}
                      <span>/ month rental</span>
                    </p>
                    <ul>
                      {plan.highlights.map((h) => (
                        <li key={h}>
                          <Check size={14} strokeWidth={3} aria-hidden />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              )
            })}
          </div>
          <p className="track-note">{pricingNote}</p>
          <div className="track-acts">
            <a className="bc-btn go" href={landingUrl} target="_blank" rel="noreferrer">
              Continue to Cartrack <ExternalLink size={16} aria-hidden />
            </a>
            <a className="bc-btn line" href={brochurePdf} download>
              Download brochure <Download size={16} aria-hidden />
            </a>
            <Link className="bc-btn line" to="/car-insurance#tracking-device">
              Tracking &amp; car cover notes <Icon name="arrow" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
