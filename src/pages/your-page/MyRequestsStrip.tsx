import { RouteStops } from '@/broker/workboard/RouteStops'
import { WORK_TYPE_DEFS, type WorkItem } from '@/broker/workboard/workTypes'
import { cn } from '@/lib/utils'
import type { CustomerPageDto } from '@/api/customerPage'
import { getClaimBooking } from '@/lib/claimBookingStore'

/** Compact “My requests” rows with horizontal route stops for the Individual board. */
export function MyRequestsStrip({
  dto,
  onOpenClaim,
  className,
}: {
  dto: CustomerPageDto
  onOpenClaim?: (claimId: string) => void
  className?: string
}) {
  const rows = buildRequestRows(dto)
  if (!rows.length) return null

  return (
    <section className={cn('rounded-2xl border border-navy-800/10 bg-white p-4 shadow-sm', className)}>
      <h2 className="text-sm font-semibold text-navy-900">My requests</h2>
      <p className="mb-3 text-xs text-navy-500">Track cover, claims and payments on one line each.</p>
      <ul className="space-y-3">
        {rows.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="flex w-full cursor-pointer flex-col gap-2 rounded-xl border border-navy-800/8 bg-mist/40 px-3 py-2 text-left hover:border-brand-300 sm:flex-row sm:items-center"
              onClick={() => {
                if (item.type === 'claim' && item.sourceRef.claimId) onOpenClaim?.(item.sourceRef.claimId)
              }}
            >
              <div className="min-w-[140px]">
                <div className="text-sm font-semibold text-navy-900">{item.title}</div>
                <span
                  className={cn(
                    'mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                    WORK_TYPE_DEFS[item.type].chipClass,
                  )}
                >
                  {WORK_TYPE_DEFS[item.type].label}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <RouteStops item={item} />
              </div>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function buildRequestRows(dto: CustomerPageDto): WorkItem[] {
  const rows: WorkItem[] = []
  for (const c of dto.claims ?? []) {
    const booking = getClaimBooking(c.id)
    const stages = WORK_TYPE_DEFS.claim.stages
    let currentStop = 0
    if (['assessed', 'investigating'].includes(c.status)) currentStop = 1
    else if (['authorised', 'approved'].includes(c.status)) currentStop = 2
    else if (booking || ['in_repair'].includes(c.status)) currentStop = 3
    else if (['settled', 'closed'].includes(c.status)) currentStop = stages.length - 1
    rows.push({
      id: `req-claim-${c.id}`,
      type: 'claim',
      title: c.incident_type?.includes('motor') || c.incident_type?.includes('vehicle') ? 'Car repair' : c.reference,
      customerLabel: dto.full_name,
      customerCategory: 'individual',
      ownerId: 'self',
      ownerLabel: 'You',
      amount: null,
      amountMeaning: 'none',
      stages,
      currentStop,
      sourceRef: { claimId: c.id, personId: dto.person_id },
      bookScope: 'mine',
      facts: { booking_confirmed_at: booking?.confirmedAt ?? null },
    })
  }
  for (const q of dto.quote_requests ?? []) {
    rows.push({
      id: `req-quote-${q.id}`,
      type: 'quote',
      title: q.cover_requested || q.reference || 'Quote request',
      customerLabel: dto.full_name,
      customerCategory: 'individual',
      ownerId: 'self',
      ownerLabel: 'You',
      amount: null,
      amountMeaning: 'quote_premium',
      stages: WORK_TYPE_DEFS.quote.stages,
      currentStop: q.status === 'decision' || q.status === 'accepted' ? 4 : q.status === 'offers' ? 2 : 1,
      sourceRef: { quoteId: q.id, personId: dto.person_id },
      bookScope: 'mine',
    })
  }
  if (!rows.some((r) => r.title.toLowerCase().includes('phone'))) {
    rows.push({
      id: 'req-sample-phone',
      type: 'claim',
      title: 'Phone cover',
      customerLabel: dto.full_name,
      customerCategory: 'individual',
      ownerId: 'self',
      ownerLabel: 'You',
      amount: null,
      amountMeaning: 'none',
      stages: WORK_TYPE_DEFS.claim.stages.slice(0, 4),
      currentStop: 1,
      sample: true,
      sourceRef: { personId: dto.person_id },
      bookScope: 'mine',
    })
  }
  rows.push({
    id: 'req-sample-premium',
    type: 'policy_change',
    title: 'Premium payment',
    customerLabel: dto.full_name,
    customerCategory: 'individual',
    ownerId: 'self',
    ownerLabel: 'You',
    amount: null,
    amountMeaning: 'premium',
    stages: [
      { id: 'due', label: 'Due' },
      { id: 'submitted', label: 'Submitted' },
      { id: 'cleared', label: 'Cleared' },
    ],
    currentStop: 1,
    sample: true,
    sourceRef: { personId: dto.person_id },
    bookScope: 'mine',
  })
  return rows.slice(0, 6)
}
