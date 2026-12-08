import { X } from 'lucide-react'
import type { McpRunRecord } from '../types'
import { POLO_RENEWAL } from '../fixtures/poloRenewal'

function statusLabel(r: McpRunRecord): { text: string; className: string } {
  if (r.status === 'completed' && /quote|send|offer|alternatives/i.test(r.operation)) {
    return { text: r.operation.includes('send') || r.operation.includes('quote') ? 'Simulated' : 'Done', className: 'bg-orange-100 text-orange-900' }
  }
  if (r.status === 'completed') return { text: 'Done', className: 'bg-emerald-100 text-emerald-900' }
  if (r.status === 'failed') return { text: 'Failed', className: 'bg-rose-100 text-rose-900' }
  if (r.status === 'running' || r.status === 'waiting') return { text: 'Pending', className: 'bg-amber-100 text-amber-900' }
  return { text: r.status, className: 'bg-navy-100 text-navy-700' }
}

function opLabel(operation: string): string {
  const map: Record<string, string> = {
    'ava.renewals.compare_motor': 'Renewal retrieved',
    'ava.tasks.request_broker_option': 'Broker task created',
    'ava.quotes.alternatives_for_renewal': 'Quote comparison',
    'ava.offers.prepare': 'Broker approval',
    'ava.offers.send_for_decision': 'Offer sent',
    'ava.renewals.needs_call': 'Needs-call list',
    'ava.workspace.open_view': 'Open view',
    'ava.workspace.build_view': 'Build view',
    'ava.leads.followup_list': 'Lead follow-ups',
  }
  return map[operation] ?? operation.replace(/^ava\./, '')
}

export function ActivityDrawer({
  open,
  onClose,
  runs,
  caseKey = POLO_RENEWAL.caseKey,
}: {
  open: boolean
  onClose: () => void
  runs: McpRunRecord[]
  caseKey?: string
}) {
  if (!open) return null
  return (
    <>
      <button type="button" className="fixed inset-0 z-40 bg-navy-950/30 sm:hidden" aria-label="Close activity" onClick={onClose} />
      <aside
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[70vh] flex-col rounded-t-2xl border border-navy-100 bg-white shadow-xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[22rem] sm:rounded-none sm:border-l"
        aria-label="MCP activity"
      >
        <header className="flex items-center justify-between border-b border-navy-100 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-navy-900">MCP activity</h2>
            <p className="text-[11px] text-navy-500">
              Run {caseKey} · Demo
            </p>
          </div>
          <button type="button" className="rounded p-1 hover:bg-navy-50" aria-label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </header>
        <ul className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
          {runs.length === 0 && <li className="text-sm text-navy-500">No activity for this case yet.</li>}
          {runs.map((r) => {
            const st = statusLabel(r)
            const time = new Date(r.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            return (
              <li key={r.id} className="rounded-lg border border-navy-100 px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-navy-900">
                      <span className="text-navy-500">{time}</span> {opLabel(r.operation)}
                    </p>
                    <p className="text-[11px] text-navy-500">{r.actor}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${st.className}`}>{st.text}</span>
                </div>
              </li>
            )
          })}
        </ul>
      </aside>
    </>
  )
}
