import { useState } from 'react'
import { Save, Send, Trash2, X } from 'lucide-react'
import {
  deleteDraft,
  MAIL_CATEGORIES,
  saveDraft,
  sendMail,
  type MailCategory,
  type Mailbox,
} from '../services/mailbox'
import { PeoplePicker } from './PeoplePicker'

export type ComposerDraft = {
  to: string[]
  cc?: string[]
  subject: string
  body: string
  category: MailCategory
  draftId?: string | null
}

/** Compose to app members: recipients come from the directory, a BCovered mailbox, or a public email. */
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
  const [cc, setCc] = useState<string[]>(initial.cc ?? [])
  const [showCc, setShowCc] = useState((initial.cc ?? []).length > 0)
  const [subject, setSubject] = useState(initial.subject)
  const [body, setBody] = useState(initial.body)
  const [category, setCategory] = useState<MailCategory>(initial.category)
  const [draftId, setDraftId] = useState<string | null>(initial.draftId ?? null)
  const [busy, setBusy] = useState<'send' | 'save' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const mail = () => ({ to, cc, subject, body, category, draftId })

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
        From <strong>{mailbox.address}</strong>
        {mailbox.publicAddress ? <> · Public mailbox <strong>{mailbox.publicAddress}</strong></> : null}
        {' '}· Mail stays in the app
      </p>

      <PeoplePicker
        variant="ava"
        label="To"
        selected={to}
        blocked={cc}
        onChange={setTo}
        hint="Search and tick more than one person. A comma starts the next search."
      />
      {showCc ? (
        <PeoplePicker variant="ava" label="CC" selected={cc} blocked={to} onChange={setCc} />
      ) : (
        <button type="button" className="ava-mail-chip" onClick={() => setShowCc(true)}>Add CC</button>
      )}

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
          disabled={busy !== null || (!subject.trim() && !body.trim() && to.length === 0 && cc.length === 0)}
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
