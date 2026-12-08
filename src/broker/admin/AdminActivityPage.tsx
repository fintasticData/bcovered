import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/broker/PageHeader'
import { Page } from '@/broker/shared/ui'
import { useAdminActivity } from './adminApi'
import { useAdminScope } from './useAdminScope'
import { AdminGate } from './AdminGate'

export default function AdminActivityPage() {
  const { scopeRoot, canAccess, isPlatform, isLoading } = useAdminScope()
  const [params] = useSearchParams()
  const workFilter = params.get('work')
  const activity = useAdminActivity(canAccess && scopeRoot !== 'none', scopeRoot, workFilter)

  if (isLoading || activity.isLoading) {
    return (
      <Page>
        <PageHeader title="Activity" description="Loading…" line={null} />
      </Page>
    )
  }
  if (!canAccess) {
    return (
      <Page>
        <AdminGate />
      </Page>
    )
  }

  const rows = activity.data?.events ?? []

  return (
    <Page>
      <PageHeader
        title="Activity"
        line={null}
        description={
          <>
            Who did what, to which record, in which scope and when.{' '}
            <Link className="font-semibold text-brand-700 underline" to="/broker/admin">
              Workboard
            </Link>
            {' · '}
            <Link className="font-semibold text-brand-700 underline" to="/broker/admin/records">
              Records
            </Link>
            . Scope: <strong>{isPlatform ? 'Platform' : 'Benoni'}</strong>
            {' · '}
            data <strong>{activity.data?.source ?? 'demo'}</strong>
            {workFilter ? (
              <>
                {' '}
                · filtered to work{' '}
                <Link className="underline" to={`/broker/admin?focus=${encodeURIComponent(workFilter)}`}>
                  {workFilter}
                </Link>
              </>
            ) : null}
          </>
        }
      />

      <ol className="space-y-3">
        {rows.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-navy-800/15 bg-white px-4 py-8 text-center text-sm text-navy-600">
            No activity in this scope yet.
          </li>
        ) : (
          rows.map((e) => (
            <li key={e.id} className="rounded-2xl border border-navy-800/10 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-navy-900">
                  {e.action}
                  {e.sample ? (
                    <span className="ml-2 text-[10px] font-bold text-amber-800 uppercase">SAMPLE</span>
                  ) : null}
                </p>
                <time className="text-xs text-navy-500" dateTime={e.at}>
                  {new Date(e.at).toLocaleString()}
                </time>
              </div>
              <p className="mt-1 text-sm text-navy-700">
                {e.actor} · <span className="font-medium">{e.recordLabel}</span> · scope {e.scope}
              </p>
              {e.workId ? (
                <Link
                  className="mt-2 inline-block text-xs font-semibold text-brand-700 underline"
                  to={`/broker/admin?focus=${encodeURIComponent(e.workId)}`}
                >
                  Open work item
                </Link>
              ) : e.recordId ? (
                <Link
                  className="mt-2 inline-block text-xs font-semibold text-brand-700 underline"
                  to={`/broker/admin/records?q=${encodeURIComponent(e.recordId)}`}
                >
                  Open in Records
                </Link>
              ) : null}
            </li>
          ))
        )}
      </ol>
    </Page>
  )
}
