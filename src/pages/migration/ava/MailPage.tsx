import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Copy, Inbox, Paperclip, Search, Sparkles } from 'lucide-react'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { avaWorkspaceStore } from './avaWorkspaceStore'
import {
  ensureMyMailbox,
  listMessages,
  MAIL_CATEGORIES,
  markRead,
  summarise,
  type MailCategory,
  type Mailbox,
  type MailMessage,
} from './services/mailbox'

type Folder = MailCategory | 'all' | 'unread'

const CATEGORY_LABEL: Record<MailCategory, string> = {
  quote: 'Quote',
  claim: 'Claim',
  endorsement: 'Endorsement',
  renewal: 'Renewal',
  general: 'General',
}

function when(iso: string) {
  const d = new Date(iso)
  const mins = Math.round((Date.now() - d.getTime()) / 60_000)
  if (mins < 60) return `${Math.max(mins, 1)}m`
  if (mins < 1440) return `${Math.round(mins / 60)}h`
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** Virtual inbox (read-only): provisioned address, folders by category, Ava digest, message detail. */
export default function MailPage() {
  const auth = useSupabaseAuth()
  const [mailbox, setMailbox] = useState<Mailbox | null>(null)
  const [messages, setMessages] = useState<MailMessage[]>([])
  const [folder, setFolder] = useState<Folder>('all')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const mb = await ensureMyMailbox()
      setMailbox(mb)
      setMessages(await listMessages(mb))
    } catch (err) {
      setError((err as Error).message || 'Could not open your inbox.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setOpenId(null)
    void load()
  }, [load, auth.status])

  const summary = useMemo(() => summarise(messages), [messages])
  const counts = useMemo(() => {
    const c: Record<Folder, number> = { all: messages.length, unread: summary.unread, quote: 0, claim: 0, endorsement: 0, renewal: 0, general: 0 }
    for (const m of messages) c[m.category] += 1
    return c
  }, [messages, summary.unread])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return messages.filter((m) => {
      if (folder === 'unread' && m.read) return false
      if (folder !== 'all' && folder !== 'unread' && m.category !== folder) return false
      if (!q) return true
      return [m.subject, m.snippet, m.fromName ?? '', m.fromAddress].some((s) => s.toLowerCase().includes(q))
    })
  }, [messages, folder, query])

  const open = messages.find((m) => m.id === openId) ?? null

  const openMessage = async (m: MailMessage) => {
    setOpenId(m.id)
    if (m.read || !mailbox) return
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, read: true } : x)))
    await markRead(mailbox, m.id).catch(() => undefined)
  }

  const copyAddress = async () => {
    if (!mailbox) return
    await navigator.clipboard?.writeText(mailbox.address).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  const folders: { id: Folder; label: string }[] = [
    { id: 'all', label: 'All correspondence' },
    { id: 'unread', label: 'Unread' },
    ...MAIL_CATEGORIES,
  ]

  return (
    <div className="ava-mail mx-auto flex max-w-6xl flex-col gap-3">
      <div className="ava-work-intro rounded-2xl border border-navy-100/80 bg-white/80 px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">
          {mailbox?.source === 'database' ? 'Your virtual inbox' : 'Sample inbox · guest preview'}
        </p>
        <h2 className="text-base font-semibold text-navy-900">My Mailboxes</h2>
        {mailbox && (
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-navy-700">
            <Inbox className="h-4 w-4 shrink-0" aria-hidden />
            <span className="ava-mail-address">{mailbox.address}</span>
            <button type="button" className="ava-mail-chip" onClick={() => void copyAddress()} aria-label="Copy inbox address">
              <Copy className="h-3.5 w-3.5" aria-hidden /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}
        {mailbox?.source === 'sample' && (
          <p className="mt-1 text-xs text-navy-500">
            <Link to="/migration/sign-in?next=%2Fmigration%2Fava%2Fmail" className="font-semibold text-brand-700 underline">
              Log in
            </Link>{' '}
            to get your own inbox address.
          </p>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="alert">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={() => void load()}>
            Try again
          </button>
        </p>
      )}

      <div className="ava-mail-summary" role="status">
        <span className="ava-mail-summary-icon" aria-hidden>
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide">Ava</p>
          <p className="text-sm">{loading ? 'Reading your inbox…' : summary.text}</p>
        </div>
      </div>

      {open ? (
        <article className="ava-mail-detail" aria-labelledby="ava-mail-subject">
          <button type="button" className="ava-mail-back" onClick={() => setOpenId(null)}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to inbox
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('ava-mail-cat', `is-${open.category}`)}>{CATEGORY_LABEL[open.category]}</span>
            {open.meta.reference && <span className="ava-mail-chip">Ref {open.meta.reference}</span>}
            {open.meta.pending && <span className="ava-mail-chip">Pending reply</span>}
          </div>
          <h3 id="ava-mail-subject" className="mt-2 text-lg font-semibold text-navy-900">{open.subject}</h3>
          <p className="text-sm text-navy-600">
            {open.fromName ? <strong>{open.fromName}</strong> : null} &lt;{open.fromAddress}&gt; ·{' '}
            {new Date(open.receivedAt).toLocaleString()}
          </p>
          <p className="ava-mail-body">{open.snippet}</p>
          {open.meta.attachments?.length ? (
            <ul className="ava-mail-attach">
              {open.meta.attachments.map((a) => (
                <li key={a}>
                  <Paperclip className="h-4 w-4" aria-hidden /> {a}
                </li>
              ))}
            </ul>
          ) : null}
          {open.meta.missing?.length ? (
            <p className="ava-mail-missing">Still missing: {open.meta.missing.join(', ')}</p>
          ) : null}
          <div className="mt-4 grid gap-2 sm:flex">
            <button
              type="button"
              className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600"
              onClick={() => avaWorkspaceStore.queueComposer(`What should I do next about the ${CATEGORY_LABEL[open.category].toLowerCase()} email "${open.subject}"?`)}
            >
              Ask Ava about this
            </button>
            <Link
              to="/migration/ava/desk"
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-center text-sm font-semibold text-navy-800 hover:border-brand-300"
            >
              Back to Ava Work
            </Link>
          </div>
          <p className="mt-3 text-[11px] text-navy-500">
            Read-only inbox. Replies and sending are not switched on yet. Email content is treated as untrusted and Ava never acts on it automatically.
          </p>
        </article>
      ) : (
        <div className="ava-mail-grid">
          <nav className="ava-mail-folders" aria-label="Mailbox folders">
            {folders.map((f) => (
              <button
                key={f.id}
                type="button"
                className={cn('ava-mail-folder', folder === f.id && 'active')}
                aria-pressed={folder === f.id}
                onClick={() => setFolder(f.id)}
              >
                <span>{f.label}</span>
                <span className="ava-mail-count">{counts[f.id]}</span>
              </button>
            ))}
          </nav>

          <section className="ava-mail-list" aria-label="Messages">
            <label className="ava-mail-search">
              <Search className="h-4 w-4" aria-hidden />
              <input
                type="search"
                placeholder="Search communications"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search communications"
              />
            </label>
            {loading ? (
              <p className="p-4 text-sm text-navy-500">Loading…</p>
            ) : visible.length === 0 ? (
              <p className="p-4 text-sm text-navy-500">No messages here.</p>
            ) : (
              <ul>
                {visible.map((m) => (
                  <li key={m.id}>
                    <button type="button" className={cn('ava-mail-row', !m.read && 'is-unread')} onClick={() => void openMessage(m)}>
                      <span className="ava-mail-row-top">
                        <span className="truncate">{m.fromName ?? m.fromAddress}</span>
                        <time dateTime={m.receivedAt}>{when(m.receivedAt)}</time>
                      </span>
                      <span className="ava-mail-row-subject">{m.subject}</span>
                      <span className="ava-mail-row-bottom">
                        <span className={cn('ava-mail-cat', `is-${m.category}`)}>{CATEGORY_LABEL[m.category]}</span>
                        <span className="truncate">{m.snippet}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
