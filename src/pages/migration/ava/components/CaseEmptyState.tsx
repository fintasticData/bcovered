import type { DeskCaseRef } from '../types'

/** Shown on a case / split detail pane when no case-bound work objects exist yet. */
export function CaseEmptyState({
  caseRef,
  onComposerAction,
}: {
  caseRef: DeskCaseRef | null
  onComposerAction: (text: string) => void
}) {
  if (!caseRef) {
    return (
      <div className="rounded-xl border border-dashed border-navy-200 bg-white/70 px-4 py-6 text-sm text-navy-600">
        Select a client from the call list to open their renewal here.
      </div>
    )
  }

  const isPolo = /polo|priya|naidoo/i.test(caseRef.label) || /polo|priya|naidoo/i.test(caseRef.id)
  const isThandi = /thandi|i20/i.test(caseRef.label) || /thandi/i.test(caseRef.id)
  const isJabu = /jabu|golf/i.test(caseRef.label) || /jabu/i.test(caseRef.id)

  return (
    <div className="rounded-xl border border-navy-100 bg-white px-4 py-5 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Working on</p>
      <h3 className="mt-1 text-base font-semibold text-navy-900">{caseRef.label}</h3>
      <p className="mt-1 text-sm text-navy-600">
        This case tab holds comparisons, quotes and offer receipts for this client only — not the call list.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {isPolo && (
          <>
            <button
              type="button"
              className="rounded-lg bg-[#f3e9d2] px-3 py-2 text-xs font-semibold text-navy-900 ring-1 ring-amber-300/60"
              onClick={() => onComposerAction('Get alternatives for this one with the old excess')}
            >
              Find alternatives
            </button>
            <button
              type="button"
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-xs font-semibold text-navy-800"
              onClick={() => onComposerAction('My premium went up. What changed on my Polo?')}
            >
              Show comparison
            </button>
          </>
        )}
        {isThandi && (
          <button
            type="button"
            className="rounded-lg bg-[#f3e9d2] px-3 py-2 text-xs font-semibold text-navy-900 ring-1 ring-amber-300/60"
            onClick={() => onComposerAction('Show Thandi offers for R4,000 excess')}
          >
            Load offers (no-match demo)
          </button>
        )}
        {isJabu && (
          <button
            type="button"
            className="rounded-lg bg-[#f3e9d2] px-3 py-2 text-xs font-semibold text-navy-900 ring-1 ring-amber-300/60"
            onClick={() => onComposerAction('Open Jabu provider pending renewal')}
          >
            Load pending quote
          </button>
        )}
        {!isPolo && !isThandi && !isJabu && (
          <p className="w-full text-sm text-navy-600">
            Demo detail for this row is list-only. Open Priya, Thandi or Jabu for a full renewal desk, or ask Ava to keep the
            list visible while you work.
          </p>
        )}
        <button
          type="button"
          className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-xs font-semibold text-navy-800"
          onClick={() => onComposerAction('Keep the list visible while I work through it.')}
        >
          Keep list visible (split)
        </button>
      </div>
    </div>
  )
}
