import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Plus, Search, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader, LoadingState, ErrorState } from '../PageHeader'
import { Page } from '../shared/ui'
import { useClaimsQueue } from '@/copilot/policyClaimsApi'
import { useSalesProfile } from '@/copilot/salesApi'
import { StatusBadge } from '@/components/StatusBadge'
import { RouteStartButtons } from '../routes/RouteActionsMenu'
import { ReportClaimSlideout } from '@/pages/my/ReportClaimSlideout'
import { ClaimsRussSlideout } from './ClaimsRussSlideout'
import { exportClaimsRegister } from '../documents/claimsExport'
import {
  usePublishWorkspaceSelection,
  useRegisterWorkspaceFilters,
  type WorkspaceFilterRegistration,
} from '@/broker/shell'

const BATCH_CAP = 12
const PAGE_SIZE = 25

const CLAIM_FILTERS: Array<{ id: string; label: string }> = [
  { id: '', label: 'All claims' },
  { id: 'new', label: 'New incidents' },
  { id: 'missing_evidence', label: 'Awaiting evidence' },
  { id: 'awaiting_insurer', label: 'Awaiting insurer' },
  { id: 'overdue', label: 'Overdue follow-ups' },
  { id: 'version_review', label: 'Schedule review' },
  { id: 'handler', label: 'By next action' },
]

