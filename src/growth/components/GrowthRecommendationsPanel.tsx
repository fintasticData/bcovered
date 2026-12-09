type Rec = Record<string, unknown>

type Props = {
  recommendations: Rec[]
  busy?: boolean
  onStatus: (id: string, status: string) => void
}

/** Approval-gated Growth recommendations — never auto-publish. */
export function GrowthRecommendationsPanel({ recommendations, busy, onStatus }: Props) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">Intelligent recommendations</h2>
        <p className="text-sm text-navy-600">
          Ava proposes content and campaigns. Approve before publish; paid campaigns never launch without Level-4 approval.
        </p>
      </div>
      <ul className="space-y-3">
        {recommendations.map((r) => {
          const id = String(r.id)
          const status = String(r.status)
          return (
            <li key={id} className="rounded-xl border border-navy-100 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    {String(r.rec_type).replace(/_/g, ' ')} · {status}
                  </p>
                  <h3 className="mt-1 font-semibold text-navy-900">{String(r.title)}</h3>
                  <p className="mt-1 text-sm text-navy-700">{String(r.summary)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {status === 'proposed' ? (
                    <>
                      <button
                        type="button"
                        className="btn-brand text-xs"
                        disabled={busy}
                        onClick={() => onStatus(id, 'approved')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn-dark text-xs"
                        disabled={busy}
                        onClick={() => onStatus(id, 'rejected')}
                      >
                        Reject
                      </button>
                    </>
                  ) : null}
                  {status === 'approved' ? (
                    <button
                      type="button"
                      className="btn-brand text-xs"
                      disabled={busy || String(r.rec_type) === 'campaign'}
                      title={
                        String(r.rec_type) === 'campaign'
                          ? 'Campaign launch requires separate Ads approval workflow'
                          : undefined
                      }
                      onClick={() => onStatus(id, 'published')}
                    >
                      {String(r.rec_type) === 'campaign' ? 'Campaign held' : 'Publish content'}
                    </button>
                  ) : null}
                </div>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-lg bg-navy-50 p-2 text-[11px] text-navy-700">
                {JSON.stringify(r.proposed_content ?? {}, null, 2)}
              </pre>
            </li>
          )
        })}
        {!recommendations.length ? (
          <li className="rounded-xl border border-dashed border-navy-200 p-6 text-center text-sm text-navy-500">
            No recommendations yet.
          </li>
        ) : null}
      </ul>
    </section>
  )
}
