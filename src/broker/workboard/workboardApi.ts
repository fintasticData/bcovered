import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { useDataCategory, type DataCategory } from '@/lib/supabase/category'
import { CopilotError } from '@/copilot/api'
import { salesRpc } from '@/copilot/salesApi'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { useBfTransactions } from '@/copilot/brokerFinancialsApi'
import { RENEWAL_DEMO } from '@/fintastic-ux/renewalsDemo'
import {
  DEMO_OWNER_NALEDI,
  TRANSACTIONS_DEMO,
  getWorkboardItems,
  type TransactionRow,
  type TxnType,
} from './workboardDemo'
import { WORK_TYPE_DEFS, type WorkItem, type WorkType } from './workTypes'

export type LiveWorkboardRow = {
  source: 'claim' | 'lead' | 'provider_request' | 'commission_exception' | 'quote_request'
  id: string
  reference?: string
  title: string
  customer_label: string
  customer_category?: 'individual' | 'business'
  status: string
  owner_member_id?: string | null
  owner_label?: string | null
  due_at?: string | null
  amount?: number | null
  person_id?: string
  claim_id?: string
  lead_id?: string
  service_job_id?: string
  commission_txn_id?: string
  policy_id?: string
  quote_request_id?: string
  item_ids?: string[] | null
  booking_confirmed_at?: string | null
  booking_slot_label?: string | null
  next_action?: string | null
  expected?: number | null
  received?: number | null
  created_at?: string
}

async function rpc<T>(fn: string, args: Record<string, unknown>, category: DataCategory): Promise<T> {
  try {
    return await salesRpc<T>(fn, args, category)
  } catch (e) {
    if (e instanceof CopilotError) throw e
    throw new CopilotError(400, e instanceof Error ? e.message : 'Workboard request failed')
  }
}

export const workboardApi = {
  list: (c: DataCategory, scope: 'mine' | 'team') =>
    rpc<{ rows: LiveWorkboardRow[]; scope: string; member_id: string | null }>(
      'broker_workboard_list',
      { p_scope: scope },
      c,
    ),
  attachAssetInvoice: (
    c: DataCategory,
    a: { asset_id: string; profile_id: string; label: string; amount?: number | null; note?: string | null },
  ) =>
    rpc<{ id: string; asset_id: string; profile_id: string; label: string; amount: number | null; created_at: string }>(
      'commercial_asset_attachment_upsert',
      {
        p_asset_id: a.asset_id,
        p_profile_id: a.profile_id,
        p_label: a.label,
        p_amount: a.amount ?? null,
        p_note: a.note ?? null,
      },
      c,
    ),
  listAssetInvoices: (c: DataCategory, profileId: string, assetId?: string | null) =>
    rpc<
      Array<{
        id: string
        asset_id: string
        profile_id: string
        label: string
        amount: number | null
        note: string | null
        created_at: string
      }>
    >('commercial_asset_attachments_list', {
      p_profile_id: profileId,
      p_asset_id: assetId ?? null,
    }, c),
}

function claimStop(status: string, booked: boolean): number {
  if (['closed', 'settled'].includes(status)) return 5
  if (booked || ['in_repair', 'authorised'].includes(status)) return 3
  if (['under_assessment', 'awaiting_insurer_update', 'decision_received'].includes(status)) return 1
  if (['submitted_to_insurer', 'in_review'].includes(status)) return 1
  return 0
}

function leadStop(status: string): number {
  const map: Record<string, number> = {
    lead: 0,
    contacted: 1,
    qualified: 2,
    quoting: 3,
    offer_sent: 3,
  }
  return map[status] ?? 0
}

function providerStop(status: string): number {
  const map: Record<string, number> = {
    requested: 0,
    assigned: 1,
    booked: 2,
    in_progress: 2,
    completed: 3,
  }
  return map[status] ?? 0
}

function commissionStop(status: string): number {
  if (status === 'matched') return 2
  if (status === 'resolved') return 3
  if (status === 'exception' || status === 'unmatched') return 2
  return 1
}

