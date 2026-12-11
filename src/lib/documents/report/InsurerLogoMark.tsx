import { useState } from 'react'
import { cn } from '@/lib/utils'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => w && !['Demo', 'Insurer', 'Personal'].includes(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

/** Prefer QE insurerImage; fall back to initials when missing or broken. */
export function InsurerLogoMark({
  name,
  imageUrl,
  className,
  size = 'md',
}: {
  name: string
  imageUrl?: string | null
  className?: string
  size?: 'sm' | 'md' | 'lg' | 'hero'
}) {
  const [failed, setFailed] = useState(false)
  const src = imageUrl?.trim()
  const dim =
    size === 'hero' ? 'h-16 w-28' : size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'

  if (src && !failed) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-navy-800/10',
          dim,
          className,
        )}
      >
        <img
          src={src}
          alt=""
          className="insurer-mark-img max-h-full max-w-full object-contain p-1"
          onError={() => setFailed(true)}
        />
      </span>
    )
  }

  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-lg bg-[var(--brand-primary,#243665)] text-xs font-bold text-white',
        dim,
        size === 'hero' && 'text-sm',
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
