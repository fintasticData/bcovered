import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Car, FileText, HelpCircle, Phone, Route } from 'lucide-react'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { useMe } from '@/api/hooks'
import { loadMyDay } from '../services/myDay'
import { DEMO_VEHICLES } from '../demos/callMeBack/data'
import { useDemoRecords } from '../services/demoRecordStore'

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
  const q = useQuery({
    queryKey: ['migration-app', 'my-day', auth.userId, category, role],
    queryFn: () => loadMyDay({ category, role }),
    enabled: true,
    staleTime: 20_000,
  })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <p className="mig-greeting" style={{ marginBottom: 0 }}>
          {greeting()}, {name}
        </p>
        <span className="mig-demo-pill">DEMO</span>
      </div>
      <p className="mig-muted">
        Switch roles above · records save as DEMO ·{' '}
        <Link to="/migration/app/help" style={{ color: 'var(--brand-primary,#243665)', fontWeight: 600 }}>
          help guide
        </Link>
      </p>

      <div className="mig-quick-grid">
        <Link to="/migration/app/demos/my-vehicles" className="mig-quick">
          <span className="ico-wrap">
            <Car className="h-4 w-4" />
          </span>
          My Vehicles ({DEMO_VEHICLES.length})
        </Link>
        <Link to="/migration/app/concierge?tab=policies" className="mig-quick">
          <span className="ico-wrap">
            <FileText className="h-4 w-4" />
          </span>
          My Cover
        </Link>
        <Link to="/migration/app/process-board" className="mig-quick">
          <span className="ico-wrap">
            <Route className="h-4 w-4" />
          </span>
          Process ({demoRecords.length})
        </Link>
        <Link to="/migration/app/help" className="mig-quick">
          <span className="ico-wrap">
            <HelpCircle className="h-4 w-4" />
          </span>
          Help guide
        </Link>
      </div>

      <Link
        to="/migration/app/demos/call-me-back"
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
          { to: '/migration/app/ava', label: 'Chat with Ava' },
          { to: '/migration/app/process-board', label: 'Client process at a glance' },
          { to: '/migration/app/demos', label: 'All demo processes' },
          { to: '/migration/app/collections', label: 'Collections & bulk jobs' },
          { to: '/migration/app/concierge?tab=for-you', label: 'Compare / optimise cover' },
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

      <Link to="/migration/app/ava" className="mig-ask-ava">
        <strong>Ask Ava</strong>
        <span>Build collections or run bulk processes — structured results, not chat-only lists.</span>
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
