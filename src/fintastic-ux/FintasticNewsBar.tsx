import { Link } from 'react-router-dom'
import { Newspaper } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  FINTASTIC_CENTRE_LINKS,
  FINTASTIC_DEMO_LINKS,
  FINTASTIC_DRAWER_LINKS,
  type FintasticDemoLink,
} from './fintasticDemoLinks'

export { FINTASTIC_DEMO_LINKS, FINTASTIC_CENTRE_LINKS, FINTASTIC_DRAWER_LINKS }

const ALL_LINKS: FintasticDemoLink[] = [...FINTASTIC_CENTRE_LINKS, ...FINTASTIC_DRAWER_LINKS]

/** Thin stock-ticker style strip for customer/demo shells. */
export function FintasticNewsBar({ className }: { className?: string }) {
  const track = [...ALL_LINKS, ...ALL_LINKS]
  return (
    <div
      className={cn(
        'group relative flex h-7 max-h-7 shrink-0 items-stretch overflow-hidden border-b border-brand-950 bg-brand-900 text-[11px] leading-none text-brand-100',
        className,
      )}
      role="navigation"
      aria-label="Fintastic demos — scrolling what’s new"
    >
      <span className="z-10 flex shrink-0 items-center gap-1.5 bg-brand-900 px-2.5 font-semibold text-white shadow-[4px_0_12px_rgba(0,0,0,0.35)]">
        <Newspaper className="h-3 w-3 shrink-0 text-gold-300" aria-hidden />
        <span className="hidden sm:inline">What’s new</span>
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <ul className="ft-ticker-track items-center gap-x-0.5 py-1.5 pr-8 group-hover:[animation-play-state:paused]">
          {track.map((link, i) => (
            <li key={`${link.id}-${i}`} className="inline-flex items-center gap-1">
              <span className="text-brand-400/70" aria-hidden>
                ·
              </span>
              <Link
                to={link.to}
                className="rounded px-1.5 py-0.5 font-semibold text-gold-300 hover:bg-white/10 hover:text-gold-200"
                title={link.hint}
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li className="inline-flex items-center gap-1 pl-2">
            <span className="text-brand-400/70" aria-hidden>
              ·
            </span>
            <Link
              to="/updates#fintastic-drawers"
              className="rounded px-1.5 py-0.5 font-semibold text-brand-200 hover:bg-white/10 hover:text-white"
            >
              Details →
            </Link>
          </li>
        </ul>
      </div>
    </div>
  )
}
