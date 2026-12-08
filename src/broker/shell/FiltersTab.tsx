import { Filter, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorkspaceShell } from './useWorkspaceShell'

/** Punch-chip filter board for the active workspace desk (Trix / queues). */
export function FiltersTab() {
  const { filters } = useWorkspaceShell()

  if (!filters) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
        <Filter className="h-8 w-8 text-navy-500" aria-hidden />
        <p className="text-sm font-medium text-navy-200">No filters for this screen</p>
        <p className="text-[11px] leading-relaxed text-navy-400">
          Open Workboard, Claims, Customers, Renewals or Policies to punch filters here. They stay linked to the grid on the right.
        </p>
      </div>
    )
  }

  return (
    <div className="scroll-area flex min-h-0 flex-1 flex-col px-3 py-3">
      <div className="mb-3">
        <p className="text-sm font-semibold text-white">{filters.title}</p>
        {filters.subtitle ? <p className="mt-0.5 text-[11px] text-navy-400">{filters.subtitle}</p> : null}
      </div>

      {filters.activeCount > 0 && filters.clearAll ? (
        <button
          type="button"
          onClick={filters.clearAll}
          className="mb-3 cursor-pointer self-start text-[11px] font-semibold text-brand-300 underline hover:text-brand-200"
        >
          Clear all filters
        </button>
      ) : null}

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${filters.title} filters`}>
        {filters.chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            aria-pressed={chip.active}
            onClick={chip.onPunch}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
              chip.active
                ? 'bg-brand-500 text-white ring-1 ring-brand-400'
                : 'bg-white/10 text-navy-200 ring-1 ring-white/10 hover:bg-white/15 hover:text-white',
            )}
          >
            {chip.label}
            {chip.active ? <X className="h-3 w-3 opacity-80" aria-hidden /> : null}
          </button>
        ))}
      </div>

      <p className="mt-4 text-[10px] leading-relaxed text-navy-500">
        Punch a chip to apply it to the workspace on the right. Active chips show with a mark — punch again to clear.
      </p>
    </div>
  )
}
