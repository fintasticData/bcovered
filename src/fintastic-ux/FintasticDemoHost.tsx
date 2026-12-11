import { Link, useNavigate } from 'react-router-dom'
import { Newspaper } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FINTASTIC_CENTRE_LINKS, FINTASTIC_DRAWER_LINKS, type FintasticDemoLink } from './fintasticDemoLinks'

/**
 * Surface split (do not mix):
 *
 * Centre-first Fintastic views — full main workspace, above/below the list when a
 * row is focused (SelectedItemHub, ChangeReview, ReferenceComparison, ActiveStep).
 * Open via navigation to the host page — never crush these into a right slide-out.
 *
 * Right-hand modes — record work drawer (complete), focused-item inspect (thin),
 * task form (create / edit / claim / quote). See fintastic-ux skill.
 */

const ALL_LINKS: FintasticDemoLink[] = [...FINTASTIC_CENTRE_LINKS, ...FINTASTIC_DRAWER_LINKS]

/** Thin stock-ticker style strip — one line, continuous scroll. */
export function FintasticDemoHost({ className }: { className?: string }) {
  const navigate = useNavigate()
  // Duplicate track for seamless loop.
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
        <span className="text-[9px] font-normal tracking-wide text-brand-300 uppercase">Live</span>
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <ul
          className="ft-ticker-track items-center gap-x-0.5 py-1.5 pr-8 group-hover:[animation-play-state:paused]"
        >
          {track.map((link, i) => (
            <li key={`${link.id}-${i}`} className="inline-flex items-center gap-1">
              <span className="text-brand-400/70" aria-hidden>
                ·
              </span>
              <button
                type="button"
                title={link.hint}
                className="cursor-pointer rounded px-1.5 py-0.5 font-semibold text-gold-300 hover:bg-white/10 hover:text-gold-200"
                onClick={() => navigate(link.to)}
              >
                {link.label}
              </button>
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
