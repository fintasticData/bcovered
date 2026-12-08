import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MessageSquare, Send, CheckCheck } from 'lucide-react'
import { PageHeader } from '@/broker/PageHeader'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import { Page } from '@/broker/shared/ui'
import { Button } from '@/components/ui/button'
import { useDataCategory } from '@/lib/supabase/category'
import { newKey, policyClaimsApi, usePolicyClaimsMutation, useRenewalsList } from '@/copilot/policyClaimsApi'
import { ChangeReviewView, type TermField } from './ChangeReviewView'
import { ViewModeToggle } from './ViewModeToggle'
import { useLayoutView } from './useLayoutView'
import { ActionCard } from './ActionCard'
import { type ContextMenuItem, type ContextMenuState } from '@/broker/shared/RowContextMenu'
import {
  RENEWAL_DEMO,
  zar,
  renewalDecisionHeadline,
  renewalRussMessage,
  type RenewalRow,
} from './renewalsDemo'
import { renewalFieldsFromRow } from './RenewalCompactPanel'
import { RenewalCompactPanel } from './RenewalCompactPanel'
import {
  WorkingQueueGrid,
  EMPTY_QUEUE_FILTERS,
  filterRenewalRows,
  type WorkingQueueFilters,
} from './WorkingQueueGrid'
import {
  usePublishWorkspaceSelection,
  useRegisterWorkspaceFilters,
  type WorkspaceFilterRegistration,
} from '@/broker/shell'
import { STATUS_LABEL, type RenewalStatus } from './renewalsDemo'

const FILTER_STORAGE_KEY = 'bcovered_renewals_queue_filters_v1'

function readStoredFilters(): WorkingQueueFilters {
  try {
    const raw = sessionStorage.getItem(FILTER_STORAGE_KEY)
    if (!raw) return EMPTY_QUEUE_FILTERS
    const parsed = JSON.parse(raw) as Partial<WorkingQueueFilters>
    return {
      search: typeof parsed.search === 'string' ? parsed.search : '',
      status:
        parsed.status === 'review_excess' || parsed.status === 'review_change' || parsed.status === 'no_change'
          ? parsed.status
          : 'all',
      dateFrom: typeof parsed.dateFrom === 'string' ? parsed.dateFrom : '',
      dateTo: typeof parsed.dateTo === 'string' ? parsed.dateTo : '',
    }
  } catch {
    return EMPTY_QUEUE_FILTERS
  }
}

function writeStoredFilters(f: WorkingQueueFilters) {
  try {
    sessionStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(f))
  } catch {
    /* ignore */
  }
}

function mapLiveRenewal(r: {
  id: string
  policy_id?: string
  policy_number: string | null
  cover_type: string | null
  premium_amount: number | null
  renewal_date: string | null
  expiry_date: string | null
  customer_name: string | null
  person_id: string
  open_renewal_request_id?: string | null
}): RenewalRow {
  const premium = Number(r.premium_amount ?? 0)
  const renewalDate = r.renewal_date ?? r.expiry_date ?? ''
  return {
    id: r.id,
    client: r.customer_name ?? 'Customer',
    policyNumber: r.policy_number ?? '—',
    coverType: r.cover_type ?? 'Short-term',
    expiringExcess: 0,
    proposedExcess: 0,
    expiringPremium: premium,
    proposedPremium: premium,
    status: 'no_change',
    period: renewalDate ? `Renewal ${renewalDate}` : 'Upcoming',
    renewalDate,
    sumInsured: 0,
    customerId: r.person_id,
    policyId: r.policy_id ?? r.id,
    openRenewalRequestId: r.open_renewal_request_id ?? null,
    isDemo: false,
  }
}

