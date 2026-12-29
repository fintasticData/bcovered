import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Car, FileText, PawPrint, Phone, Route, Users } from 'lucide-react'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { useMe } from '@/api/hooks'
import { AgentPresence, AgentTeamView, useAiHelperActivity } from '@/ai-helpers'
import { loadMyDay } from '../services/myDay'
import { DEMO_VEHICLES } from '../demos/callMeBack/data'
import {
  quoteCountsByStatus,
  QUOTE_STATUS_LABEL,
  useDemoRecords,
  type DemoQuoteStatus,
} from '../services/demoRecordStore'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Hi'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function MyDayPage() {
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const { data: me } = useMe()
  const role = (me as { role?: string } | undefined)?.role ?? 'broker'
  const name =
    (me as { first_name?: string; name?: string } | undefined)?.first_name ||
    (me as { name?: string } | undefined)?.name?.split?.(' ')?.[0] ||
    'James'

  const demoRecords = useDemoRecords()
  const savedVehicles = demoRecords.filter((r) => r.kind === 'vehicle')
  const vehicleCount = DEMO_VEHICLES.length + savedVehicles.length
  const quoteCounts = quoteCountsByStatus(demoRecords)
  const q = useQuery({
    queryKey: ['migration-app', 'my-day', auth.userId, category, role],
    queryFn: () => loadMyDay({ category, role }),
    enabled: true,
    staleTime: 20_000,
  })
  const helpers = useAiHelperActivity({ helping: true })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <p className="mig-greeting" style={{ marginBottom: 0 }}>
          {greeting()}, {name}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {helpers.data ? <AgentPresence activities={helpers.data} /> : null}
          <span className="mig-demo-pill">DEMO</span>
        </div>
      </div>
      <p className="mig-muted">
        Switch roles above · ask Ava to add items in chat ·{' '}
        <Link to="/app/help" style={{ color: 'var(--brand-primary,#243665)', fontWeight: 600 }}>
          help guide
        </Link>
      </p>

      <div className="mig-quote-strip home" aria-label="DEMO quote counts by status">
        <span className="total">Quotes {quoteCounts.total}</span>
        {(Object.keys(QUOTE_STATUS_LABEL) as DemoQuoteStatus[]).map((k) =>
          quoteCounts[k] > 0 ? (
            <span key={k} className="pill">
              {QUOTE_STATUS_LABEL[k]} {quoteCounts[k]}
            </span>
          ) : null,
        )}
        {quoteCounts.total === 0 ? (
          <Link to="/app/demos/call-me-back" className="pill">
            Start a quote
          </Link>
        ) : (
          <Link to="/app/process-board" className="pill">
            Process board
          </Link>
        )}
      </div>

      <div className="mig-quick-grid">
        <Link to="/app/demos/my-vehicles" className="mig-quick">
          <span className="ico-wrap">
            <Car className="h-4 w-4" />
          </span>
          My Vehicles ({vehicleCount})
        </Link>
        <Link to="/pets/my" className="mig-quick">
          <span className="ico-wrap">
            <PawPrint className="h-4 w-4" />
          </span>
          My Pets
        </Link>
        <Link to="/app/concierge?tab=policies" className="mig-quick">
          <span className="ico-wrap">
            <FileText className="h-4 w-4" />
          </span>
          My Cover
        </Link>
        <Link to="/app/process-board" className="mig-quick">
          <span className="ico-wrap">
            <Route className="h-4 w-4" />
          </span>
          Process ({demoRecords.length})
        </Link>
        <Link to="/app/ai-helpers" className="mig-quick">
          <span className="ico-wrap">
            <Users className="h-4 w-4" />
          </span>
          AI Helpers
        </Link>
      </div>

      {helpers.data ? (
        <div style={{ margin: '14px 0' }}>
          <AgentTeamView
            activities={helpers.data}
            title="Your AI helpers"
            subtitle="Tap for info · double-tap to open · Hide tuck them into a dock."
            collapsible
            defaultOpen
          />
        </div>
      ) : null}

      <Link
        to="/app/demos/call-me-back"
        className="mig-btn block"
        style={{
          textDecoration: 'none',
          marginBottom: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          background: '#fff',
          border: '2px solid var(--brand-accent,#8bd8bd)',
          color: 'var(--brand-primary,#243665)',
        }}
      >
        <Phone className="h-4 w-4" />
        Call me back — get a quote from an insurer
      </Link>

      <p className="mig-section-label">Other options</p>
      <div className="mig-card" style={{ padding: 0, overflow: 'hidden', marginBottom: 14 }}>
        {[
          { to: '/app/ava', label: 'Chat with Ava' },
          { to: '/app/ai-helpers', label: 'Meet your AI team' },
          { to: '/app/process-board', label: 'Client process at a glance' },
          { to: '/app/demos', label: 'All demo processes' },
          { to: '/app/collections', label: 'Collections & bulk jobs' },
          { to: '/app/concierge?tab=for-you', label: 'Compare / optimise cover' },
        ].map((row) => (
          <Link
            key={row.to}
            to={row.to}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '0.9rem 1rem',
              borderBottom: '1px solid var(--surface-border,#e2e5e9)',
              textDecoration: 'none',
              color: 'var(--brand-primary,#243665)',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            {row.label}
            <span className="mig-muted">›</span>
          </Link>
        ))}
      </div>

      <Link to="/app/ava" className="mig-ask-ava">
        <strong>Ask Ava</strong>
        <span>Add a vehicle in chat, edit with a thin form, or build lead collections — DEMO saves only.</span>
      </Link>

      <p className="mig-section-label">Needs attention</p>
      <div className="mig-kpi-grid">
        {(q.data?.tiles ?? []).slice(0, 4).map((tile) => (
          <Link key={tile.key} to={tile.to} className="mig-kpi">
            <div className="value">{tile.value}</div>
            <div className="label">{tile.label}</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