export default function ClaimsQueuePage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const filter = params.get('filter') ?? ''
  const page = Math.max(1, Number(params.get('page') || '1') || 1)
  const profile = useSalesProfile()
  const organisationId = profile.data?.brokerage?.id ?? null
  const { data, isLoading, error, refetch } = useClaimsQueue({ query: q || null, filter: filter || null })
  const [selected, setSelected] = useState<string[]>([])
  const [slideoutOpen, setSlideoutOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)
  const [exportMsg, setExportMsg] = useState<string | null>(null)
  const reportPersonId = params.get('personId')
  const reportPolicyId = params.get('policyId')
  useEffect(() => {
    const flag = params.get('reportClaim')
    if (flag !== '1' && flag !== 'true') return
    setReportOpen(true)
    const next = new URLSearchParams(params)
    next.delete('reportClaim')
    setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once from URL
  }, [params.get('reportClaim')])

  const rows = data?.rows ?? []
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return rows.slice(start, start + PAGE_SIZE)
  }, [rows, safePage])
  const selectedRows = useMemo(() => rows.filter((r) => selected.includes(r.id)), [rows, selected])

  const setFilter = (nextFilter: string) => {
    const next = new URLSearchParams(params)
    if (nextFilter) next.set('filter', nextFilter)
    else next.delete('filter')
    next.delete('page')
    setParams(next)
  }

  const filterReg = useMemo((): WorkspaceFilterRegistration => {
    const chips = CLAIM_FILTERS.filter((f) => f.id !== '').map((f) => ({
      id: f.id,
      label: f.label,
      active: filter === f.id,
      onPunch: () => setFilter(filter === f.id ? '' : f.id),
    }))
    return {
      deskId: 'claims',
      title: 'Claims filters',
      subtitle: 'Punch a view — the claims grid on the right updates',
      activeCount: (filter ? 1 : 0) + (q.trim() ? 1 : 0),
      clearAll: () => {
        const next = new URLSearchParams(params)
        next.delete('filter')
        next.delete('q')
        next.delete('page')
        setParams(next)
      },
      chips,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFilter/params via closures
  }, [filter, q, params])

  useRegisterWorkspaceFilters(filterReg)

  const selectionPub = useMemo(
    () =>
      selected.length > 0
        ? {
            type: 'claims' as const,
            ids: selected,
            label: `${selected.length} selected claim${selected.length === 1 ? '' : 's'}`,
            workspacePath:
              filter === 'missing_evidence'
                ? `/broker/claims?filter=missing_evidence`
                : `/broker/claims${filter ? `?filter=${filter}` : ''}`,
          }
        : null,
    [selected, filter],
  )
  usePublishWorkspaceSelection(selectionPub)

  const setPage = (nextPage: number) => {
    const next = new URLSearchParams(params)
    if (nextPage <= 1) next.delete('page')
    else next.set('page', String(nextPage))
    setParams(next)
  }

  const toggle = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= BATCH_CAP) return prev
      return [...prev, id]
    })
  }

  const toggleAllVisible = () => {
    const ids = pageRows.slice(0, BATCH_CAP).map((r) => r.id)
    const allOn = ids.every((id) => selected.includes(id))
    setSelected(allOn ? prev => prev.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])].slice(0, BATCH_CAP))
  }

  return (
    <Page>
      <PageHeader
        title={
          filter === 'missing_evidence'
            ? 'Claims / Awaiting evidence'
            : filter
              ? `Claims / ${CLAIM_FILTERS.find((f) => f.id === filter)?.label ?? filter}`
              : 'Claims'
        }
        description="Brokerage-wide claims across clients you can access. Select cases, then open Ava in the left panel to ask what is missing — or use Russ for batch follow-ups."
        actions={
          <Button size="sm" variant="accent" type="button" onClick={() => setReportOpen(true)}>
            <Plus /> Report an incident
          </Button>
        }
      />

      <ReportClaimSlideout
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        mode="broker"
        target={
          reportPersonId
            ? { personId: reportPersonId, policyId: reportPolicyId }
            : null
        }
        onDone={(res) => {
          void refetch()
          if (res.claim_id) {
            window.location.assign(`/broker/claims/${res.claim_id}?view=fintastic`)
          }
        }}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
          <input
            className="w-full rounded-lg border border-navy-800/15 bg-white py-2 pr-3 pl-8 text-sm"
            placeholder="Search client or claim reference…"
            value={q}
            onChange={(e) => {
              const next = new URLSearchParams(params)
              if (e.target.value) next.set('q', e.target.value)
              else next.delete('q')
              next.delete('page')
              setParams(next)
            }}
          />
        </label>
        <select
          className="rounded-lg border border-navy-800/15 bg-white px-2 py-2 text-sm"
          value={filter}
          onChange={(e) => {
            const next = new URLSearchParams(params)
            if (e.target.value) next.set('filter', e.target.value)
            else next.delete('filter')
            next.delete('page')
            setParams(next)
          }}
        >
          <option value="">All claims</option>
          <option value="new">New incidents</option>
          <option value="missing_evidence">Missing evidence</option>
          <option value="awaiting_insurer">Awaiting insurer</option>
          <option value="overdue">Overdue follow-ups</option>
          <option value="version_review">Schedule review required</option>
          <option value="handler">By next action</option>
        </select>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-navy-800/10 bg-white px-3 py-2">
        <p className="text-xs text-navy-700">
          Export · Selected claims ({selected.length}) · All filtered claims ({rows.length}
          {pageCount > 1 ? ` across ${pageCount} pages` : ''})
        </p>
        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={!selected.length || exportBusy}
          onClick={() => {
            setExportBusy(true)
            setExportMsg(null)
            void exportClaimsRegister({
              rows: selectedRows,
              filtersLabel: `${filter || 'all'}${q ? ` · search “${q}”` : ''}`,
              format: 'both',
              filenameBase: `claims-selected-${selected.length}`,
              organisationId,
            })
              .then(() => setExportMsg(`Exported ${selected.length} selected claims (PDF + CSV)`))
              .catch((e) => setExportMsg(e instanceof Error ? e.message : 'Export failed'))
              .finally(() => setExportBusy(false))
          }}
        >
          <Download /> Selected claims ({selected.length})
        </Button>
        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={!rows.length || exportBusy}
          onClick={() => {
            setExportBusy(true)
            setExportMsg(null)
            void exportClaimsRegister({
              rows,
              filtersLabel: `${filter || 'all'}${q ? ` · search “${q}”` : ''}`,
              format: 'both',
              filenameBase: `claims-filtered-${rows.length}`,
              organisationId,
            })
              .then(() => setExportMsg(`Exported ${rows.length} filtered claims (PDF + CSV)`))
              .catch((e) => setExportMsg(e instanceof Error ? e.message : 'Export failed'))
              .finally(() => setExportBusy(false))
          }}
        >
          <Download /> All filtered claims ({rows.length})
        </Button>
        {exportMsg && <span className="text-xs text-navy-600">{exportMsg}</span>}
      </div>

      {selected.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand-200 bg-brand-50/60 px-3 py-2">
          <p className="text-xs font-semibold text-navy-800">{selected.length} selected (max {BATCH_CAP} for Russ)</p>
          <Button size="sm" variant="accent" onClick={() => setSlideoutOpen(true)}>
            Open Russ actions
          </Button>
          <Button size="sm" variant="outline" onClick={() => setSelected([])}>Clear</Button>
        </div>
      )}

      <ClaimsRussSlideout
        open={slideoutOpen}
        onClose={() => setSlideoutOpen(false)}
        selected={selectedRows.map((r) => ({
          id: r.id,
          reference: r.reference,
          customer_name: r.customer_name,
          person_id: r.person_id,
          status: r.status,
          incident_at: r.incident_at,
          due_at: r.due_at,
        }))}
        onCleared={() => setSelected([])}
      />

      {isLoading ? (
        <LoadingState label="Loading claims…" />
      ) : error ? (
        <ErrorState message={error.message} />
      ) : rows.length === 0 ? (
        <div className="panel flex flex-col items-center gap-2 border-dashed p-10 text-center">
          <ShieldAlert className="h-8 w-8 text-navy-300" />
          <p className="text-sm text-navy-600">No claims match this filter.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-navy-800/10">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-navy-50 text-[11px] font-semibold tracking-wide text-navy-500 uppercase">
              <tr>
                <th className="px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Select visible claims"
                    checked={pageRows.length > 0 && pageRows.slice(0, BATCH_CAP).every((r) => selected.includes(r.id))}
                    onChange={toggleAllVisible}
                  />
                </th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Incident</th>
                <th className="px-3 py-2">Items</th>
                <th className="px-3 py-2">Insurer</th>
                <th className="px-3 py-2">Insurer ref</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Owner</th>
                <th className="px-3 py-2">Next action</th>
                <th className="px-3 py-2">Due</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => {
                const customerNew =
                  r.intake_source === 'customer' && !r.broker_acknowledged_at
                return (
                <tr
                  key={r.id}
                  className={
                    customerNew
                      ? 'border-t border-rose-200 bg-rose-50/50 hover:bg-rose-50'
                      : 'border-t border-navy-800/10 hover:bg-sky-50/40'
                  }
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.reference}`}
                      checked={selected.includes(r.id)}
                      disabled={!selected.includes(r.id) && selected.length >= BATCH_CAP}
                      onChange={() => toggle(r.id)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Link className="font-medium text-navy-900 hover:underline" to={`/broker/claims/${r.id}?view=fintastic`}>{r.customer_name}</Link>
                    <div className="font-mono text-[10px] text-navy-500">
                      <Link className="text-brand-700 hover:underline" to={`/broker/customers/people/${r.person_id}?rtab=claims`}>{r.client_number}</Link>
                      {' · '}{r.reference}
                    </div>
                    {customerNew && (
                      <span className="mt-0.5 inline-block rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-rose-900 uppercase">
                        Customer reported
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="capitalize">{r.incident_type.replace(/_/g, ' ')}</div>
                    <div className="text-xs text-navy-500">{r.incident_at ? new Date(r.incident_at).toLocaleString() : '—'}</div>
                  </td>
                  <td className="px-3 py-2 text-navy-700">{r.affected_summary ?? '—'}</td>
                  <td className="px-3 py-2">{r.insurer_name ?? '—'}</td>
                  <td className="px-3 py-2 font-mono text-xs">{r.insurer_reference ?? '—'}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={r.status} />
                    {r.version_review_needed && <span className="ml-1 text-[10px] font-semibold text-amber-800">Schedule review required</span>}
                  </td>
                  <td className="px-3 py-2">{r.owner_name ?? '—'}</td>
                  <td className="px-3 py-2 text-navy-700">{r.next_action ?? '—'}</td>
                  <td className="px-3 py-2 text-xs">{r.due_at ? new Date(r.due_at).toLocaleDateString() : '—'}</td>
                  <td className="px-3 py-2">
                    <RouteStartButtons
                      personId={r.person_id}
                      claimId={r.id}
                      actions={
                        r.status === 'closed'
                          ? []
                          : [
                              { definition_id: 'claim_progress', label: 'Progress' },
                              { definition_id: 'claim_resolve', label: 'Resolve' },
                            ]
                      }
                    />
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
          {pageCount > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-800/10 bg-white px-3 py-2 text-sm">
              <p className="text-xs text-navy-600">
                Page {safePage} of {pageCount} · showing {pageRows.length} of {rows.length} filtered
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" type="button" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Page>
  )
}
