import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, HelpCircle } from 'lucide-react'
import { useSiteAccess } from '@/lib/access'
import { avaPath, MCP_PATH, SITE_HOME } from '@/lib/routes'

const STEPS = [
  {
    title: 'Pick a role',
    body: 'Use Try as on Home: Customer, Broker, Concierge, or Manager. Everything stays in this demo app.',
  },
  {
    title: 'Add or edit in Ava chat',
    body: 'Say “add a new vehicle, Mercedes Benz C180”. Ava opens a thin in-chat form — tweak fields and Save DEMO. Same pattern as Amazenga/Surface item cards.',
  },
  {
    title: 'See quote counts by status',
    body: 'Home and Ava show Quotes · Requested / Saved / … Ask “quote counts” anytime.',
  },
  {
    title: 'Start a process',
    body: 'Call me back packs your vehicles and asks one or more insurers to phone you. Jobs and saved packs appear under Process board.',
  },
  {
    title: 'Watch the journey',
    body: 'Process board shows circular Trix-style stops — where each client request sits at a glance.',
  },
  {
    title: 'Live comes later',
    body: 'No silent flip to production. MCP tools stay demo-only until an Edge job is observed and entitled.',
  },
]

export default function HelpGuidePage() {
  const access = useSiteAccess()
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <HelpCircle className="h-5 w-5" style={{ color: 'var(--brand-primary,#243665)' }} />
        <h2 className="mig-heading" style={{ fontSize: '1.45rem', margin: 0 }}>
          How this demo works
        </h2>
      </div>
      <p className="mig-muted" style={{ marginBottom: 16 }}>
        Guided Universal Ops shell — practice roles, save real-looking DEMO records, and review process without touching live clients.
      </p>

      <ol className="mig-help-steps">
        {STEPS.map((s, i) => (
          <li key={s.title} className="mig-help-step">
            <span className="num">{i + 1}</span>
            <div>
              <strong>{s.title}</strong>
              <p className="mig-muted" style={{ margin: '4px 0 0' }}>
                {s.body}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <p className="mig-section-label">Quick links</p>
      <div className="mig-quick-grid">
        <Link to="/app/demos/call-me-back" className="mig-quick">
          <span className="ico-wrap">
            <Circle className="h-4 w-4" />
          </span>
          Call me back
        </Link>
        <Link to="/app/process-board" className="mig-quick">
          <span className="ico-wrap">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          Process board
        </Link>
        <Link to="/app/demos" className="mig-quick">
          Demo hub
        </Link>
        <Link to={avaPath('desk')} className="mig-quick">
          Ava Work
        </Link>
        <Link to={SITE_HOME} className="mig-quick">
          BCovered site
        </Link>
        {access.can('mcp') && (
          <Link to={MCP_PATH} className="mig-quick">
            MCP console
          </Link>
        )}
      </div>

      <div className="mig-card" style={{ marginTop: 14 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--brand-primary,#243665)' }}>
          DEMO · sample only
        </p>
        <p className="mig-muted" style={{ margin: '6px 0 0' }}>
          Records stay in browser local storage tagged <code>data_category: sample</code>. Promote to live only via a
          registered Edge MCP job — never a silent fallback.
        </p>
      </div>
    </div>
  )
}
