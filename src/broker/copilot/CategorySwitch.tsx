import { useState } from 'react'
import { FlaskConical, Radio } from 'lucide-react'
import { useCopilotHealth } from '@/copilot/api'
import { CATEGORY_HINT, CATEGORY_LABEL, dataCategory, useDataCategory, type DataCategory } from '@/lib/supabase/category'
import { lastDemoBrokerage } from '@/lib/supabase/demoBrokerage'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { useSwitchWorkspace } from '@/api/hooks'
import { cn } from '@/lib/utils'

/** Hard block — only when Production cannot be used at all. */
export function useProductionBlockReason(): string | null {
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  if (category === 'live') return null
  if (auth.status === 'unconfigured') return 'Production is not configured: this build has no Supabase connection.'
  if (auth.status === 'signing_in') return 'Checking your sign-in…'
  if (auth.status !== 'signed_in') return 'Production needs a brokerage staff sign-in.'
  return null
}

/** Soft notice from copilot health — does not disable the control. */
function useProductionHealthNote(): string | null {
  const category = useDataCategory()
  const { data: health } = useCopilotHealth()
  if (category === 'live') return null
  if (health && !health.live.available) return health.live.reason ?? 'Live records may be limited for this role.'
  return null
}

type Variant = 'light' | 'dark' | 'sidebar'

/** Demo / Production: every copilot job, search and record screen is scoped to the chosen category by the database. */
export function CategorySwitch({
  onChange,
  variant = 'light',
  className,
}: {
  onChange?: (next: DataCategory) => void
  variant?: Variant
  className?: string
}) {
  const category = useDataCategory()
  const productionBlock = useProductionBlockReason()
  const healthNote = useProductionHealthNote()
  const switcher = useSwitchWorkspace()
  const [blockNote, setBlockNote] = useState<string | null>(null)

  const choose = (next: DataCategory) => {
    if (next === category) return
    if (next === 'live' && productionBlock) {
      setBlockNote(productionBlock)
      return
    }
    setBlockNote(null)
    dataCategory.set(next)
    if (next === 'sample') {
      const last = lastDemoBrokerage.get()
      switcher.mutate(last.id)
    }
    onChange?.(next)
  }

  const dark = variant === 'dark' || variant === 'sidebar'
  const fullWidth = variant === 'sidebar'
  const item = (value: DataCategory, Icon: typeof Radio, blocked: string | null) => {
    const selected = category === value
    const isBlocked = Boolean(blocked)
    return (
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        aria-disabled={isBlocked}
        title={blocked ?? CATEGORY_HINT[value]}
        onClick={(e) => {
          // Keep the mobile drawer backdrop from treating this as an outside tap.
          e.stopPropagation()
          choose(value)
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className={cn(
          // Finger-sized targets — Production sits on the right edge of the rail.
          'flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition touch-manipulation',
          fullWidth && 'flex-1',
          isBlocked && 'opacity-50',
          selected
            ? value === 'live'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-amber-500 text-white shadow-sm'
            : dark
              ? 'text-navy-200 hover:text-white'
              : 'text-navy-600 hover:text-navy-900',
        )}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden /> {CATEGORY_LABEL[value]}
      </button>
    )
  }

  const note = blockNote ?? productionBlock ?? healthNote

  return (
    <div className={cn('flex flex-col gap-1', fullWidth && 'w-full', className)}>
      <div
        role="radiogroup"
        aria-label="Workspace mode"
        className={cn(
          'inline-flex gap-0.5 rounded-xl p-0.5',
          fullWidth && 'w-full',
          dark ? 'bg-white/10' : 'bg-navy-100/70',
        )}
      >
        {item('sample', FlaskConical, null)}
        {item('live', Radio, productionBlock)}
      </div>
      {note && (
        <span
          className={cn('text-[10px] leading-snug', dark ? 'text-amber-200' : 'text-amber-800')}
          role="status"
        >
          {note}
        </span>
      )}
    </div>
  )
}
