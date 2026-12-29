import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Hero } from './components/site'
import { websiteDoc } from './content/assets'
import { EMAIL, isPhone } from './forms/validate'
import { requestPrivacyLookup, usePrivacyEmail, WebsiteError } from './lib/websiteApi'

const PAIA = [
  { file: 'paia-form-02-request-for-access-to-record.pdf', label: 'Form 02: Request for Access to Record [Regulation 7]' },
  { file: 'paia-form-03-outcome-of-request-and-fees.pdf', label: 'Form 03: Outcome of request and of fees payable [Regulation 8]' },
  { file: 'paia-form-04-internal-appeal-form.pdf', label: 'Form 04: Internal Appeal Form [Regulation 9]' },
]

function Lookup() {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [failure, setFailure] = useState('')
  const [sending, setSending] = useState(false)
  const [reference, setReference] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const done = useRef<HTMLHeadingElement>(null)
  const busy = useRef(false)

  useEffect(() => {
    if (reference) done.current?.focus()
  }, [reference])

  const check = (v: string) => (!v ? 'Enter your email or cell.' : EMAIL.test(v) || isPhone(v) ? '' : 'Enter an email address or a South African cell number.')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy.current) return
    const v = value.trim()
    const m = check(v)
    setError(m)
    if (m) return input.current?.focus()
    busy.current = true
    setSending(true)
    setFailure('')
    try {
      const res = await requestPrivacyLookup(v)
      if (!res?.ok) throw new Error('Not saved')
      setReference(res.reference)
    } catch (err) {
      setFailure(err instanceof WebsiteError ? err.message : 'We couldn’t log your request. Please try again.')
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  return (
    <div className="bc-card" style={{ marginTop: 24 }}>
      {reference ? (
        <div className="done" role="status">
          <h3 tabIndex={-1} ref={done}>
            We have your request
          </h3>
          <p>Our team will contact you to confirm your identity before sharing or changing any details.</p>
          <p className="hint">Reference: {reference}</p>
        </div>
      ) : (
        <form noValidate onSubmit={submit} aria-busy={sending}>
          <div className="stage">
            <h3 tabIndex={-1}>Look up your details</h3>
            <p>Use the email or cell number you gave us.</p>
            <div className="f">
              <label htmlFor="pi-lookup">Email or cell</label>
              <input
                ref={input}
                id="pi-lookup"
                name="pi-lookup"
                type="text"
                required
                maxLength={160}
                value={value}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'pi-lookup-err' : undefined}
                onChange={(e) => {
                  setValue(e.target.value)
                  if (error) setError(check(e.target.value.trim()))
                }}
              />
              {error && (
                <p className="bad" id="pi-lookup-err">
                  {error}
                </p>
              )}
            </div>
            {failure && (
              <p className="bad form-error" role="alert">
                {failure}
              </p>
            )}
            <div className="acts">
              <button className="bc-btn navy" type="submit" disabled={sending}>
                {sending ? 'Sending…' : 'Look up'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}

export default function MigrationPiPage() {
  const email = usePrivacyEmail()
  return (
    <>
      <Hero title="Personal Information" lead="You can view, edit and remove your consent." />
      <section className="band tight">
        <div className="wrap">
          <div className="prose">
            <h2 style={{ marginTop: 0 }}>Are we storing your personal information?</h2>
            <p>
              We value the personal data of all our website visitors. We adhere to all regulations and guarantee that none of your information will be used unlawfully or unethically. For full transparency, you can search your email or cell number below to see if we have stored your details. From there, you have the ability to view, edit and remove your consent if you wish.
            </p>
            <Lookup />
            <h2>Responsible Party</h2>
            <p>
              B-Covered (PTY) LTD
              <br />
              2nd floor
              <br />
              3 Dorethea Street,
              <br />
              Annlin
              <br />
              Pretoria
            </p>
            <p>
              Tel: <a href="tel:+27738183344">073 818 3344</a>
              <br />
              Email: {email ? <a href={`mailto:${email}`}>{email}</a> : 'to be added before launch'}
            </p>
            <h2>3rd Party Operators</h2>
            <p>We utilise the services of 3rd party software service providers to process your personal information. Please contact the Responsible Party for a list of these</p>
            <h2>Duration</h2>
            <p>
              We will remove your personal information after 365 days, unless you purchase from us, in which case we may need to keep your information for warranty and service purposes, or you consent to receive marketing communication
            </p>
            <h2>Overseas</h2>
            <p>At times we use overseas software service providers to process your information. These operators are contracted to abide by POPIA regulations.</p>
            <h2>Information Regulator</h2>
            <p>
              The Protection of Personal Information Act, 2013 (POPI Act) aims to promote the protection of personal information processed by public and private bodies by, among others, introducing certain conditions for the lawful processing of personal information to establish minimum requirements for the processing of such information. The Information Regulator (South Africa) is, among others, empowered to monitor and enforce compliance by public and private bodies with the provisions of the POPI Act.
            </p>
            <p>
              Physical address: JD House, 27 Stiemens Street, Braamfontein, Johannesburg, 2001
              <br />
              Postal address: Box 31533, Braamfontein, Johannesburg, 2017
              <br />
              Complaints: <a href="mailto:complaints.IR@justice.gov.za">complaints.IR@justice.gov.za</a>
              <br />
              General enquiries: <a href="mailto:inforeg@justice.gov.za">inforeg@justice.gov.za</a>
            </p>
            <h2>Promotion of Access to Information Act (PAIA)</h2>
            <ul className="links">
              {PAIA.map((d) => (
                <li key={d.file}>
                  <a href={websiteDoc(d.file)}>{d.label}</a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
