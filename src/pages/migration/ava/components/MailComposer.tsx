import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Save, Send, Trash2, X } from 'lucide-react'
import {
  deleteDraft,
  isMemberAddress,
  MAIL_CATEGORIES,
  saveDraft,
  searchMembers,
  sendMail,
  type MailCategory,
  type Mailbox,
  type MemberAddress,
} from '../services/mailbox'

export type ComposerDraft = {
  to: string[]
  subject: string
  body: string
  category: MailCategory
  draftId?: string | null
}

/** Compose to app members only: recipients come from the member directory or a member address. */
export function MailComposer({
  mailbox,
  initial,
  onClose,
  onDone,
}: {
  mailbox: Mailbox
  initial: ComposerDraft
  onClose: () => void
  onDone: (notice: string) => void
}) {
  const [to, setTo] = useState<string[]>(initial.to)
  const [subject, setSubject] = useState(initial.subject)
  const [body, setBody] = useState(initial.body)
  const [category, setCategory] = useState<MailCategory>(initial.category)
  const [draftId, setDraftId] = useState<string | null>(initial.draftId ?? null)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<MemberAddress[]>([])
  const [busy, setBusy] = useState<'send' | 'save' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setMatches([])
      return
    }
    const t = window.setTimeout(() => {
      void searchMembers(q)
        .then((rows) => setMatches(rows.filter((r) => !to.includes(r.address))))
        .catch(() => setMatches([]))
    }, 200)
    return () => window.clearTimeout(t)
  }, [query, to])

  const addRecipient = (address: string) => {
    const a = address.trim().toLowerCase()
    if (!a) return
    if (!isMemberAddress(a)) {
      setHint('Only app members can receive mail for now. Pick someone from the list.')
      return
    }
    setHint(null)
    setTo((prev) => (prev.includes(a) ? prev : [...prev, a].slice(0, 10)))
    setQuery('')
    setMatches([])
    inputRef.current?.focus()
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') {
      if (!query.trim()) return
      e.preventDefault()
      if (matches[0]) addRecipient(matches[0].address)
      else addRecipient(query)
    } else if (e.key === 'Backspace' && !query && to.length) {
      setTo((prev) => prev.slice(0, -1))
    }
  }

  const mail = () => ({ to, subject, body, category, draftId })

  const save = async () => {
    setBusy('save')
    setError(null)
    try {
      const id = await saveDraft(mailbox, mail())
      setDraftId(id)
      onDone('Draft saved.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const send = async () => {
    setBusy('send')
    setError(null)
    try {
      const out = await sendMail(mailbox, mail())
      onDone(`Sent to ${out.delivered} ${out.delivered === 1 ? 'member' : 'members'}.`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const discard = async () => {
    if (!draftId) return onClose()
    setBusy('delete')
    try {
      await deleteDraft(mailbox, draftId)
      onDone('Draft deleted.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="ava-mail-compose" role="dialog" aria-label={draftId ? 'Edit draft' : 'New message'}>
      <div className="ava-mail-compose-head">
        <h3 className="text-base font-semibold text-navy-900">{draftId ? 'Edit draft' : 'New message'}</h3>
        <button type="button" className="ava-acct-close" aria-label="Close composer" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="ava-mail-compose-note">
        From <strong>{mailbox.address}</strong> · App members only for now
      </p>

      <label className="ava-mail-field-label" htmlFor="mail-to">To</label>
      <div className="ava-mail-to" onClick={() => inputRef.current?.focus()}>
        {to.map((a) => (
          <span key={a} className="ava-mail-chip">
            {a}
            <button type="button" aria-label={`Remove ${a}`} onClick={() => setTo((prev) => prev.filter((x) => x !== a))}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id="mail-to"
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKey}
          placeholder={to.length ? '' : 'Type a member name'}
          autoComplete="off"
          aria-autocomplete="list"
          aria-controls="mail-to-list"
        />
      </div>
      {matches.length > 0 && (
        <ul id="mail-to-list" className="ava-mail-matches" role="listbox">
          {matches.map((m) => (
            <li key={m.address}>
              <button type="button" role="option" aria-selected={false} onClick={() => addRecipient(m.address)}>
                <strong>{m.displayName}</strong>
                <span>{m.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && matches.length === 0 && !isMemberAddress(query) && (
        <p className="ava-mail-hint">No app member matches “{query.trim()}”.</p>
      )}
      {hint && <p className="ava-mail-hint">{hint}</p>}

      <div className="ava-mail-compose-row">
        <div className="min-w-0 flex-1">
          <label className="ava-mail-field-label" htmlFor="mail-subject">Subject</label>
          <input id="mail-subject" className="ava-mail-input" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
        </div>
        <div>
          <label className="ava-mail-field-label" htmlFor="mail-category">Type</label>
          <select id="mail-category" className="ava-mail-input" value={category} onChange={(e) => setCategory(e.target.value as MailCategory)}>
            {MAIL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label.replace(/s$/, '')}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="ava-mail-field-label" htmlFor="mail-body">Message</label>
      <textarea id="mail-body" className="ava-mail-input" rows={7} maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} />

      {error && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="alert">
          {error}
        </p>
      )}

      <div className="ava-mail-compose-actions">
        <button
          type="button"
          className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
          disabled={busy !== null || to.length === 0 || !subject.trim() || !body.trim()}
          onClick={() => void send()}
        >
          <Send className="mr-1 inline h-4 w-4" aria-hidden /> {busy === 'send' ? 'Sending…' : 'Send'}
        </button>
        <button
          type="button"
          className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm font-semibold text-navy-800 hover:border-brand-300 disabled:opacity-60"
          disabled={busy !== null || (!subject.trim() && !body.trim() && to.length === 0)}
          onClick={() => void save()}
        >
          <Save className="mr-1 inline h-4 w-4" aria-hidden /> {busy === 'save' ? 'Saving…' : 'Save draft'}
        </button>
        <button
          type="button"
          className="rounded-lg px-3 py-2 text-sm font-semibold text-navy-600 hover:text-navy-900 disabled:opacity-60"
          disabled={busy !== null}
          onClick={() => void discard()}
        >
          <Trash2 className="mr-1 inline h-4 w-4" aria-hidden /> {draftId ? 'Delete draft' : 'Discard'}
        </button>
      </div>
    </section>
  )
}