export function liveRowToWorkItem(row: LiveWorkboardRow, memberId: string | null): WorkItem {
  const ownerId = row.owner_member_id ?? DEMO_OWNER_NALEDI.id
  const ownerLabel = row.owner_label ?? 'Broker'
  const bookScope: 'mine' | 'team' =
    memberId && row.owner_member_id && row.owner_member_id !== memberId ? 'team' : 'mine'

  if (row.source === 'claim') {
    const booked = Boolean(row.booking_confirmed_at)
    return {
      id: `live-claim-${row.id}`,
      type: 'claim',
      title: row.title,
      customerLabel: row.customer_label,
      customerCategory: row.customer_category ?? 'individual',
      ownerId,
      ownerLabel,
      dueAt: row.due_at,
      amount: row.amount,
      amountMeaning: 'claim_estimate',
      stages: WORK_TYPE_DEFS.claim.stages,
      currentStop: claimStop(row.status, booked),
      sample: false,
      sourceRef: { claimId: row.claim_id ?? row.id, personId: row.person_id },
      bookScope,
      facts: {
        booking_confirmed_at: row.booking_confirmed_at,
        booking: row.booking_slot_label,
        next: row.next_action,
      },
    }
  }

  if (row.source === 'lead') {
    return {
      id: `live-lead-${row.id}`,
      type: 'lead',
      title: row.title,
      customerLabel: row.customer_label,
      customerCategory: 'business',
      ownerId,
      ownerLabel,
      dueAt: row.due_at,
      amount: null,
      amountMeaning: 'none',
      stages: WORK_TYPE_DEFS.lead.stages,
      currentStop: leadStop(row.status),
      sample: false,
      sourceRef: { leadId: row.lead_id ?? row.id },
      bookScope,
      facts: { next: row.next_action },
    }
  }

  if (row.source === 'provider_request') {
    return {
      id: `live-job-${row.id}`,
      type: 'provider_request',
      title: row.title,
      customerLabel: row.customer_label,
      customerCategory: 'individual',
      ownerId,
      ownerLabel,
      dueAt: row.due_at,
      amount: row.amount,
      amountMeaning: 'none',
      stages: WORK_TYPE_DEFS.provider_request.stages,
      currentStop: providerStop(row.status),
      sample: false,
      sourceRef: { serviceJobId: row.service_job_id ?? row.id, claimId: row.claim_id, personId: row.person_id },
      bookScope,
      facts: { next: row.next_action },
    }
  }

  if (row.source === 'quote_request') {
    const stop =
      row.status === 'offers_ready' ? 2 : row.status === 'with_broker' ? 1 : 1
    return {
      id: `live-quote-req-${row.id}`,
      type: 'quote',
      title: row.title,
      customerLabel: row.customer_label,
      customerCategory: row.customer_category ?? 'individual',
      ownerId,
      ownerLabel,
      dueAt: row.due_at,
      amount: null,
      amountMeaning: 'quote_premium',
      stages: WORK_TYPE_DEFS.quote.stages,
      currentStop: stop,
      sample: false,
      sourceRef: {
        quoteRequestId: row.quote_request_id ?? row.id,
        personId: row.person_id,
        itemIds: Array.isArray(row.item_ids) ? row.item_ids.map(String) : undefined,
      },
      bookScope,
      facts: { next: row.next_action, status: row.status, reference: row.reference },
    }
  }

  return {
    id: `live-comm-${row.id}`,
    type: 'commission_exception',
    title: row.title,
    customerLabel: row.customer_label,
    customerCategory: 'business',
    ownerId,
    ownerLabel,
    dueAt: row.due_at,
    amount: row.amount,
    amountMeaning: 'commission_difference',
    stages: WORK_TYPE_DEFS.commission_exception.stages,
    currentStop: commissionStop(row.status),
    sample: false,
    sourceRef: { commissionTxnId: row.commission_txn_id ?? row.id, policyId: row.policy_id },
    bookScope: 'team',
    facts: {
      expected: row.expected,
      received: row.received,
      outstanding: row.amount,
    },
  }
}

function renewalDemoItems(): WorkItem[] {
  return RENEWAL_DEMO.map((r) => ({
    id: `sample-renewal-${r.id}`,
    type: 'renewal' as WorkType,
    title: `${r.coverType} renewal`,
    customerLabel: r.client,
    customerCategory: 'business' as const,
    ownerId: DEMO_OWNER_NALEDI.id,
    ownerLabel: DEMO_OWNER_NALEDI.label,
    dueAt: r.renewalDate,
    amount: r.proposedPremium,
    amountMeaning: 'premium' as const,
    stages: WORK_TYPE_DEFS.renewal.stages,
    currentStop: r.status === 'no_change' ? 2 : 2,
    sample: true,
    sourceRef: {
      renewalId: r.id,
      policyId: r.policyNumber,
      businessProfileId: r.businessProfileId,
      personId: r.customerId,
    },
    bookScope: 'mine' as const,
    facts: {
      policyNumber: r.policyNumber,
      renewalDate: r.renewalDate,
      expiringExcess: r.expiringExcess,
      proposedExcess: r.proposedExcess,
    },
  }))
}

