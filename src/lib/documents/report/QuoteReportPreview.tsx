import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2, Printer, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { QeMotorRequest, QeResult } from '@/lib/qe/types'
import { downloadBlob } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { buildQeQuoteComparisonPdf, uint8ToBlob } from '@/lib/documents/pdf'
import { buildQuotePresentation } from '../qeQuoteMapping'
import { PrepareQuotePackPanel } from './PrepareQuotePackPanel'
import { printSmartQuoteReport } from './printCss'
import { QuoteReportDocument } from './QuoteReportDocument'
import { defaultPackConfig, type QuotePackConfig } from './types'

export function QuoteReportPreview({
  request,
  result,
  vehicleSummaryOverride,
  sampleLabel,
  open,
  onClose,
}: {
  request: Readonly<QeMotorRequest>
  result: Readonly<QeResult>
  vehicleSummaryOverride?: string | null
  sampleLabel?: string | null
  open: boolean
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const view = useMemo(
    () =>
      buildQuotePresentation({
        request,
        result,
        vehicleSummaryOverride,
      }),
    [request, result, vehicleSummaryOverride],
  )
  const [config, setConfig] = useState<QuotePackConfig>(() => ({
    ...defaultPackConfig(view),
    sampleLabel: sampleLabel ?? null,
  }))
  const [pdfBusy, setPdfBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setConfig((c) => ({
      ...defaultPackConfig(view),
      style: c.style,
      audience: c.audience,
      sections: { ...view.sections, ...c.sections, disclosures: true },
      sampleLabel: sampleLabel ?? null,
    }))
  }, [open, view, sampleLabel])

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('keydown', esc)
      opener?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  const printReport = async () => {
    setError(null)
    const report = document.getElementById('smart-quote-report')
    if (!report) {
      setError('Quote report is not ready to print')
      return
    }
    try {
      await printSmartQuoteReport(report, `Quote ${view.reference}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open print preview')
    }
  }

  const downloadClassicPdf = async () => {
    setPdfBusy(true)
    setError(null)
    try {
      const logoBytes = await resolveDocumentLogoBytes()
      const bytes = await buildQeQuoteComparisonPdf({
        request,
        result,
        logoBytes,
        sampleLabel: config.sampleLabel,
        vehicleSummaryOverride,
      })
      downloadBlob(uint8ToBlob(bytes), `QE-Quote-${result.requestID}.pdf`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build quote pack PDF')
    } finally {
      setPdfBusy(false)
    }
  }

  return (
    <div
      className="smart-quote-print-host fixed inset-0 z-50 flex items-stretch justify-center bg-navy-900/55 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-report-preview-title"
    >
      <button
        type="button"
        className="smart-quote-print-chrome absolute inset-0 cursor-default"
        aria-label="Close preview"
        tabIndex={-1}
        onClick={onClose}
      />
      <div className="smart-quote-print-host panel relative flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden shadow-2xl">
        <div className="smart-quote-print-chrome screen-only flex flex-wrap items-center justify-between gap-2 border-b border-navy-800/10 px-4 py-3">
          <div>
            <h2 id="quote-report-preview-title" className="text-base font-semibold text-navy-900">
              Quote pack preview
            </h2>
            <p className="text-xs text-navy-600">
              Ref {view.reference} · style {config.style}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => void printReport()}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={pdfBusy} onClick={() => void downloadClassicPdf()}>
              {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Classic PDF · QE{result.requestID}
            </Button>
            <Button ref={closeRef} type="button" size="sm" variant="ghost" onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {error && (
          <p className="smart-quote-print-chrome screen-only border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-800">
            {error}
          </p>
        )}
        <div className="smart-quote-print-host grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[280px_1fr]">
          <aside className="smart-quote-print-chrome screen-only scroll-area border-b border-navy-800/10 p-3 lg:border-r lg:border-b-0">
            <PrepareQuotePackPanel view={view} config={config} onChange={setConfig} />
          </aside>
          <div className="smart-quote-print-host scroll-area bg-navy-50/40 p-2 sm:p-4">
            <QuoteReportDocument
              view={view}
              style={config.style}
              sections={config.sections}
              sampleLabel={config.sampleLabel}
              className="shadow-sm"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
