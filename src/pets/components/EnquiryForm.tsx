import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { enquiryErrorMessage, splitName, submitWebsiteEnquiry, type WebsiteChannel } from '@/pages/migration/lib/submitEnquiry'
import { useMigrationSession } from '@/pages/migration/lib/useMigrationSession'
import { usePets } from '../PetsSession'
import { AreaField, Notice, TextField } from './ui'

type Props = {
  interest: string
  channel?: WebsiteChannel
  submitLabel?: string
  /** Extra context appended to the message. */
  context?: string
  messageLabel?: string
  children?: ReactNode
}

export function EnquiryForm({ interest, channel = 'call_back', submitLabel = 'Request a callback', context, messageLabel = 'How can we help?', children }: Props) {
  const { household } = usePets()
  const session = useMigrationSession()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const known = household?.customer
  useEffect(() => {
    if (known) {
      setName((v) => v || known.full_name)
      setPhone((v) => v || known.phone || '')
      setEmail((v) => v || known.email || '')
    } else if (session.status === 'signed_in') {
      if (session.me?.full_name) setName((v) => v || session.me!.full_name)
      if (session.email) setEmail((v) => v || session.email!)
    }
  }, [known, session.status, session.me, session.email])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!phone.trim() && !email.trim()) return setError('Add a phone number or email address so we can reach you.')
    if (!consent) return setError('Please agree to be contacted.')
    setBusy(true)
    setError(null)
    try {
      const body = [context, message].filter(Boolean).join('\n')
      const res = await submitWebsiteEnquiry({ ...splitName(name), phone, email, interest, message: body, consent, channel, category: 'live' })
      setDone(res.reference)
    } catch (err) {
      setError(enquiryErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (done)
    return (
      <Notice tone="success">
        <strong>Thank you. We have your request.</strong>
        <br />
        Your reference is {done}. A B-Covered broker will be in touch.
      </Notice>
    )

  return (
    <form className="mig-form" onSubmit={submit}>
      {children}
      <div className="pets-grid2">
        <TextField wide label="Full name" value={name} onChange={setName} required autoComplete="name" />
        <TextField label="Phone" type="tel" value={phone} onChange={setPhone} autoComplete="tel" />
        <TextField label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <AreaField label={messageLabel} value={message} onChange={setMessage} />
      </div>
      <label className="mig-checkrow">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>I agree that B-Covered may contact me about this request.</span>
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      <div>
        <button className="mig-btn mig-btn-navy" disabled={busy}>{busy ? 'Sending…' : submitLabel}</button>
      </div>
    </form>
  )
}
