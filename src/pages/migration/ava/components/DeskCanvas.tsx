import { useSyncExternalStore } from 'react'
import { ObjectHost } from './ObjectHost'
import { DeskTabStrip } from './DeskTabStrip'
import { CaseEmptyState } from './CaseEmptyState'
import { avaWorkspaceStore } from '../avaWorkspaceStore'
import { buildMyDayObject } from '../services/myDay'
import { useMe } from '@/api/hooks'

export function DeskCanvas({
  onComposerAction,
  onPlus,
}: {
  onComposerAction: (text: string) => void
  onPlus?: () => void
}) {
  const snap = useSyncExternalStore(avaWorkspaceStore.subscribe, avaWorkspaceStore.getSnapshot, avaWorkspaceStore.getSnapshot)
  const { data: me } = useMe()
  const tab = snap.state.tabs.find((t) => t.id === snap.state.activeTabId) ?? null
  const objects = avaWorkspaceStore.objectsForActiveTab()
  const queueObjects = avaWorkspaceStore.queueObjects()
  const detailObjects = tab?.kind === 'split' ? avaWorkspaceStore.caseObjects(tab.caseRef) : objects
  const role = me?.role ?? 'broker'

  return (
    <div className="flex flex-col gap-3">
      <DeskTabStrip tabs={snap.state.tabs} activeTabId={snap.state.activeTabId} closedTabs={snap.state.closedTabs} onPlus={onPlus} />

      {snap.caseNotices[0] && (
        <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <p>
            <span className="font-semibold">Case update · </span>
            {snap.caseNotices[0].message}
          </p>
          <button type="button" className="underline" onClick={() => avaWorkspaceStore.dismissCaseNotice(snap.caseNotices[0].caseId)}>
            Dismiss
          </button>
        </div>
      )}

      {!tab && (
        <div className="rounded-xl border border-navy-200 bg-white px-4 py-6 text-sm text-navy-700">
          <p className="font-semibold text-navy-900">Start from My Day</p>
          <p className="mt-1">Ask Ava to open Leads, Renewals, or build a view — results stay on this board.</p>
        </div>
      )}

      {tab?.kind === 'my_day' && (
        <div data-mode="my-day">
          <ObjectHost
            objects={objects.some((o) => o.component === 'my_day_board') ? objects : [buildMyDayObject(role)]}
            onComposerAction={onComposerAction}
          />
        </div>
      )}

      {tab?.kind === 'split' && (
        <div className="ava-desk-split" data-mode="split">
          <section className="ava-desk-pane" aria-label="Queue pane">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-navy-500">Queue · stays visible</p>
            {queueObjects.length ? (
              <ObjectHost objects={queueObjects} onComposerAction={onComposerAction} />
            ) : (
              <p className="text-sm text-navy-600">Open Renewals or Leads to fill this queue.</p>
            )}
          </section>
          <section className="ava-desk-pane" aria-label="Detail pane">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              Detail{tab.caseRef ? ` · ${tab.caseRef.label}` : ' · select a client'}
            </p>
            {detailObjects.length ? (
              <ObjectHost objects={detailObjects} onComposerAction={onComposerAction} />
            ) : (
              <CaseEmptyState caseRef={tab.caseRef} onComposerAction={onComposerAction} />
            )}
          </section>
        </div>
      )}

      {tab?.kind === 'queue' && (
        <div data-mode="queue">
          <p className="mb-2 text-sm font-semibold text-navy-900">{tab.title}</p>
          {objects.length ? (
            <ObjectHost objects={objects} onComposerAction={onComposerAction} />
          ) : (
            <div className="rounded-xl border border-navy-200 bg-white px-4 py-6 text-sm text-navy-700">
              <p className="font-medium text-navy-900">{tab.title} is empty</p>
              <p className="mt-1">
                {tab.title === 'Leads'
                  ? 'Ask Ava for a lead-oriented view, or choose Leads from Build a view.'
                  : 'Ask Ava which renewals need a call today, or open Renewals from My Day.'}
              </p>
            </div>
          )}
        </div>
      )}

      {tab?.kind === 'case' && (
        <div data-mode="case">
          <p className="mb-2 text-sm font-semibold text-navy-900">{tab.title}</p>
          {objects.length ? (
            <ObjectHost objects={objects} onComposerAction={onComposerAction} />
          ) : (
            <CaseEmptyState caseRef={tab.caseRef} onComposerAction={onComposerAction} />
          )}
        </div>
      )}
    </div>
  )
}
