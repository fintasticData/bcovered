import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { zar } from '@/lib/money'
import { CopilotNudge, RUSS_AVATAR_URL, RUSS_NAME } from '@/fintastic-ux'
import { deepLinkForWorkItem, workTypeDef, type WorkItem } from './workTypes'
import { getAssetInvoice, listInvoicesForProfile } from '@/lib/businessAssetInvoiceStore'
import { useQuery } from '@tanstack/react-query'
import { workboardApi } from './workboardApi'
import { useDataCategory } from '@/lib/supabase/category'

/** Compact in-row centre hub for a selected work item (queue-first). */
export function WorkItemHub({
  item,
  onPrimary,
}: {
  item: WorkItem
  onPrimary?: (item: WorkItem) => void
}) {
  const def = workTypeDef(item.type)
  const primary = def.defaultActions[0] ?? 'Open record'
  const russMessage = russFor(item)

  return (
    <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-start">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-navy-900">{item.customerLabel}</h3>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${def.chipClass}`}>{def.label}</span>
          {item.sample ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 uppercase">
              SAMPLE
            </span>
          ) : null}
        </div>
        <p className="text-sm text-navy-700">{item.title}</p>
        <FactsGrid item={item} />
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            onClick={() => onPrimary?.(item)}
          >
            {primary}
          </Button>
          <Button type="button" size="sm" variant="outline" asChild>
            <Link to={deepLinkForWorkItem(item)}>Open underlying record</Link>
          </Button>
        </div>
      </div>
      <div className="max-w-xs">
        <CopilotNudge name={RUSS_NAME} avatarUrl={RUSS_AVATAR_URL}>
          {russMessage}
        </CopilotNudge>
      </div>
    </div>
  )
}

function FactsGrid({ item }: { item: WorkItem }) {
  const f = item.facts ?? {}
  if (item.type === 'renewal') {
    const exp = Number(f.expiringExcess ?? 0)
    const prop = Number(f.proposedExcess ?? 0)
    return (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:grid-cols-4">
        <Fact label="Policy" value={String(f.policyNumber ?? item.sourceRef.policyId ?? '—')} />
        <Fact label="Renewal date" value={String(f.renewalDate ?? item.dueAt ?? '—')} />
        <Fact label="Expiring excess" value={zar(exp)} />
        <Fact label="Proposed excess" value={zar(prop)} />
      </dl>
    )
  }
  if (item.type === 'commission_exception') {
    return (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:grid-cols-4">
        <Fact label="Expected" value={zar(Number(f.expected ?? 0))} />
        <Fact label="Received" value={zar(Number(f.received ?? 0))} />
        <Fact label="Outstanding" value={zar(Number(f.outstanding ?? item.amount ?? 0))} />
        <Fact label="Calc" value={String(f.calculation ?? '—')} />
      </dl>
    )
  }
  if (item.type === 'claim') {
    return (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:grid-cols-4">
        <Fact label="Vehicle / subject" value={String(f.vehicle ?? f.next ?? '—')} />
        <Fact label="Repairer" value={String(f.repairer ?? '—')} />
        <Fact label="Booking" value={String(f.booking ?? '—')} />
        <Fact
          label="Confirmed"
          value={f.booking_confirmed_at ? String(f.booking_confirmed_at) : 'Pending'}
        />
      </dl>
    )
  }
  if (item.type === 'policy_change') {
    return <PolicyChangeFacts item={item} facts={f} />
  }
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
      {Object.entries(f)
        .slice(0, 4)
        .map(([k, v]) => (
          <Fact key={k} label={k} value={v == null ? '—' : String(v)} />
        ))}
    </dl>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">{label}</dt>
      <dd className="text-navy-900">{value}</dd>
    </div>
  )
}

function PolicyChangeFacts({
  item,
  facts: f,
}: {
  item: WorkItem
  facts: Record<string, string | number | null | undefined>
}) {
  const category = useDataCategory()
  const profileId = item.sourceRef.businessProfileId
  const remote = useQuery({
    queryKey: ['supabase', 'asset-invoices', category, profileId],
    queryFn: () => workboardApi.listAssetInvoices(category, profileId!),
    enabled: Boolean(profileId),
    retry: false,
  })
  const local =
    (profileId ? listInvoicesForProfile(profileId)[0] : null) ??
    (typeof f.assetId === 'string' ? getAssetInvoice(f.assetId) : null)
  const attached = remote.data?.[0]
    ? {
        label: remote.data[0].label,
        amount: remote.data[0].amount,
      }
    : local
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:grid-cols-4">
      <Fact label="Asset" value={String(f.asset ?? '—')} />
      <Fact label="Driver" value={String(f.driver ?? '—')} />
      <Fact
        label="Invoice"
        value={attached ? `${attached.label} (from customer)` : String(f.invoice ?? '—')}
      />
      <Fact
        label="Amount"
        value={
          attached?.amount != null
            ? zar(attached.amount)
            : f.invoiceAmount != null
              ? zar(Number(f.invoiceAmount))
              : '—'
        }
      />
    </dl>
  )
}

function russFor(item: WorkItem): string {
  if (item.type === 'renewal') {
    const exp = Number(item.facts?.expiringExcess ?? 0)
    const prop = Number(item.facts?.proposedExcess ?? 0)
    const delta = prop - exp
    if (delta > 0) return `Excess increases by ${zar(delta)} (${zar(exp)} → ${zar(prop)}). Compare terms before you record a decision.`
    return 'Review the proposed renewal terms with the client.'
  }
  if (item.type === 'commission_exception') {
    const exp = Number(item.facts?.expected ?? 0)
    const rec = Number(item.facts?.received ?? 0)
    return `Expected ${zar(exp)} · received ${zar(rec)} · difference ${zar(exp - rec)}. ${item.facts?.calculation ?? ''}`
  }
  if (item.type === 'claim' && item.facts?.booking) {
    return item.facts.booking_confirmed_at
      ? `Booking confirmed at ${item.facts.booking_confirmed_at}.`
      : `Repair booking ${item.facts.booking}. Confirm with the customer or open the claim.`
  }
  return `${workTypeDef(item.type).label}: ${item.title}. Next stop — ${item.stages[item.currentStop]?.label ?? '—'}.`
}

/** Thin stage inspect content for the right drawer. Viewing does not advance workflow. */
export function WorkStageInspect({
  item,
  stageIndex,
}: {
  item: WorkItem
  stageIndex: number
}) {
  const stage = item.stages[stageIndex]
  const isCurrent = stageIndex === item.currentStop
  const isDone = stageIndex < item.currentStop
  return (
    <div className="space-y-4 text-sm">
      <p className="text-navy-700">
        {isDone ? 'Completed stop — history only.' : isCurrent ? 'Current stop. Viewing leaves the recorded workflow state intact.' : 'Upcoming stop.'}
      </p>
      <dl className="grid gap-2">
        <Fact label="Stage" value={stage?.label ?? '—'} />
        <Fact label="Owner" value={item.ownerLabel} />
        <Fact label="Due" value={item.dueAt ?? '—'} />
        <Fact label="Customer" value={item.customerLabel} />
      </dl>
      {isCurrent ? (
        <div className="rounded-xl border border-navy-800/10 bg-mist p-3">
          <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Permitted actions</p>
          <ul className="mt-1 list-inside list-disc text-navy-800">
            {workTypeDef(item.type).defaultActions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {item.facts ? (
        <div className="rounded-xl border border-navy-800/10 p-3">
          <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Evidence / facts</p>
          <ul className="mt-2 space-y-1 text-navy-700">
            {Object.entries(item.facts).map(([k, v]) => (
              <li key={k}>
                <span className="font-medium capitalize">{k.replace(/_/g, ' ')}:</span> {v == null ? '—' : String(v)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