/** Merge live RPC rows with SAMPLE demo rows that have no live twin. Never force-append renewals for Live. */
export function mergeWorkboardItems(live: WorkItem[], demo: WorkItem[], opts?: { includeRenewalDemo?: boolean }) {
  const includeRenewalDemo = opts?.includeRenewalDemo ?? false
  const liveKeys = new Set(
    live.map(
      (i) =>
        `${i.type}:${(i.sourceRef.claimId ?? i.sourceRef.leadId ?? i.sourceRef.quoteRequestId ?? i.sourceRef.commissionTxnId ?? i.id).toLowerCase()}`,
    ),
  )
  const extras = demo.filter((d) => {
    if (d.type === 'renewal') return includeRenewalDemo
    const key = `${d.type}:${(d.sourceRef.claimId ?? d.sourceRef.leadId ?? d.sourceRef.quoteRequestId ?? d.id).toLowerCase()}`
    return !liveKeys.has(key)
  })
  return [...live, ...extras]
}

export function useWorkboardItems(scope: 'mine' | 'team') {
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  return useQuery({
    queryKey: ['supabase', 'workboard', category, scope, auth.status, auth.userId],
    // Wait while Auth is still hydrating / signing in; run once we know the outcome.
    enabled: auth.status !== 'signing_in' && auth.status !== 'signed_out',
    queryFn: async () => {
      if (auth.status === 'unconfigured') {
        throw new CopilotError(503, 'Supabase is not configured for this build.')
      }
      if (auth.status !== 'signed_in') {
        throw new CopilotError(
          401,
          'Database session missing or expired. Use “Demo as” (or sign in) so Supabase Auth can call broker RPCs.',
        )
      }
      const res = await workboardApi.list(category, scope)
      const live = (res.rows ?? []).map((r) => liveRowToWorkItem(r, res.member_id))
      const sampleOnly = category === 'sample'
      const demo = sampleOnly ? [...getWorkboardItems(), ...renewalDemoItems()] : []
      return {
        items: mergeWorkboardItems(live, demo, { includeRenewalDemo: sampleOnly }),
        memberId: res.member_id,
        liveCount: live.length,
      }
    },
    retry: false,
  })
}

export function bfTxnToTransactionRow(t: {
  id: string
  created_at: string
  txn_type: string
  amount: number
  customer_name: string | null
  policy_number: string | null
  policy_id: string | null
  event_ref: string
  status: string
  statement_matched: boolean
  cash_received_amount: number
  payer_name?: string | null
  payee_names?: string | null
}): TransactionRow {
  const d = new Date(t.created_at)
  const type: TxnType =
    t.txn_type.includes('claim') ? 'claim' : t.txn_type.includes('premium') ? 'premium' : 'commission'
  const matched = t.statement_matched
  return {
    id: `bf-${t.id}`,
    time: d.toISOString().slice(11, 16) || '09:00',
    date: d.toISOString().slice(0, 10),
    type,
    client: t.customer_name ?? 'Client',
    event: t.event_ref || t.txn_type,
    amount: t.amount,
    amountLabel: type === 'commission' ? 'Commission received' : type === 'premium' ? 'Premium received' : 'Claim payment',
    payerPayee: t.payer_name ?? t.payee_names ?? '—',
    relatedRef: t.policy_number ? `Policy ${t.policy_number}` : t.policy_id ?? t.event_ref,
    status: matched ? 'Posted' : t.cash_received_amount < t.amount ? 'Exception' : t.status,
    journeyDone: matched ? 4 : 2,
    journeyTotal: 5,
    journeyCurrent: matched ? 4 : 2,
    sample: false,
    policyId: t.policy_id ?? undefined,
    commissionExpected: type === 'commission' ? t.amount : undefined,
    commissionReceived: type === 'commission' ? t.cash_received_amount : undefined,
  }
}

export function useWorkboardTransactions() {
  const category = useDataCategory()
  const bf = useBfTransactions({})
  const live = (bf.data ?? []).map(bfTxnToTransactionRow)
  const demoExtras = category === 'sample' ? TRANSACTIONS_DEMO.filter((t) => t.sample) : []
  const rows = live.length ? [...live, ...demoExtras] : category === 'sample' ? TRANSACTIONS_DEMO : live
  return { ...bf, rows }
}

export function useAttachAssetInvoice() {
  const category = useDataCategory()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (a: {
      asset_id: string
      profile_id: string
      label: string
      amount?: number | null
      note?: string | null
    }) => workboardApi.attachAssetInvoice(category, a),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['supabase'] })
    },
  })
}
