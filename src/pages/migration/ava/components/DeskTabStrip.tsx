import { Pin, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { avaWorkspaceStore } from '../avaWorkspaceStore'
import type { DeskTab } from '../types'

export function DeskTabStrip({
  tabs,
  activeTabId,
  closedTabs,
  onPlus,
}: {
  tabs: DeskTab[]
  activeTabId: string | null
  closedTabs: DeskTab[]
  onPlus?: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-navy-100 pb-2" role="tablist" aria-label="Work desk tabs">
      {tabs.map((t) => {
        const active = t.id === activeTabId
        return (
          <div
            key={t.id}
            role="tab"
            aria-selected={active}
            className={cn(
              'group flex max-w-[14rem] items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold',
              active ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-navy-200 bg-white text-navy-700 hover:border-navy-400',
              t.kind === 'split' && 'ring-1 ring-amber-300/70',
            )}
          >
            <button type="button" className="min-w-0 truncate" onClick={() => avaWorkspaceStore.focusTab(t.id)} title={t.title}>
              {t.kind === 'my_day' ? '⌂ ' : t.kind === 'split' ? '◫ ' : t.kind === 'queue' ? '☰ ' : ''}
              {t.title}
            </button>
            {t.kind !== 'my_day' && (
              <button
                type="button"
                className={cn('rounded p-0.5 opacity-60 hover:opacity-100', t.pinned && 'text-amber-700 opacity-100')}
                aria-label={t.pinned ? 'Unpin tab' : 'Pin tab'}
                onClick={() => avaWorkspaceStore.pinTab(t.id, !t.pinned)}
              >
                <Pin className={cn('h-3 w-3', t.pinned && 'fill-current')} />
              </button>
            )}
            {t.kind !== 'my_day' && (
              <button
                type="button"
                className="rounded p-0.5 opacity-0 group-hover:opacity-100 hover:bg-navy-100"
                aria-label={`Close ${t.title}`}
                onClick={() => avaWorkspaceStore.closeTab(t.id)}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )
      })}
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-lg border border-dashed border-navy-300 px-2 py-1 text-xs font-semibold text-navy-600 hover:border-brand-400 hover:text-brand-800"
        aria-label="New tab or favourites"
        onClick={onPlus}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      {closedTabs[0] && (
        <button
          type="button"
          className="ml-1 text-[11px] font-semibold text-navy-500 underline"
          onClick={() => avaWorkspaceStore.restoreTab(closedTabs[0].id)}
        >
          Restore closed
        </button>
      )}
    </div>
  )
}
