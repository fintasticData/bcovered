import { Link, useLocation } from 'react-router-dom'
import { Bot, LayoutGrid } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Ava Chat (bare) ↔ Ava Work (full workspace). */
export function AvaModeSwitch({ className }: { className?: string }) {
  const { pathname } = useLocation()
  const chat = pathname === '/migration/ava' || pathname === '/migration/ava/'
  const work = pathname.startsWith('/migration/ava/desk')

  return (
    <div
      className={cn('inline-flex rounded-lg border border-navy-200 bg-navy-50/80 p-0.5', className)}
      role="tablist"
      aria-label="Ava mode"
    >
      <Link
        to="/migration/ava"
        role="tab"
        aria-selected={chat}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors',
          chat ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-600 hover:text-navy-900',
        )}
      >
        <Bot className="h-3.5 w-3.5" />
        Ava Chat
      </Link>
      <Link
        to="/migration/ava/desk"
        role="tab"
        aria-selected={work}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors',
          work ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-600 hover:text-navy-900',
        )}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        Ava Work
      </Link>
    </div>
  )
}
