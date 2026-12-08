import { AlertTriangle, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { stopVisualFor, type TrixStageDef, type TrixWorkItem } from './types'

/** One horizontal route line: check / outlined current / hollow upcoming / warning blocked. */
export function RouteStops({
  item,
  showLabels = false,
  selectedStageIndex,
  onStopClick,
  className,
  vertical = false,
}: {
  item: TrixWorkItem
  showLabels?: boolean
  /** Highlight a circle independently of the workflow current stop (inspection). */
  selectedStageIndex?: number | null
  onStopClick?: (stage: TrixStageDef, index: number) => void
  className?: string
  /** Full-width mobile detail: stack stops vertically. */
  vertical?: boolean
}) {
  if (vertical) {
    return (
      <ol className={cn('space-y-2', className)} aria-label={`Route for ${item.title}`}>
        {item.stages.map((stage, i) => {
          const visual = stopVisualFor(item, i)
          const selected = selectedStageIndex === i
          return (
            <li key={stage.id}>
              <button
                type="button"
                title={`${stage.label} (${visual})`}
                aria-label={`${stage.label}, ${visual}`}
                aria-current={selected ? 'step' : undefined}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition',
                  selected ? 'border-brand-500 bg-brand-50' : 'border-navy-800/10 bg-white hover:bg-mist',
                )}
                onClick={() => onStopClick?.(stage, i)}
              >
                <StopGlyph visual={visual} />
                <span className="font-medium text-navy-900">{stage.label}</span>
                <span className="ml-auto text-[10px] font-semibold tracking-wide text-navy-500 uppercase">
                  {visual}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    )
  }

  return (
    <div className={cn('min-w-[140px]', className)} role="list" aria-label={`Route for ${item.title}`}>
      <div className="relative flex items-center gap-0">
        {item.stages.map((stage, i) => {
          const visual = stopVisualFor(item, i)
          const isLast = i === item.stages.length - 1
          const selected = selectedStageIndex === i
          return (
            <div key={stage.id} className="relative flex flex-1 items-center" role="listitem">
              <button
                type="button"
                title={`${stage.label} (${visual})`}
                aria-label={`${stage.label}, ${visual}`}
                aria-current={selected ? 'step' : undefined}
                className={cn(
                  'relative z-[1] flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 bg-white transition',
                  visual === 'done' && 'border-brand-600 bg-brand-600 text-white',
                  visual === 'current' && 'border-brand-600 ring-2 ring-brand-200',
                  visual === 'upcoming' && 'border-navy-300',
                  visual === 'blocked' && 'border-rose-600',
                  selected && 'outline outline-2 outline-offset-2 outline-brand-500',
                )}
                onClick={(e) => {
                  e.stopPropagation()
                  onStopClick?.(stage, i)
                }}
              >
                <StopGlyph visual={visual} />
              </button>
              {!isLast ? (
                <div
                  className={cn('h-0.5 flex-1', i < item.currentStop ? 'bg-brand-600' : 'bg-navy-200')}
                  aria-hidden
                />
              ) : null}
            </div>
          )
        })}
      </div>
      {showLabels ? (
        <div className="mt-1 flex gap-0">
          {item.stages.map((stage) => (
            <span key={stage.id} className="flex-1 truncate text-[9px] font-medium text-navy-500">
              {stage.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function StopGlyph({ visual }: { visual: ReturnType<typeof stopVisualFor> }) {
  if (visual === 'done') return <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
  if (visual === 'blocked') return <AlertTriangle className="h-3 w-3 text-rose-600" aria-hidden />
  if (visual === 'current') return <span className="sr-only">Current</span>
  return <span className="h-1.5 w-1.5 rounded-full bg-navy-300" aria-hidden />
}

/** Compact journey dots for transaction-style rows. */
export function JourneyDots({
  done,
  total,
  current,
}: {
  done: number
  total: number
  current: number
}) {
  return (
    <div className="flex items-center gap-1" aria-label={`Journey ${current + 1} of ${total}`}>
      {Array.from({ length: total }).map((_, i) => {
        const complete = i < done
        const active = i === current
        return (
          <span
            key={i}
            className={cn(
              'h-2.5 w-2.5 rounded-full border',
              complete && 'border-emerald-600 bg-emerald-600',
              active && !complete && 'border-amber-500 bg-amber-400',
              !complete && !active && 'border-navy-300 bg-white',
            )}
          />
        )
      })}
    </div>
  )
}
