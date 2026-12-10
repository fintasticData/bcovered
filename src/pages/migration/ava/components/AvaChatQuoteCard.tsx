import { useState } from 'react'
import type { QeMotorRequest, QeResult } from '@/lib/qe/types'
import { QeQuoteComparison } from '@/broker/quotes/QeQuoteComparison'

/** Compact inline host so QE comparison appears inside the Ava Quotes conversation. */
export function AvaChatQuoteCard({
  request,
  result,
  vehicleSummary,
}: {
  request: Readonly<QeMotorRequest>
  result: QeResult
  vehicleSummary?: string | null
}) {
  const [openId, setOpenId] = useState<number | null>(null)

  return (
    <div className="mt-2 overflow-hidden rounded-xl border border-navy-200 bg-white shadow-sm">
      <QeQuoteComparison
        request={request}
        result={result}
        vehicleSummaryOverride={vehicleSummary}
        onOpen={setOpenId}
      />
      {openId != null && (
        <p className="border-t border-navy-100 bg-navy-50/80 px-3 py-2 text-[11px] text-navy-600">
          Selected quote #{openId} — ask Ava to prepare cover or download the pack when ready.
        </p>
      )}
    </div>
  )
}
