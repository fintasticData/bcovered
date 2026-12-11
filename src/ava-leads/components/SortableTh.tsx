import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

export type SortDir = 'asc' | 'desc'

export function SortableTh({
  label,
  col,
  sortKey,
  sortDir,
  onSort,
  className = '',
}: {
  label: string
  col: string
  sortKey: string
  sortDir: SortDir
  onSort: (col: string) => void
  className?: string
}) {
  const active = sortKey === col
  return (
    <th className={`py-1.5 pr-3 ${className}`}>
      <button
        type="button"
        className="inline-flex items-center gap-1 text-left text-[11px] font-semibold tracking-wide text-navy-600 uppercase hover:text-navy-900"
        onClick={() => onSort(col)}
        aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
      >
        {label}
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="h-3 w-3" aria-hidden />
          ) : (
            <ArrowDown className="h-3 w-3" aria-hidden />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden />
        )}
      </button>
    </th>
  )
}

export function useTableSort<T>(
  rows: T[],
  defaultKey: string,
  getter: (row: T, key: string) => string | number | null,
) {
  const [sortKey, setSortKey] = useState(defaultKey)
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const onSort = (col: string) => {
    if (sortKey === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(col)
      setSortDir('asc')
    }
  }

  const sorted = useMemo(() => {
    const copy = [...rows]
    copy.sort((a, b) => {
      const av = getter(a, sortKey)
      const bv = getter(b, sortKey)
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { sensitivity: 'base' })
      return sortDir === 'asc' ? cmp : -cmp
    })
    return copy
  }, [rows, sortKey, sortDir, getter])

  return { sorted, sortKey, sortDir, onSort }
}
