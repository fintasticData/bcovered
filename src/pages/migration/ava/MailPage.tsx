import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Copy, Inbox, Paperclip, PenSquare, Reply, Search, Sparkles } from 'lucide-react'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { avaWorkspaceStore } from './avaWorkspaceStore'
import { MailComposer, type ComposerDraft } from './components/MailComposer'
import {
  ensureMyMailbox,
  listAllMessages,
  MAIL_CATEGORIES,
  markRead,
  summarise,
  type MailCategory,
  type Mailbox,
  type MailMessage,
} from './services/mailbox'

type Filter = MailCategory | 'all' | 'unread'

const CATEGORY_LABEL: Record<MailCategory, string> = {
  quote: 'Quote',
  claim: 'Claim',
  endorsement: 'Endorsement',
  renewal: 'Renewal',
  general: 'General',
}

const BOXES: { id: 'inbox' | 'sent' | 'drafts'; label: string }[] = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'sent', label: 'Sent' },
  { id: 'drafts', label: 'Drafts' },
]

const EMPTY_DRAFT: ComposerDraft = { to: [], subject: '', body: '', category: 'general', draftId: null }

function when(iso: string) {
  const d = new Date(iso)
  const mins = Math.round((Date.now() - d.getTime()) / 60_000)
  if (mins < 60) return `${Math.max(mins, 1)}m`
  if (mins < 1440) return `${Math.round(mins / 60)}h`
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function quote(m: MailMessage) {
  const text = (m.body ?? m.snippet).split('\n').map((l) => `> ${l}`).join('\n')
  return `\n\nOn ${new Date(m.receivedAt).toLocaleString()}, ${m.fromName ?? m.fromAddress} wrote:\n${text}`
}

function mailTo(m: MailMessage) {
  if (m.meta.mail_to?.length) return m.meta.mail_to
  const cc = m.meta.cc ?? []
  return m.toAddresses.filter((a) => !cc.includes(a))
}

function recipientLine(m: MailMessage) {
  const to = mailTo(m)
  const cc = m.meta.cc ?? []
  return [`To ${to.join(', ') || '—'}`, cc.length ? `CC ${cc.join(', ')}` : ''].filter(Boolean).join(' · ')
}

/** Virtual inbox: provisioned address, Inbox / Sent / Drafts, member-only compose, Ava digest. */
export default function MailPage() {
  const auth = useSupabaseAuth()
  const [mailbox, setMailbox] = useState<Mailbox | null>(null)
  const [messages, setMessages] = useState<MailMessage[]>([])
  const [box, setBox] = useState<'inbox' | 'sent' | 'drafts'>('inbox')
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [composer, setComposer] = useState<ComposerDraft | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const mb = await ensureMyMailbox()
      setMailbox(mb)
      setMessages(await listAllMessages(mb))
    } catch (err) {
      setError((err as Error).message || 'Could not open your inbox.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setOpenId(null)
    setComposer(null)
    void load()
  }, [load, auth.status])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 3500)
    return () => window.clearTimeout(t)
  }, [notice])

  const canSend = mailbox?.source === 'database'
  const inbox = useMemo(() => messages.filter((m) => m.folder === 'inbox'), [messages])
  const summary = useMemo(() => summarise(messages), [messages])
  const boxCounts: Record<'inbox' | 'sent' | 'drafts', number> = {
    inbox: summary.unread,
    sent: messages.filter((m) => m.folder === 'sent').length,
    drafts: messages.filter((m) => m.folder === 'drafts').length,
  }
  const filterCounts = useMemo(() => {
    const c: Record<Filter, number> = { all: inbox.length, unread: summary.unread, quote: 0, claim: 0, endorsement: 0, renewal: 0, general: 0 }
    for (const m of inbox) c[m.category] += 1
    return c
  }, [inbox, summary.unread])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return messages.filter((m) => {
      if (m.folder !== box) return false
      if (box === 'inbox') {
        if (filter === 'unread' && m.read) return false
        if (filter !== 'all' && filter !== 'unread' && m.category !== filter) return false
      }
      if (!q) return true
      return [m.subject, m.snippet, m.fromName ?? '', m.fromAddress, ...m.toAddresses].some((s) => s.toLowerCase().includes(q))
    })
  }, [messages, box, filter, query])

  const open = messages.find((m) => m.id === openId) ?? null

  const openMessage = async (m: MailMessage) => {
    if (m.folder === 'drafts') {
      setComposer({
        to: mailTo(m),
        cc: m.meta.cc ?? [],
        subject: m.subject === '(no subject)' ? '' : m.subject,
        body: m.body ?? '',
        category: m.category,
        draftId: m.id,
      })
      return
    }
    setOpenId(m.id)
    if (m.read || !mailbox) return
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, read: true } : x)))
    await markRead(mailbox, m.id).catch(() => undefined)
  }

  const reply = (m: MailMessage) => {
    setOpenId(null)
    setComposer({
      to: [m.fromAddress],
      subject: m.subject.startsWith('Re: ') ? m.subject : `Re: ${m.subject}`,
      body: quote(m),
      category: m.category,
      draftId: null,
    })
  }

  const composerDone = (message: string) => {
    setComposer(null)
    setNotice(message)
    if (message.startsWith('Sent')) setBox('sent')
    else if (message.startsWith('Draft saved')) setBox('drafts')
    void load()
  }

  const copyAddress = async () => {
    if (!mailbox) return
    await navigator.clipboard?.writeText(mailbox.address).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All correspondence' },
    { id: 'unread', label: 'Unread' },
    ...MAIL_CATEGORIES,
  ]

  return (
    <div className="ava-mail mx-auto flex max-w-6xl flex-col gap-3">
      <div className="ava-work-intro rounded-2xl border border-navy-100/80 bg-white/80 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {!canSend && (
              <p className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">Sample inbox · guest preview</p>
            )}
            <h2 className="text-base font-semibold text-navy-900">My Mailboxes</h2>
          </div>
          {canSend && !composer ? (
            <button
              type="button"
              className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600"
              onClick={() => {
                setOpenId(null)
                setComposer(EMPTY_DRAFT)
              }}
            >
              <PenSquare className="mr-1 inline h-4 w-4" aria-hidden /> Compose
            </button>
          ) : null}
        </div>
        {mailbox && (
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-navy-700">
            <Inbox className="h-4 w-4 shrink-0" aria-hidden />
            <span className="ava-mail-address">{mailbox.address}</span>
            {mailbox.publicAddress && <span className="ava-mail-address">{mailbox.publicAddress}</span>}
            <button type="button" className="ava-mail-chip" onClick={() => void copyAddress()} aria-label="Copy inbox address">
              <Copy className="h-3.5 w-3.5" aria-hidden /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}
        {!canSend && mailbox && (
          <p className="mt-1 text-xs text-navy-500">
            <Link to="/sign-in?next=%2Fava%2Fmail" className="font-semibold text-brand-700 underline">
              Log in
            </Link>{' '}
            to get your own address and send mail to other app members.
          </p>
        )}
      </div>

      {notice && (
        <p className="ava-mail-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="alert">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={() => void load()}>
            Try again
          </button>
        </p>
      )}

      {!composer && (
        <div className="ava-mail-summary" role="status">
          <span className="ava-mail-summary-icon" aria-hidden>
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide">Ava</p>
            <p className="text-sm">{loading ? 'Reading your inbox…' : summary.text}</p>
          </div>
        </div>
      )}

      {composer && mailbox ? (
        <MailComposer key={composer.draftId ?? 'new'} mailbox={mailbox} initial={composer} onClose={() => setComposer(null)} onDone={composerDone} />
      ) : open ? (
        <article className="ava-mail-detail" aria-labelledby="ava-mail-subject">
          <button type="button" className="ava-mail-back" onClick={() => setOpenId(null)}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to {box}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('ava-mail-cat', `is-${open.category}`)}>{CATEGORY_LABEL[open.category]}</span>
            {open.meta.internal && <span className="ava-mail-chip">App member</span>}
            {open.meta.reference && <span className="ava-mail-chip">Ref {open.meta.reference}</span>}
            {open.meta.pending && <span className="ava-mail-chip">Pending reply</span>}
          </div>
          <h3 id="ava-mail-subject" className="mt-2 text-lg font-semibold text-navy-900">{open.subject}</h3>
          <p className="text-sm text-navy-600">
            {open.folder === 'sent' ? (
              recipientLine(open)
            ) : (
              <>
                {open.fromName ? <strong>{open.fromName}</strong> : null} &lt;{open.fromAddress}&gt;
                {` · ${recipientLine(open)}`}
              </>
            )}{' '}
            · {new Date(open.receivedAt).toLocaleString()}
          </p>
          <p className="ava-mail-body">{open.body ?? open.snippet}</p>
          {open.meta.attachments?.length ? (
            <ul className="ava-mail-attach">
              {open.meta.attachments.map((a) => (
                <li key={a}>
                  <Paperclip className="h-4 w-4" aria-hidden /> {a}
                </li>
              ))}
            </ul>
          ) : null}
          {open.meta.missing?.length ? <p className="ava-mail-missing">Still missing: {open.meta.missing.join(', ')}</p> : null}
          <div className="mt-4 grid gap-2 sm:flex">
            {canSend && open.folder === 'inbox' && open.meta.internal && (
              <button
                type="button"
                className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                onClick={() => reply(open)}
              >
                <Reply className="mr-1 inline h-4 w-4" aria-hidden /> Reply
              </button>
            )}
            <button
              type="button"
              className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm font-semibold text-navy-800 hover:border-brand-300"
              onClick={() => avaWorkspaceStore.queueComposer(`What should I do next about the ${CATEGORY_LABEL[open.category].toLowerCase()} email "${open.subject}"?`)}
            >
              Ask Ava about this
            </button>
          </div>
          <p className="mt-3 text-[11px] text-navy-500">
            {open.folder === 'inbox' && !open.meta.internal
              ? 'External sample message. Replies go to app members only for now.'
              : 'Mail is delivered between app members only. Email content is treated as untrusted and Ava never acts on it automatically.'}
          </p>
        </article>
      ) : (
        <div className="ava-mail-grid">
          <nav className="ava-mail-folders" aria-label="Mailbox folders">
            <div className="ava-mail-boxes" role="tablist" aria-label="Mail folders">
              {BOXES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  aria-selected={box === b.id}
                  className={cn('ava-mail-box', box === b.id && 'active')}
                  onClick={() => setBox(b.id)}
                >
                  {b.label}
                  {boxCounts[b.id] > 0 && <span className="ava-mail-count">{boxCounts[b.id]}</span>}
                </button>
              ))}
            </div>
            {box === 'inbox' &&
              filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={cn('ava-mail-folder', filter === f.id && 'active')}
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  <span>{f.label}</span>
                  <span className="ava-mail-count">{filterCounts[f.id]}</span>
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
              <p className="p-4 text-sm text-navy-500">
                {box === 'sent' ? 'Nothing sent yet.' : box === 'drafts' ? 'No drafts.' : 'No messages here.'}
              </p>
            ) : (
              <ul>
                {visible.map((m) => (
                  <li key={m.id}>
                    <button type="button" className={cn('ava-mail-row', box === 'inbox' && !m.read && 'is-unread')} onClick={() => void openMessage(m)}>
                      <span className="ava-mail-row-top">
                        <span className="truncate">
                          {box === 'inbox' ? m.fromName ?? m.fromAddress : recipientLine(m)}
                        </span>
                        <time dateTime={m.receivedAt}>{when(m.receivedAt)}</time>
                      </span>
                      <span className="ava-mail-row-subject">{box === 'drafts' ? `Draft · ${m.subject}` : m.subject}</span>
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
