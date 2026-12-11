import { useMemo, useState } from 'react'
import { ExternalLink, Newspaper, Radar, Sparkles, Target } from 'lucide-react'
import { cn, formatDateTime } from '@/lib/utils'

type FeedKind = 'all' | 'signal' | 'citation' | 'opportunity'

type FeedItem = {
  id: string
  kind: 'signal' | 'citation' | 'opportunity'
  title: string
  body: string
  at: string | null
  url: string | null
  meta: string
  score: number | null
  count?: number
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url.slice(0, 40)
  }
}

function firstUrl(...parts: Array<unknown>) {
  for (const part of parts) {
    if (typeof part === 'string') {
      const m = part.match(/https?:\/\/[^\s)>"']+/i)
      if (m) return m[0].replace(/[.,;]+$/, '')
    }
  }
  return null
}

function toMs(iso: string | null) {
  if (!iso) return 0
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : 0
}

function LinkPreview({ url, title }: { url: string; title: string }) {
  const host = hostLabel(url)
  const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
  const shot = `https://s0.wp.com/mshots/v1/${encodeURIComponent(url)}?w=480`
  const [shotOk, setShotOk] = useState(true)
  const [favOk, setFavOk] = useState(true)

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group mt-2 flex overflow-hidden rounded-lg border border-navy-100 bg-navy-50/40 transition hover:border-brand-300 hover:bg-brand-50/40"
    >
      <div className="relative h-20 w-28 shrink-0 overflow-hidden bg-navy-100 sm:h-24 sm:w-36">
        {shotOk ? (
          <img
            src={shot}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
            onError={() => setShotOk(false)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-navy-700 to-navy-900 px-2 text-center">
            {favOk ? (
              <img src={favicon} alt="" className="h-8 w-8 rounded" onError={() => setFavOk(false)} />
            ) : (
              <span className="text-lg font-semibold text-brand-300">{host.slice(0, 1).toUpperCase()}</span>
            )}
            <span className="truncate text-[10px] text-white/80">{host}</span>
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 px-2.5 py-2">
        <p className="line-clamp-2 text-xs font-semibold leading-snug text-navy-900 group-hover:text-brand-900">
          {title || host}
        </p>
        <p className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[11px] font-medium text-brand-800">
          {favOk && <img src={favicon} alt="" className="h-3.5 w-3.5 rounded-sm" onError={() => setFavOk(false)} />}
          <span className="truncate">{host}</span>
          <ExternalLink className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
        </p>
        <p className="mt-0.5 line-clamp-1 text-[10px] text-navy-500">{url}</p>
      </div>
    </a>
  )
}

function KindBadge({ kind }: { kind: FeedItem['kind'] }) {
  const map = {
    signal: { label: 'Signal', icon: Radar, className: 'bg-business-50 text-business-800' },
    citation: { label: 'Source', icon: Newspaper, className: 'bg-brand-50 text-brand-900' },
    opportunity: { label: 'Opportunity', icon: Target, className: 'bg-amber-50 text-amber-900' },
  } as const
  const m = map[kind]
  const Icon = m.icon
  return (
    <span className={cn('inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold', m.className)}>
      <Icon className="h-3 w-3" aria-hidden />
      {m.label}
    </span>
  )
}

function FeedCard({ item, expanded, onToggle }: { item: FeedItem; expanded: boolean; onToggle: () => void }) {
  const long = item.body.length > 180
  return (
    <article className="rounded-xl border border-navy-100 bg-white p-3 shadow-[0_1px_0_rgba(36,54,101,0.04)] sm:p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <KindBadge kind={item.kind} />
            {item.count && item.count > 1 ? (
              <span className="text-[10px] text-navy-500">×{item.count} similar</span>
            ) : null}
            {item.score != null && (
              <span className="rounded bg-navy-50 px-1.5 py-0.5 text-[10px] font-semibold text-navy-700">
                {item.score.toFixed(2)}
              </span>
            )}
          </div>
          <h3 className="text-sm font-semibold leading-snug text-navy-950 sm:text-[15px]">{item.title}</h3>
          <p className="text-[10px] text-navy-500 sm:text-[11px]">
            {formatDateTime(item.at)}
            {item.meta ? ` · ${item.meta}` : ''}
          </p>
        </div>
      </div>

      {item.body ? (
        <div className="mt-2">
          <p className={cn('text-xs leading-relaxed text-navy-700 sm:text-[13px]', !expanded && 'line-clamp-3')}>
            {item.body}
          </p>
          {long && (
            <button
              type="button"
              className="mt-1 text-[11px] font-semibold text-brand-800 hover:underline"
              onClick={onToggle}
            >
              {expanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
      ) : null}

      {item.url ? <LinkPreview url={item.url} title={item.title} /> : null}
    </article>
  )
}

/** Chronological news / research thread with link previews (favicon + page snapshot). */
export function IntelligenceNewsCards({
  signals,
  evidence,
  opportunities,
}: {
  signals: Array<Record<string, unknown> & { _count?: number }>
  evidence: Array<Record<string, unknown>>
  opportunities: Array<Record<string, unknown> & { _count?: number }>
}) {
  const [filter, setFilter] = useState<FeedKind>('all')
  const [expandedIds, setExpandedIds] = useState<string[]>([])

  const evidenceById = useMemo(() => {
    const map = new Map<string, Record<string, unknown>>()
    for (const e of evidence) map.set(String(e.id), e)
    return map
  }, [evidence])

  const feed = useMemo(() => {
    const items: FeedItem[] = []

    for (const s of signals) {
      const evidenceIds = Array.isArray(s.evidence_ids) ? (s.evidence_ids as unknown[]) : []
      const linked = evidenceIds.map((id) => evidenceById.get(String(id))).find(Boolean)
      const url =
        (linked?.url != null ? String(linked.url) : null) ||
        firstUrl(s.summary, s.title, (s as { source_url?: unknown }).source_url)
      items.push({
        id: `signal:${String(s.id)}`,
        kind: 'signal',
        title: String(s.title ?? 'Market signal'),
        body: String(s.summary ?? ''),
        at: s.detected_at != null ? String(s.detected_at) : null,
        url,
        meta: [s.signal_type, s.region, s.industry].filter(Boolean).map(String).join(' · '),
        score: s.strength != null ? Number(s.strength) : null,
        count: s._count,
      })
    }

    for (const e of evidence) {
      const url = e.url != null ? String(e.url) : firstUrl(e.excerpt, e.title)
      items.push({
        id: `citation:${String(e.id)}`,
        kind: 'citation',
        title: String(e.title ?? 'Cited source'),
        body: String(e.excerpt ?? ''),
        at: e.retrieved_at != null ? String(e.retrieved_at) : e.created_at != null ? String(e.created_at) : null,
        url,
        meta: url ? hostLabel(url) : 'citation',
        score: e.reliability != null ? Number(e.reliability) : null,
      })
    }

    for (const o of opportunities) {
      const url = firstUrl(o.summary, o.title)
      items.push({
        id: `opportunity:${String(o.id)}`,
        kind: 'opportunity',
        title: String(o.title ?? 'Opportunity'),
        body: String(o.summary ?? ''),
        at: o.created_at != null ? String(o.created_at) : o.updated_at != null ? String(o.updated_at) : null,
        url,
        meta: [o.strategy_key, Array.isArray(o.target_regions) ? (o.target_regions as string[]).slice(0, 2).join(', ') : null]
          .filter(Boolean)
          .map(String)
          .join(' · '),
        score: null,
        count: o._count,
      })
    }

    items.sort((a, b) => toMs(b.at) - toMs(a.at))
    return items
  }, [signals, evidence, opportunities, evidenceById])

  const filtered = filter === 'all' ? feed : feed.filter((i) => i.kind === filter)
  const counts = {
    all: feed.length,
    signal: feed.filter((i) => i.kind === 'signal').length,
    citation: feed.filter((i) => i.kind === 'citation').length,
    opportunity: feed.filter((i) => i.kind === 'opportunity').length,
  }

  const chips: Array<{ id: FeedKind; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'signal', label: 'Signals' },
    { id: 'citation', label: 'Sources' },
    { id: 'opportunity', label: 'Opportunities' },
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-800">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-navy-900">Research thread</h2>
            <p className="text-[11px] text-navy-600 sm:text-xs">
              Live fal citations and market signals — open a source card for the full page preview.
            </p>
          </div>
        </div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
                filter === c.id ? 'bg-navy-800 text-white' : 'bg-navy-50 text-navy-700 hover:bg-navy-100',
              )}
              aria-pressed={filter === c.id}
            >
              {c.label}
              <span className="ml-1 opacity-70">{counts[c.id]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <div className="absolute top-2 bottom-2 left-[15px] hidden w-px bg-navy-100 sm:block" aria-hidden />
        <ul className="space-y-2.5 sm:space-y-3">
          {filtered.slice(0, 40).map((item) => {
            const expanded = expandedIds.includes(item.id)
            return (
              <li key={item.id} className="relative sm:pl-8">
                <span
                  className="absolute top-4 left-0 hidden h-3 w-3 rounded-full border-2 border-white bg-brand-500 shadow-sm sm:block"
                  aria-hidden
                />
                <FeedCard
                  item={item}
                  expanded={expanded}
                  onToggle={() =>
                    setExpandedIds((prev) => (expanded ? prev.filter((id) => id !== item.id) : [...prev, item.id]))
                  }
                />
              </li>
            )
          })}
          {!filtered.length && (
            <li className="rounded-xl border border-dashed border-navy-200 bg-white px-4 py-10 text-center text-sm text-navy-600">
              No research items yet — run Fleet Hunter to populate this thread.
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
