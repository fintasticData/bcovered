import { Link } from 'react-router-dom'
import { ArrowRight, Building2, FileSpreadsheet, MessageSquare, Plus, Truck } from 'lucide-react'
import { PageHero } from './components/PageHero'
import { resumeHref } from './business/resumeHandoff'
import { businessInsurance, MIGRATION_BASE } from './content/site'

export default function MigrationBusinessPage() {
  const fleetUpload = resumeHref('fleet_upload')
  const fleetAdd = resumeHref('fleet_add_vehicle')
  const fleetAva = resumeHref('fleet_ask_ava')
  const otherRisks = resumeHref('business_other_risks')
  const fleetOpen = resumeHref('fleet_open')

  return (
    <>
      <PageHero
        title="Business insurance"
        crumbs={[{ label: 'Business insurance' }]}
      />

      <section className="mig-section">
        <div className="mig-wrap">
          <span className="mig-eyebrow">{businessInsurance.eyebrow}</span>
          <h2 className="mig-title" style={{ textAlign: 'left', maxWidth: 720 }}>
            {businessInsurance.title}
          </h2>
          <p className="mig-lead" style={{ textAlign: 'left', margin: '0.75rem 0 0', maxWidth: 720 }}>
            {businessInsurance.lead}
          </p>
          <p className="mig-fine" style={{ textAlign: 'left', marginTop: '0.75rem' }}>
            Anonymous visitors can explore routes. Sign-in and company authority are required before a real schedule is
            accepted. Data mode on this path: <strong>sample</strong> until live providers are entitled.
          </p>
        </div>
      </section>

      <section className="mig-section mig-section-mist" id="fleet">
        <div className="mig-wrap">
          <div className="mig-biz-priority">
            <span className="mig-eyebrow">First on Business</span>
            <h2 className="mig-title" style={{ textAlign: 'left' }}>
              <Truck size={28} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              {businessInsurance.fleetTitle}
            </h2>
            <p className="mig-lead" style={{ textAlign: 'left', margin: '0.5rem 0 1.25rem', maxWidth: 640 }}>
              {businessInsurance.fleetLead}
            </p>
            <div className="mig-biz-cta-grid">
              <Link className="mig-biz-cta" to={fleetUpload}>
                <FileSpreadsheet size={22} />
                <span>
                  <strong>Upload a fleet list</strong>
                  <em>CSV or XLSX — map without renaming columns</em>
                </span>
                <ArrowRight size={18} />
              </Link>
              <Link className="mig-biz-cta" to={fleetAdd}>
                <Plus size={22} />
                <span>
                  <strong>Add a vehicle</strong>
                  <em>Manual entry into the company register</em>
                </span>
                <ArrowRight size={18} />
              </Link>
              <Link className="mig-biz-cta" to={fleetAva}>
                <MessageSquare size={22} />
                <span>
                  <strong>Ask Ava</strong>
                  <em>“Which vans still need Cartrack evidence?”</em>
                </span>
                <ArrowRight size={18} />
              </Link>
              <Link className="mig-biz-cta mig-biz-cta-primary" to={fleetOpen}>
                <Truck size={22} />
                <span>
                  <strong>Open fleet register</strong>
                  <em>Scoped workspace · sample demo company</em>
                </span>
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mig-section" id="other-risks">
        <div className="mig-wrap mig-split">
          <div>
            <span className="mig-eyebrow">Beside fleet</span>
            <h2 className="mig-title" style={{ textAlign: 'left' }}>
              <Building2 size={26} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              {businessInsurance.otherRisksTitle}
            </h2>
            <p className="mig-lead" style={{ textAlign: 'left', margin: '0.5rem 0 1rem', maxWidth: 'none' }}>
              {businessInsurance.otherRisksLead}
            </p>
            <Link className="mig-btn mig-btn-navy" to={otherRisks}>
              Start other business risks <ArrowRight size={16} />
            </Link>
          </div>
          <div className="mig-quote-box">
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--mig-navy)', fontSize: '1.1rem' }}>
              Personal vs business
            </h3>
            <p style={{ margin: 0, color: 'var(--mig-muted)', lineHeight: 1.55 }}>
              Personal cover stays on car, home and building journeys. A person can represent several businesses; each
              legal entity keeps its own register, documents and Ava session scope.
            </p>
            <div className="mig-form-actions" style={{ marginTop: '1.15rem' }}>
              <Link className="mig-btn mig-btn-ghost" to={`${MIGRATION_BASE}#cover`}>
                Personal insurance <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
