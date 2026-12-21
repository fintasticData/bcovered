import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2, Mail, Printer, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadBlob } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { uint8ToBlob } from '@/lib/documents/pdf'
import { printHtmlReport } from '../report/printCss'
import { buildProspectBriefPdf } from './buildProspectBriefPdf'
import { prospectBriefEmailDraft, shareProspectBriefPdf } from './emailProspectBrief'
import { buildProspectBriefPresentation, prospectBriefFileName } from './mapProspectBrief'
import { ProspectBriefDocument } from './ProspectBriefDocument'
import { PROSPECT_BRIEF_PRINT_CSS } from './printCss'

export function ProspectBriefPreview({
  prospect,
  brokerageName,
  brokerName,
  open,
  onClose,
}: {
  prospect: Record<string, unknown>
  brokerageName?: string | null
  brokerName?: string | null
  open: boolean
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState<'pdf' | 'email' | 'print' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const view = useMemo(
    () =>
      buildProspectBriefPresentation({
        prospect,
        brokerageName,
        brokerName,
      }),
    [prospect, brokerageName, brokerName],
  )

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

  const buildPdfBlob = async () => {
    const logoBytes = await resolveDocumentLogoBytes()
    const bytes = await buildProspectBriefPdf({ view, logoBytes })
    return { blob: uint8ToBlob(bytes), fileName: prospectBriefFileName(view) }
  }

  const downloadPdf = async () => {
    setBusy('pdf')
    setError(null)
    setNote(null)
    try {
      const { blob, fileName } = await buildPdfBlob()
      downloadBlob(blob, fileName)
      setNote(`Downloaded ${fileName} — attach this file when you email the client.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build the briefing PDF')
    } finally {
      setBusy(null)
    }
  }

  const emailPdf = async () => {
    setBusy('email')
    setError(null)
    setNote(null)
    try {
      const { blob, fileName } = await buildPdfBlob()
      downloadBlob(blob, fileName)
      const draft = prospectBriefEmailDraft(view, fileName)
      const outcome = await shareProspectBriefPdf({ blob, fileName, draft })
      if (outcome === 'shared') {
        setNote(`PDF ready. Use your share sheet or mail app to send ${fileName}.`)
      } else {
        setNote(
          view.email
            ? `PDF downloaded. Your mail client should open — attach ${fileName} before sending to ${view.email}.`
            : `PDF downloaded. Your mail client should open — attach ${fileName}. No email is stored on this prospect yet.`,
        )
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not prepare the email PDF')
    } finally {
      setBusy(null)
    }
  }

  const printDoc = async () => {
    setBusy('print')
    setError(null)
    try {
      const report = document.getElementById('prospect-brief-report')
      if (!report) throw new Error('Briefing document is not ready to print')
      await printHtmlReport(report, `B Covered · ${view.businessName}`, PROSPECT_BRIEF_PRINT_CSS)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open print preview')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-stretch justify-center bg-navy-950/50 p-0 sm:items-start sm:p-4 sm:pt-8"
      role="dialog"
      aria-modal="true"
      aria-label="Client company briefing"
    >
      <div className="flex h-full w-full max-w-4xl flex-col overflow-hidden bg-mist shadow-2xl sm:h-auto sm:max-h-[calc(100dvh-4rem)] sm:rounded-xl">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-navy-800/10 bg-white px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Client document · email PDF</p>
            <h2 className="truncate text-sm font-semibold text-navy-900">Company briefing · {view.businessName}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" onClick={() => void downloadPdf()} disabled={busy != null}>
              {busy === 'pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Download PDF
            </Button>
            <Button size="sm" variant="outline" onClick={() => void emailPdf()} disabled={busy != null}>
              {busy === 'email' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
              Email PDF
            </Button>
            <Button size="sm" variant="outline" onClick={() => void printDoc()} disabled={busy != null}>
              {busy === 'print' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
              Print
            </Button>
            <Button ref={closeRef} size="sm" variant="ghost" onClick={onClose} aria-label="Close briefing">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {error && <p className="bg-red-50 px-4 py-2 text-xs text-red-800">{error}</p>}
        {note && <p className="bg-brand-50 px-4 py-2 text-xs text-navy-800">{note}</p>}
        <p className="border-b border-navy-800/10 bg-white px-4 py-1.5 text-[11px] text-navy-600">
          Download PDF to attach in email. Mail clients cannot pick up the file automatically — Email PDF downloads it, then
          opens your mail app. Cold outreach still follows contact eligibility.
        </p>
        <div className="scroll-area flex-1 bg-mist/80 p-3 sm:p-5">
          <ProspectBriefDocument view={view} className="shadow-sm ring-1 ring-navy-800/5" />
        </div>
      </div>
    </div>
  )
}
