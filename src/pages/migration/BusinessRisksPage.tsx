import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PageHero } from './components/PageHero'
import { resumeHref } from './business/resumeHandoff'
import { MIGRATION_BASE } from './content/site'

const FAMILIES = [
  {
    title: 'Buildings, contents, stock and fire',
    body: 'One site at a time — construction, occupancy, security, replacement and peak stock by location.',
    action: 'Capture premises schedule → broker refer',
  },
  {
    title: 'Goods in transit',
    body: 'Goods, own or hired carriage, routes, overnight storage and maximum value per load.',
    action: 'Link declaration to fleet and depots',
  },
  {
    title: 'Business interruption',
    body: 'Gross profit or revenue basis, indemnity period, premises and dependencies.',
    action: 'Financial declaration → broker review',
  },
  {
    title: 'Liability',
    body: 'Public and products liability, activities, turnover, territories and prior incidents.',
    action: 'Activity questionnaire → broker refer',
  },
  {
    title: 'Crime, money, fidelity and glass',
    body: 'Cash limits, custody, employee exposure, or glazing by premises.',
    action: 'Section declaration + evidence request',
  },
  {
    title: 'Specialist extensions',
    body: 'PI, cyber, contractors, deterioration of stock and industry needs.',
    action: 'Qualified broker with supporting documents',
  },
]

export default function MigrationBusinessRisksPage() {
  return (
    <>
      <PageHero
        title="Other business risks"
        crumbs={[
          { label: 'Business insurance', to: `${MIGRATION_BASE}/business` },
          { label: 'Other risks' },
        ]}
      />
      <section className="mig-section">
        <div className="mig-wrap">
          <p className="mig-lead" style={{ textAlign: 'left', margin: '0 0 1.5rem', maxWidth: 720 }}>
            Capture-and-refer paths with product-specific inputs. Automated rating is enabled only against a verified
            commercial provider contract. Data mode: <strong>sample</strong>.
          </p>
          <div className="mig-biz-risk-grid">
            {FAMILIES.map((f) => (
              <article key={f.title} className="mig-biz-risk-card">
                <h3>{f.title}</h3>
                <p>{f.body}</p>
                <span className="mig-fine">{f.action}</span>
              </article>
            ))}
          </div>
          <div className="mig-form-actions" style={{ marginTop: '1.75rem' }}>
            <Link className="mig-btn mig-btn-navy" to={resumeHref('fleet_open')}>
              Back to fleet register <ArrowRight size={16} />
            </Link>
            <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}/contact-us`}>
              Concierge / Call Back <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
