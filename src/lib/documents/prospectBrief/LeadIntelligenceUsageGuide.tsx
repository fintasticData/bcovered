import { useState } from 'react'
import { Download, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadBlob } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { uint8ToBlob } from '@/lib/documents/pdf'
import { buildUsageGuidePdf, USAGE_GUIDE_FILE_NAME } from './buildUsageGuidePdf'
import {
  USAGE_GUIDE_NOT,
  USAGE_GUIDE_PACK_CONTENTS,
  USAGE_GUIDE_STEPS,
  USAGE_GUIDE_WHY,
} from './usageGuide'

export function LeadIntelligenceUsageGuide({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const downloadGuide = async () => {
    setBusy(true)
    setError(null)
    try {
      const logoBytes = await resolveDocumentLogoBytes()
      const bytes = await buildUsageGuidePdf({ logoBytes })
      downloadBlob(uint8ToBlob(bytes), USAGE_GUIDE_FILE_NAME)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build the usage guide PDF')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      id="ava-leads-howto"
      className="panel space-y-4 border border-navy-200 bg-white p-4"
      aria-label="Broker usage guide for Lead Intelligence"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Broker usage guide</p>
          <h2 className="text-base font-semibold text-navy-900">Why brokers need Lead Intelligence</h2>
          <p className="mt-1 max-w-3xl text-sm text-navy-700">
            Find real businesses, enrich the ones you will call, then email a branded B Covered PDF of the research. The
            guide below is the reason to use this — the steps are how you get a client-ready briefing.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void downloadGuide()}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download guide PDF
          </Button>
          <Button type="button" size="sm" variant="ghost" aria-label="Close usage guide" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}

      <div>
        <h3 className="text-xs font-semibold tracking-wide text-navy-700 uppercase">Why this exists</h3>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {USAGE_GUIDE_WHY.map((item) => (
            <li key={item.title} className="rounded-md border border-navy-100 bg-navy-50/40 p-3">
              <p className="text-sm font-semibold text-navy-900">{item.title}</p>
              <p className="mt-1 text-sm text-navy-700">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-xs font-semibold tracking-wide text-navy-700 uppercase">How to use it</h3>
        <ol className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {USAGE_GUIDE_STEPS.map((step, idx) => (
            <li key={step.title} className="rounded-md border border-navy-100 p-3">
              <p className="text-xs font-semibold text-business-800">
                {idx + 1}. {step.title}
              </p>
              <p className="mt-1 text-sm text-navy-700">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-navy-100 px-3 py-2">
          <h3 className="text-xs font-semibold tracking-wide text-navy-700 uppercase">Emailed client PDF contains</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-navy-800">
            {USAGE_GUIDE_PACK_CONTENTS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-md border border-amber-200 bg-amber-50/50 px-3 py-2">
          <h3 className="text-xs font-semibold tracking-wide text-amber-950 uppercase">This is not</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-amber-950">
            {USAGE_GUIDE_NOT.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
