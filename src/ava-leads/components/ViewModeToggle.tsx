import { useState } from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ListViewMode = 'table' | 'cards'

/** Compact Cards / Table switcher (Service Providers pattern). */
export function ViewModeToggle({
  value,
  onChange,
  className,
}: {
  value: ListViewMode
  onChange: (next: ListViewMode) => void
  className?: string
}) {
  return (
    <div
      className={cn('inline-flex rounded-md border border-navy-200 bg-navy-50/60 p-0.5', className)}
      role="group"
      aria-label="View mode"
    >
      <button
        type="button"
        className={cn(
          'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition',
          value === 'cards' ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-500 hover:text-navy-800',
        )}
        aria-pressed={value === 'cards'}
        onClick={() => onChange('cards')}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
        Cards
      </button>
      <button
        type="button"
        className={cn(
          'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition',
          value === 'table' ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-500 hover:text-navy-800',
        )}
        aria-pressed={value === 'table'}
        onClick={() => onChange('table')}
      >
        <List className="h-3.5 w-3.5" aria-hidden />
        Table
      </button>
    </div>
  )
}

export function usePreferredListView(
  storageKey: string,
  fallback: ListViewMode = 'table',
): [ListViewMode, (v: ListViewMode) => void] {
  const [value, setValue] = useState<ListViewMode>(() => {
    if (typeof window === 'undefined') return fallback
    try {
      const saved = window.localStorage.getItem(storageKey)
      if (saved === 'table' || saved === 'cards') return saved
    } catch {
      /* ignore */
    }
    return window.matchMedia('(max-width: 640px)').matches ? 'cards' : fallback
  })

  const onChange = (next: ListViewMode) => {
    setValue(next)
    try {
      window.localStorage.setItem(storageKey, next)
    } catch {
      /* ignore */
    }
  }

  return [value, onChange]
}