export default function RenewalsPage() {
  const category = useDataCategory()
  const renewalsQuery = useRenewalsList(120)
  const confirmRenewal = usePolicyClaimsMutation(policyClaimsApi.confirmRenewal)
  const { view, setView, isFintastic } = useLayoutView('fintastic')
  const [params, setParams] = useSearchParams()
  const [focusedId, setFocusedId] = useState('')
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [showAllTerms, setShowAllTerms] = useState(false)
  const [actionMenu, setActionMenu] = useState<ContextMenuState>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [draftOpen, setDraftOpen] = useState(false)
  const [draftSubject, setDraftSubject] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [draftSentFor, setDraftSentFor] = useState<string | null>(null)
  const [gridExpanded, setGridExpanded] = useState(false)
  const [filters, setFilters] = useState<WorkingQueueFilters>(() => readStoredFilters())
  const [policyDrawerRow, setPolicyDrawerRow] = useState<RenewalRow | null>(null)
  const [focusHiddenBanner, setFocusHiddenBanner] = useState(false)

  const filterReg = useMemo((): WorkspaceFilterRegistration => {
    const statuses = (Object.keys(STATUS_LABEL) as RenewalStatus[]).map((s) => ({
      id: `status:${s}`,
      label: STATUS_LABEL[s],
      active: filters.status === s,
      onPunch: () => {
        const next: WorkingQueueFilters = {
          ...filters,
          status: filters.status === s ? 'all' : s,
        }
        setFilters(next)
        writeStoredFilters(next)
      },
    }))
    const activeCount =
      (filters.search.trim() ? 1 : 0) +
      (filters.status !== 'all' ? 1 : 0) +
      (filters.dateFrom || filters.dateTo ? 1 : 0)
    return {
      deskId: 'renewals',
      title: 'Renewals filters',
      subtitle: 'Working queue · punch a status chip',
      activeCount,
      clearAll: () => {
        setFilters(EMPTY_QUEUE_FILTERS)
        writeStoredFilters(EMPTY_QUEUE_FILTERS)
      },
      chips: statuses,
    }
  }, [filters])

  useRegisterWorkspaceFilters(filterReg)

  const selectionPub = useMemo(
    () =>
      checked.size > 0
        ? {
            type: 'renewals' as const,
            ids: [...checked],
            label: `${checked.size} selected renewal${checked.size === 1 ? '' : 's'}`,
            workspacePath: '/broker/renewals',
          }
        : null,
    [checked],
  )
  usePublishWorkspaceSelection(selectionPub)

  const liveRows = useMemo(
    () => (renewalsQuery.data ?? []).map(mapLiveRenewal),
    [renewalsQuery.data],
  )
  const rows = useMemo(() => {
    if (liveRows.length > 0) return liveRows
    return category === 'sample' ? RENEWAL_DEMO : []
  }, [category, liveRows])

  /** Deep-link: ?focus= keeps focus; restore filters from session unless URL clears them. */
  useEffect(() => {
    const focus = params.get('focus')
    if (focus && rows.some((r) => r.id === focus)) {
      setFocusedId(focus)
    } else if (!focusedId && rows[0]) {
      setFocusedId(rows[0].id)
    }

    const q = params.get('q')
    const status = params.get('status')
    const dateFrom = params.get('from')
    const dateTo = params.get('to')
    if (q != null || status != null || dateFrom != null || dateTo != null) {
      const next: WorkingQueueFilters = {
        search: q ?? '',
        status:
          status === 'review_excess' || status === 'review_change' || status === 'no_change' ? status : 'all',
        dateFrom: dateFrom ?? '',
        dateTo: dateTo ?? '',
      }
      setFilters(next)
      writeStoredFilters(next)
    }
  }, [focusedId, params, rows])

  useEffect(() => {
    writeStoredFilters(filters)
  }, [filters])

  const filtered = useMemo(() => filterRenewalRows(rows, filters), [filters, rows])

  useEffect(() => {
    const focus = params.get('focus') ?? focusedId
    const inFiltered = filtered.some((r) => r.id === focus)
    setFocusHiddenBanner(Boolean(focus) && !inFiltered && filtered.length !== rows.length)
  }, [filtered, focusedId, params, rows.length])

  const focused = rows.find((r) => r.id === focusedId) ?? rows[0] ?? RENEWAL_DEMO[0]
  const fields: TermField[] = renewalFieldsFromRow(focused)

  const setFocus = (id: string) => {
    setFocusedId(id)
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('focus', id)
        if (!next.get('view')) next.set('view', 'fintastic')
        return next
      },
      { replace: true },
    )
  }

  const toggleCheck = (id: string) => {
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleCheckAll = (ids: string[], select: boolean) => {
    setChecked((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (select) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3200)
  }

  const openDiscussDraft = (row: RenewalRow) => {
    setFocus(row.id)
    const delta = row.proposedExcess - row.expiringExcess
    setDraftSubject(`Renewal discussion — ${row.client} (${row.policyNumber})`)
    setDraftBody(
      delta !== 0
        ? `Hi,\n\nOn the proposed renewal for ${row.client}, the excess moves from ${zar(row.expiringExcess)} to ${zar(row.proposedExcess)} (${delta > 0 ? 'up' : 'down'} ${zar(Math.abs(delta))}). Annual premium would be ${zar(row.proposedPremium)}.\n\nShall we discuss options before we confirm?\n\nRuss · B-Covered`
        : `Hi,\n\nThe proposed renewal for ${row.client} (${row.policyNumber}) has no material excess change. Premium ${zar(row.proposedPremium)}.\n\nHappy to walk through the terms.\n\nRuss · B-Covered`,
    )
    setDraftOpen(true)
  }

  const runConfirmRenewal = async (row: RenewalRow) => {
    if (row.isDemo || !row.policyId) {
      notify('Demo renewals cannot be confirmed — wait for live policy rows.')
      return
    }
    try {
      const r = await confirmRenewal.mutateAsync({
        request_id: row.openRenewalRequestId ?? null,
        policy_id: row.policyId,
        new_effective_at: row.renewalDate || null,
        new_premium: row.proposedPremium,
        confirmation_source: 'broker',
        key: newKey(),
      })
      notify(r.summary || `Renewal confirmed · ${row.policyNumber}`)
      void renewalsQuery.refetch()
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Renewal confirm failed')
    }
  }

  const confirmSelected = async () => {
    const live = rows.filter((r) => checked.has(r.id) && r.isDemo === false && r.policyId)
    if (!live.length) {
      notify('No live renewals selected — SAMPLE demo rows cannot be confirmed.')
      return
    }
    let ok = 0
    let fail = 0
    for (const row of live) {
      try {
        await confirmRenewal.mutateAsync({
          request_id: row.openRenewalRequestId ?? null,
          policy_id: row.policyId!,
          new_effective_at: row.renewalDate || null,
          new_premium: row.proposedPremium,
          confirmation_source: 'broker',
          key: newKey(),
        })
        ok += 1
      } catch {
        fail += 1
      }
    }
    setChecked(new Set())
    void renewalsQuery.refetch()
    notify(`Confirmed ${ok} renewal(s)${fail ? ` · ${fail} failed` : ''}`)
  }

  const menuFor = (row: RenewalRow): ContextMenuItem[] => [
    {
      id: 'discuss',
      label: 'Discuss',
      icon: MessageSquare,
      onSelect: () => openDiscussDraft(row),
    },
    {
      id: 'confirm',
      label: row.isDemo ? 'Confirm renewal (live only)' : 'Confirm renewal',
      icon: CheckCheck,
      onSelect: () => void runConfirmRenewal(row),
    },
    {
      id: 'send',
      label: 'Send proposal',
      icon: Send,
      onSelect: () => notify(`Send renewal proposal · ${row.policyNumber} (demo)`),
    },
  ]

  const checkedHidden = [...checked].filter((id) => !filtered.some((r) => r.id === id)).length
  const decision = renewalDecisionHeadline(focused)
  const russExplain = renewalRussMessage(focused)

  const compactStar = gridExpanded && isFintastic

  return (
    <Page>
      <PageHeader
        title="Renewals"
        description="Review proposed terms, discuss changes with clients, and progress renewals."
        actions={<ViewModeToggle view={view} onChange={setView} />}
      />

      {toast && (
        <p className="mb-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-900" role="status">
          {toast}
        </p>
      )}

      {focusHiddenBanner && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <span>
            Current filters hide the focused renewal ({focused.client} · {focused.policyNumber}).
          </span>
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={() => {
              setFilters(EMPTY_QUEUE_FILTERS)
              setFocusHiddenBanner(false)
            }}
          >
            Show this renewal
          </Button>
        </div>
      )}

      {isFintastic && !compactStar && (
        <div className="mb-6">
          <ChangeReviewView
            clientLabel={`${focused.client} · ${decision}`}
            changeHeadline={`${focused.policyNumber} · ${focused.coverType}`}
            russMessage={russExplain}
            changeFrom={zar(focused.expiringExcess)}
            changeTo={zar(focused.proposedExcess)}
            fields={fields}
            primaryActionLabel={focused.isDemo === false ? 'Confirm renewal' : 'Discuss renewal'}
            onPrimaryAction={() => {
              if (focused.isDemo === false) void runConfirmRenewal(focused)
              else openDiscussDraft(focused)
            }}
            bulkCount={checked.size}
            bulkActionLabel={checked.size > 1 ? `Confirm ${checked.size} selected renewals` : undefined}
            onBulkAction={() => void confirmSelected()}
            showAllTerms={showAllTerms}
            onToggleAllTerms={() => setShowAllTerms((v) => !v)}
          />
          {draftSentFor === focused.id && (
            <p className="mt-2 text-xs font-semibold text-emerald-800">
              Draft discussion marked sent for {focused.client}.
            </p>
          )}
        </div>
      )}

      {isFintastic && compactStar && (
        <div className="mb-3 rounded-xl border border-brand-200/80 bg-brand-50/40 px-3 py-2.5">
          <p className="text-sm font-semibold text-navy-900">
            {focused.client} · {decision}
          </p>
          <p className="text-xs text-navy-600">
            {focused.policyNumber} · Excess {zar(focused.expiringExcess)} → {zar(focused.proposedExcess)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {focused.isDemo === false ? (
              <Button
                size="sm"
                variant="accent"
                type="button"
                disabled={confirmRenewal.isPending}
                onClick={() => void runConfirmRenewal(focused)}
              >
                <CheckCheck /> Confirm renewal
              </Button>
            ) : null}
            <Button size="sm" variant="outline" type="button" onClick={() => openDiscussDraft(focused)}>
              <MessageSquare /> Discuss
            </Button>
          </div>
        </div>
      )}

      {!isFintastic && (
        <p className="mb-3 text-sm text-navy-600">
          Switch to Fintastic view for change review above the renewal queue.
        </p>
      )}

      {renewalsQuery.isError && (
        <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          Could not load renewals from the policy book. {category === 'sample' ? 'Showing SAMPLE demo rows.' : 'No demo fallback in Live.'}
        </p>
      )}
      {liveRows.length > 0 && (
        <p className="mb-3 text-xs text-navy-600">
          Showing {liveRows.length} in-force policies with renewal/expiry dates (next 120 days).
        </p>
      )}
      {liveRows.length === 0 && category === 'sample' && !renewalsQuery.isLoading && (
        <p className="mb-3 text-xs text-amber-800">No live renewals yet — SAMPLE demo queue shown.</p>
      )}

      <WorkingQueueGrid
        rows={rows}
        focusedId={focused?.id ?? ''}
        onFocus={setFocus}
        checkedIds={checked}
        onToggleCheck={toggleCheck}
        onToggleCheckAll={toggleCheckAll}
        filters={filters}
        onFiltersChange={setFilters}
        expanded={gridExpanded}
        onExpandedChange={setGridExpanded}
        menuFor={menuFor}
        onActionMenu={setActionMenu}
        onPolicyClick={(row) => {
          setFocus(row.id)
          setPolicyDrawerRow(row)
        }}
      />

      {checked.size > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-2xl border border-navy-800/20 bg-navy-900 px-4 py-2.5 text-sm text-white shadow-xl">
          <span className="font-semibold">
            {checked.size} selected
            {checkedHidden > 0 ? ` · ${checkedHidden} hidden by filters` : ''}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="border-white/20 bg-transparent text-white hover:bg-white/10"
            onClick={() => notify(`Discuss with clients · ${checked.size} selected (demo)`)}
          >
            Discuss with clients
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-white/20 bg-transparent text-white hover:bg-white/10"
            onClick={() => notify(`Send renewal proposals · ${checked.size} selected (demo)`)}
          >
            Send renewal proposals
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-white/20 bg-transparent text-white hover:bg-white/10"
            disabled={confirmRenewal.isPending}
            onClick={() => void confirmSelected()}
          >
            Confirm selected
          </Button>
        </div>
      )}

      <RightSlideout
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        title={`Discuss ${focused.client} renewal`}
        subtitle="Draft for the focused policyholder (demo)"
        footer={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="accent"
              onClick={() => {
                setDraftSentFor(focused.id)
                setDraftOpen(false)
                notify(`Discussion draft sent to ${focused.client} (demo)`)
              }}
            >
              <Send /> Send draft
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDraftOpen(false)}>
              Cancel
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-navy-600">
            Subject
            <input
              className="field mt-1 w-full"
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
            />
          </label>
          <label className="block text-xs font-semibold text-navy-600">
            Message
            <textarea
              className="field mt-1 min-h-[12rem] w-full"
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
            />
          </label>
        </div>
      </RightSlideout>

      <RightSlideout
        open={Boolean(policyDrawerRow)}
        onClose={() => setPolicyDrawerRow(null)}
        title={policyDrawerRow ? `Renewals · ${policyDrawerRow.client}` : 'Renewal'}
        subtitle={policyDrawerRow?.policyNumber}
      >
        {policyDrawerRow && (
          <RenewalCompactPanel
            row={policyDrawerRow}
            onClose={() => setPolicyDrawerRow(null)}
            onDiscuss={() => {
              const row = policyDrawerRow
              setPolicyDrawerRow(null)
              openDiscussDraft(row)
            }}
          />
        )}
      </RightSlideout>

      <ActionCard state={actionMenu} onClose={() => setActionMenu(null)} />
    </Page>
  )
}
