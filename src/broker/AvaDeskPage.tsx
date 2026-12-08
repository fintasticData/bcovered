/**
 * Broker-shell entry for the shared Ava desktop work surface.
 * Left rail stays Menu | Filters | Ava; this page hosts the same desk as /migration/ava.
 */
import { Link } from 'react-router-dom'
import AvaWorkspacePage from '@/pages/migration/ava/AvaWorkspacePage'
import '@/pages/migration/ava/ava.css'

export default function AvaDeskPage() {
  return (
    <div className="min-h-0 flex-1 overflow-auto p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Broker desk · Ava work surface</p>
          <p className="text-sm text-navy-600">
            Same tab/split desk as Migration Ava. Chat continues in the left Ava panel or open the full Ava area.
          </p>
        </div>
        <Link to="/migration/ava" className="text-xs font-semibold text-brand-700 underline">
          Open full Ava area
        </Link>
      </div>
      <AvaWorkspacePage />
    </div>
  )
}
