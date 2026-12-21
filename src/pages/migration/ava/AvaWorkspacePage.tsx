import { useEffect, useState, useSyncExternalStore } from 'react'
import { useParams } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { ActivityDrawer } from './components/ActivityDrawer'
import { DeskCanvas } from './components/DeskCanvas'
import { avaWorkspaceStore } from './avaWorkspaceStore'
import { POLO_RENEWAL } from './fixtures/poloRenewal'
import { listRunsForCase } from './services/runLog'
import { seedStarters } from './services/themeCatalogue'
import { useMe } from '@/api/hooks'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { resolveDemoActorUserId, resolveDemoTenantId } from './services/demoIds'
import { hydrateViewsFromDatabase } from './services/viewTemplates'
import { loadDeskSession } from './services/viewDb'
import { seedSevenStiTemplates } from './services/starterPacks'

export default function AvaWorkspacePage() {
  const { threadId } = useParams()
  const snap = useSyncExternalStore(avaWorkspaceStore.subscribe, avaWorkspaceStore.getSnapshot, avaWorkspaceStore.getSnapshot)
  const { data: me } = useMe()
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    seedStarters()
    if (threadId) avaWorkspaceStore.openThread(threadId)
    avaWorkspaceStore.ensureMyDay()
  }, [threadId])

  useEffect(() => {
    const tenantId = resolveDemoTenantId(me?.organisation?.id)
    const userId = resolveDemoActorUserId({
      authUserId: auth.userId,
      meId: me?.id,
      email: (me as { email?: string } | undefined)?.email,
      fullName: me?.full_name,
      role: me?.role,
    })
    seedSevenStiTemplates({ tenantId, ownerUserId: userId, dataCategory: category })
  }, [me?.id, me?.organisation?.id, me?.full_name, me?.role, auth.userId, category])

  useEffect(() => {
    const tenantId = resolveDemoTenantId(me?.organisation?.id)
    const userId = resolveDemoActorUserId({
      authUserId: auth.userId,
      meId: me?.id,
      email: (me as { email?: string } | undefined)?.email,
      fullName: me?.full_name,
      role: me?.role,
    })
    avaWorkspaceStore.setPersistIdentity({ tenantId, userId, category })
    let cancelled = false
    void (async () => {
      await hydrateViewsFromDatabase({ tenantId, userId, category })
      const session = await loadDeskSession({ tenantId, userId, category })
      if (cancelled) return
      if (session?.tabs?.length && avaWorkspaceStore.getSnapshot().state.tabs.length === 0) {
        avaWorkspaceStore.hydrateDeskSession({
          tabs: session.tabs,
          activeTabId: session.activeTabId,
          selected: session.selected as typeof snap.state.selected,
          environment: session.environment,
          sessionTemplateId: session.sessionTemplateId,
        })
      } else {
        avaWorkspaceStore.ensureMyDay()
      }
    })()
    return () => {
      cancelled = true
    }
  }, [me?.id, me?.organisation?.id, me?.full_name, me?.role, auth.userId, category])

  const runs = listRunsForCase(POLO_RENEWAL.caseKey, snap.state.correlationIds)
  const active = snap.state.tabs.find((t) => t.id === snap.state.activeTabId)
  const isMyDay = active?.kind === 'my_day'

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div className="ava-work-intro rounded-2xl border border-navy-100/80 bg-white/80 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="ava-work-desc text-[11px] font-semibold uppercase tracking-wide text-amber-800">Broker workspace · Demo</p>
            <h2 className="text-base font-semibold text-navy-900">{active?.title ?? 'My Day'}</h2>
            <p className="ava-work-desc text-sm text-navy-600">
              {isMyDay
                ? 'Your everyday entry point. Open a list or ask Ava to build a view.'
                : 'Work stays on this board — chat is the panel on the right.'}
            </p>
          </div>
          <div className="ava-work-intro-actions flex flex-wrap items-center gap-2">
            {isMyDay && (
              <button
                type="button"
                className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600"
                onClick={() => avaWorkspaceStore.queueComposer('Build my own view')}
              >
                + Add widget
              </button>
            )}
            <button
              type="button"
              className="ava-work-more rounded-lg border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800"
              aria-expanded={moreOpen}
              aria-controls="ava-work-secondary"
              aria-label="More board actions"
              onClick={() => setMoreOpen((v) => !v)}
            >
              ⋯
            </button>
            <div id="ava-work-secondary" className={cn('ava-work-secondary', moreOpen && 'is-open')} onClick={() => setMoreOpen(false)}>
              {isMyDay && (
                <button
                  type="button"
                  className="rounded-lg border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 hover:border-brand-300"
                  onClick={() => avaWorkspaceStore.pushLayout({ mode: 'edit' }, 'keyboard')}
                >
                  Edit layout
                </button>
              )}
              {snap.state.layoutHistory.length > 1 && (
                <button
                  type="button"
                  className="rounded-lg border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 hover:border-brand-300"
                  onClick={() => avaWorkspaceStore.undoLayout()}
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                className="rounded-lg border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 hover:border-brand-300"
                onClick={() => avaWorkspaceStore.setActivityOpen(true)}
              >
                MCP activity
              </button>
            </div>
          </div>
        </div>
        {snap.state.selected && (
          <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#f3e9d2] px-3 py-1 text-xs font-semibold text-navy-900 ring-1 ring-amber-300/70">
            Working on: {snap.state.selected.label}
            <button type="button" className="underline" onClick={() => avaWorkspaceStore.clearSelected()} aria-label="Clear selection">
              ×
            </button>
          </p>
        )}
      </div>
      <DeskCanvas
        onComposerAction={(text) => avaWorkspaceStore.queueComposer(text)}
        onPlus={() => {
          avaWorkspaceStore.setPendingActivity({ kind: 'build_view', source: 'plus', startedAt: new Date().toISOString() })
          avaWorkspaceStore.queueComposer('Build my own view')
        }}
      />
      <ActivityDrawer open={snap.activityOpen} onClose={() => avaWorkspaceStore.setActivityOpen(false)} runs={runs} />
    </div>
  )
}
