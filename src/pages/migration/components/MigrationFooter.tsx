import { Link } from 'react-router-dom'
import { ADD_ONS, COVERS, PET_COVER, SOCIAL, SUPPORT_EMAIL, WHATSAPP } from '../content/website'
import { Icon, Logo } from './site'

export function MigrationFooter() {
  return (
    <footer className="foot dark">
      <div className="wrap">
        <div>
          <Logo light lazy />
          <p className="tag">Insurance simple as A, B, Covered.</p>
          <div className="social">
            {SOCIAL.map((s) => (
              <a key={s.icon} href={s.href} aria-label={s.label}>
                <Icon name={s.icon} />
              </a>
            ))}
          </div>
        </div>
        <div>
          <h2>Compare cover</h2>
          <ul>
            {[...COVERS, PET_COVER, ...ADD_ONS].map((c) => (
              <li key={c.to}>
                <Link to={c.to}>{c.full}</Link>
              </li>
            ))}
            <li>
              <Link to="/other">Other</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2>Contact us</h2>
          <ul>
            <li><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></li>
            <li><a href={WHATSAPP}>Chat on WhatsApp</a></li>
            <li><Link to="/contact-us">Send a message</Link></li>
          </ul>
        </div>
        <div className="legal">
          <span>© {new Date().getFullYear()} B Covered</span>
          <Link to="/pi">Personal Information</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
          <Link to="/sitemap">Sitemap</Link>
        </div>
      </div>
    </footer>
  )
}
