import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ACCOUNT, SYSTEMS } from '@/lib/routes'
import { Hero } from '../components/site'
import { MAIL_CATEGORIES, type MailCategory } from '../ava/services/mailbox'
import { ensureDeskMailbox, listDeskMessages, openDeskMessage, sendDeskMail } from '../profile/profileApi'
import './admin.css'

type DeskRow = {
  id: string
  folder: string | null
  from_address: string
  from_name: string | null
  to_addresses: string[] | null
  subject: string | null
  snippet: string | null
  body: string | null
  category: MailCategory | null
  thread_id: string | null
  received_at: string
  read_at: string | null
  meta: Record<string, unknown> | null
}

export default function DeskMailPage() {
  const [mailboxId, setMailboxId] = useState<string | null>(null)
  const [rows, setRows] = useState<DeskRow[]>([])
  const [folder, setFolder] = useState<'inbox' | 'sent'>('inbox')
  const [open, setOpen] = useState<DeskRow | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [compose, setCompose] = useState(false)
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState<MailCategory>('general')

  const reload = async (id: string) => {
    setRows(await listDeskMessages(id) as DeskRow[])
  }

  useEffect(() => {
    ensureDeskMailbox()
      .then(async (mb) => {
        setMailboxId(mb.id)
        await reload(mb.id)
      })
      .catch((err: Error) => setError(err.message))
  }, [])

  const visible = useMemo(() => rows.filter((r) => (r.folder ?? 'inbox') === folder), [rows, folder])

  const openRow = async (row: DeskRow) => {
    try {
      const full = await openDeskMessage(row.id) as DeskRow
      setOpen({ ...row, ...full, body: (full.body as string) ?? row.body })
      setRows((all) => all.map((r) => (r.id === row.id ? { ...r, read_at: new Date().toISOString() } : r)))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      const recipients = to.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean)
      const result = await sendDeskMail(recipients, subject, body, category, open?.thread_id)
      setNotice(result.delivered ? `Sent to ${result.delivered} member inbox${result.delivered === 1 ? '' : 'es'}.` : 'Saved on the desk thread. That person has no member inbox yet.')
      setCompose(false)
      setTo('')
      setSubject('')
      setBody('')
      if (mailboxId) await reload(mailboxId)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const reply = () => {
    if (!open) return
    setCompose(true)
    setTo(open.from_address === 'desk@mail.bcovered.co.za' ? (open.to_addresses?.[0] ?? '') : open.from_address)
    setSubject(open.subject?.startsWith('Re:') ? open.subject : `Re: ${open.subject ?? ''}`)
    setBody('')
  }

  return (
    <>
      <Hero title="Desk mail" lead="Work mail for website submissions, quotes, documents and privacy. Personal member mail stays in Ava Mail." />
      <section className="band tight">
        <div className="wrap">
          <div className="wa-tabs" role="tablist">
            <button type="button" aria-selected={folder === 'inbox'} onClick={() => setFolder('inbox')}>Inbox</button>
            <button type="button" aria-selected={folder === 'sent'} onClick={() => setFolder('sent')}>Sent</button>
            <button type="button" className="bc-btn navy" onClick={() => { setCompose(true); setOpen(null) }}>Compose</button>
            <Link className="bc-btn line" to={SYSTEMS}>Systems</Link>
            <Link className="bc-btn line" to={`${ACCOUNT}/profile-ops`}>Profile records</Link>
            <Link className="bc-btn line" to={`${ACCOUNT}/community`}>Community</Link>
          </div>
          {error && <p className="bad" role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <div className="wa-grid">
            <div className="wa-card">
              <ul className="wa-list">
                {visible.map((row) => (
                  <li key={row.id}>
                    <button type="button" aria-current={open?.id === row.id} onClick={() => void openRow(row)}>
                      <strong>{row.subject ?? '(no subject)'}</strong>
                      <span className="wa-meta">{row.from_name || row.from_address} · {new Date(row.received_at).toLocaleString('en-GB')}</span>
                      {!row.read_at && folder === 'inbox' && <span className="wa-pill is-new">Unread</span>}
                    </button>
                  </li>
                ))}
                {!visible.length && <li className="wa-meta">No messages in this folder.</li>}
              </ul>
            </div>
            <div className="wa-card">
              {compose ? (
                <form className="wa-form" onSubmit={(e) => void send(e)}>
                  <h2>Send from the desk</h2>
                  <label className="field-label" htmlFor="desk-to">To member address</label>
                  <input id="desk-to" className="field" value={to} onChange={(e) => setTo(e.target.value)} required />
                  <label className="field-label" htmlFor="desk-subject">Subject</label>
                  <input id="desk-subject" className="field" value={subject} onChange={(e) => setSubject(e.target.value)} required />
                  <label className="field-label" htmlFor="desk-cat">Category</label>
                  <select id="desk-cat" className="field" value={category} onChange={(e) => setCategory(e.target.value as MailCategory)}>
                    {MAIL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                  <label className="field-label" htmlFor="desk-body">Message</label>
                  <textarea id="desk-body" className="field" rows={8} value={body} onChange={(e) => setBody(e.target.value)} required />
                  <div className="wa-row">
                    <button className="bc-btn navy" type="submit">Send</button>
                    <button className="bc-btn line" type="button" onClick={() => setCompose(false)}>Cancel</button>
                  </div>
                </form>
              ) : open ? (
                <>
                  <h2>{open.subject}</h2>
                  <p className="wa-meta">{open.from_name || open.from_address}</p>
                  <p style={{ whiteSpace: 'pre-wrap' }}>{open.body || open.snippet}</p>
                  <button type="button" className="bc-btn navy" onClick={reply}>Reply</button>
                </>
              ) : (
                <p>Choose a message to read it. Opening a message is recorded without the body.</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
