import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ClipboardList, FileText, Layers, Users } from 'lucide-react'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { useMe } from '@/api/hooks'
import { loadMyDay } from '../services/myDay'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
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
    'there'

  const q = useQuery({
    queryKey: ['migration-app', 'my-day', auth.userId, category, role],
    queryFn: () => loadMyDay({ category, role }),
    enabled: true,
    staleTime: 20_000,
  })

  const workTiles = (q.data?.tiles ?? []).filter((t) =>
    ['jobs', 'approvals', 'prospects', 'renewals'].includes(t.key),
  )
  const exceptionTiles = (q.data?.tiles ?? []).filter((t) => !workTiles.some((w) => w.key === t.key))

  return (
    <div>
      <p className="mig-greeting">
        {greeting()}, {name}
      </p>
      <p className="mig-muted">Your brokerage — manage by exception, act in collections.</p>

      <div className="mig-quick-grid">
        <Link to="/migration/app/collections" className="mig-quick">
          <span className="ico-wrap">
            <Layers className="h-4 w-4" />
          </span>
          Collections
        </Link>
        <Link to="/migration/app/concierge" className="mig-quick">
          <span className="ico-wrap">
            <Users className="h-4 w-4" />
          </span>
          Concierge
        </Link>
        <Link to="/migration/app/processes" className="mig-quick">
          <span className="ico-wrap">
            <ClipboardList className="h-4 w-4" />
          </span>
          Processes
        </Link>
        <Link to="/migration/app/items/policy/demo-policy-motor" className="mig-quick">
          <span className="ico-wrap">
            <FileText className="h-4 w-4" />
          </span>
          Policies
        </Link>
      </div>

      <Link to="/migration/app/ava" className="mig-ask-ava">
        <strong>Ask Ava</strong>
        <span>Get leads, build collections, run bulk processes — structured results, not chat-only lists.</span>
      </Link>

      <p className="mig-section-label">My work</p>
      <div className="mig-kpi-grid" style={{ marginBottom: 8 }}>
        {(workTiles.length ? workTiles : q.data?.tiles?.slice(0, 4) ?? []).map((tile) => (
          <Link key={tile.key} to={tile.to} className="mig-kpi">
            <div className="value">{tile.value}</div>
            <div className="label">{tile.label}</div>
          </Link>
        ))}
      </div>

      {q.isLoading ? <p className="mig-muted">Loading…</p> : null}

      <p className="mig-section-label">Needs attention</p>
      <div className="mig-kpi-grid">
        {(exceptionTiles.length ? exceptionTiles : q.data?.tiles?.slice(4) ?? []).map((tile) => (
          <Link key={tile.key} to={tile.to} className="mig-kpi">
            <div className="value">{tile.value}</div>
            <div className="label">{tile.label}</div>
          </Link>
        ))}
      </div>

      <div className="mig-card" style={{ marginTop: 16 }}>
        <h3 className="mig-heading" style={{ fontSize: '1.05rem' }}>
          Ava&apos;s observations
        </h3>
        <p className="mig-muted">Every observation opens an actionable collection.</p>
        <ul style={{ margin: '10px 0 0', paddingLeft: 18 }}>
          {(q.data?.observations ?? []).map((o) => (
            <li key={o.id} style={{ marginBottom: 10, fontSize: 13 }}>
              <Link to={o.to} style={{ fontWeight: 700, color: 'var(--brand-primary,#243665)' }}>
                {o.title}
              </Link>
              <div className="mig-muted">{o.evidence}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
