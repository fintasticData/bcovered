import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import type { QeMotorRequest, QeResult } from '@/lib/qe/types'
import { QeQuoteComparison } from '@/broker/quotes/QeQuoteComparison'
import { Button } from '@/components/ui/button'
import { downloadBlob } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { buildQeQuoteComparisonPdf, uint8ToBlob } from '@/lib/documents/pdf'
import { QE246927_VEHICLE_LINE } from '@/data/qe/qe246927Reference'

/** Compact inline host so QE comparison appears inside the Ava Quotes conversation. */
export function AvaChatQuoteCard({
  request,
  result,
  vehicleSummary,
  sampleLabel,
}: {
  request: Readonly<QeMotorRequest>
  result: QeResult
  vehicleSummary?: string | null
  /** When set, stamps the PDF as non-binding sample cover. */
  sampleLabel?: string | null
}) {
  const [openId, setOpenId] = useState<number | null>(null)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState<string | null>(null)

  const resolvedVehicle =
    vehicleSummary ?? (result.requestID === 246927 ? QE246927_VEHICLE_LINE : null)

  const downloadQuotePack = async () => {
    setPdfBusy(true)
    setPdfError(null)
    try {
      const logoBytes = await resolveDocumentLogoBytes()
      const bytes = await buildQeQuoteComparisonPdf({
        request,
        result,
        logoBytes,
        sampleLabel: sampleLabel ?? (result.requestID === 246927 ? 'REFERENCE PACK — figures frozen at quotation time' : 'SAMPLE — not binding cover'),
        vehicleSummaryOverride: resolvedVehicle,
      })
      const surname = request.policyholder.surname || 'client'
      downloadBlob(uint8ToBlob(bytes), `QE-Quote-${result.requestID}-${surname}.pdf`)
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'Could not build quote pack PDF')
    } finally {
      setPdfBusy(false)
    }
  }

  return (
    <div className="mt-2 overflow-hidden rounded-xl border border-navy-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-100 bg-navy-50/60 px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-navy-600">Quote pack</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pdfBusy}
          onClick={() => void downloadQuotePack()}
          className="gap-1.5"
        >
          {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Download quote doc
        </Button>
      </div>
      {pdfError && <p className="border-b border-red-100 bg-red-50 px-3 py-2 text-[11px] text-red-800">{pdfError}</p>}
      <QeQuoteComparison
        request={request}
        result={result}
        vehicleSummaryOverride={resolvedVehicle}
        onOpen={setOpenId}
      />
      {openId != null && (
        <p className="border-t border-navy-100 bg-navy-50/80 px-3 py-2 text-[11px] text-navy-600">
          Selected quote #{openId} — use Download quote doc for the PDF pack, or ask Ava to prepare cover.
        </p>
      )}
    </div>
  )
}
