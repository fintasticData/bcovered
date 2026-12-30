import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Icon } from '../components/site'
import { searchVehicles, submitWebsiteForm, suburbsFor, WebsiteError, type Answers } from '../lib/websiteApi'
import { formFields, type Field, type FormSpec } from './formSpec'
import { advanceQueue, nextQueuedForm, prefillForCover, readPrefill, storePrefill } from '../profile/prefill'
import { dateRange, problem, yearsIn } from './validate'

const str = (a: Answers, k: string) => (typeof a[k] === 'string' ? (a[k] as string) : '')
const arr = (a: Answers, k: string) => (Array.isArray(a[k]) ? (a[k] as string[]) : [])

const DEPENDS: Record<string, string[]> = {
  VehicleYear: ['Make', 'Model', 'Variant'],
  Make: ['Model', 'Variant'],
  Model: ['Variant'],
  PostalCode: ['Suburb'],
}

function catalogueParent(f: Field, a: Answers) {
  switch (f.catalogue) {
    case 'make':
      return str(a, 'VehicleYear')
    case 'model':
      return str(a, 'VehicleYear') && str(a, 'Make').trim()
    case 'variant':
      return str(a, 'Make').trim() && str(a, 'Model').trim()
    case 'suburb':
      return /^\d{4}$/.test(str(a, 'PostalCode')) ? str(a, 'PostalCode') : ''
    default:
      return ''
  }
}

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function Bad({ id, msg }: { id: string; msg?: string }) {
  return msg ? (
    <p className="bad" id={`${id}-err`}>
      {msg}
    </p>
  ) : null
}

const aria = (id: string, msg?: string, hint?: boolean) => ({
  'aria-invalid': msg ? true : undefined,
  'aria-describedby': [hint && `${id}-hint`, msg && `${id}-err`].filter(Boolean).join(' ') || undefined,
})

type FieldProps = { f: Field; answers: Answers; error?: string; set: (name: string, value: string | string[]) => void }

function CatalogueField({ f, answers, error, set }: FieldProps) {
  const parent = catalogueParent(f, answers)
  const ready = Boolean(parent)
  const kind = f.catalogue!
  const make = useDebounced(str(answers, 'Make').trim())
  const model = useDebounced(str(answers, 'Model').trim())
  const year = str(answers, 'VehicleYear')
  const key = kind === 'suburb' ? [parent] : kind === 'make' ? [year] : kind === 'model' ? [year, make] : [year, make, model]
  const q = useQuery({
    queryKey: ['website', 'catalogue', kind, ...key],
    queryFn: () => (kind === 'suburb' ? suburbsFor(parent) : searchVehicles(kind, { make, model, year }, '')),
    enabled: ready,
    staleTime: 300_000,
    retry: false,
  })
  const options = q.data ?? []
  const value = str(answers, f.name)
  const [typing, setTyping] = useState(false)
  const listed = options.length > 0 && !typing && (!value || options.includes(value))
  const noun = kind === 'suburb' ? 'suburb' : kind
  const waiting = kind === 'suburb' ? 'Enter postal code first' : f.placeholder

  return (
    <div className={`f${f.full ? ' full' : ''}`}>
      <label htmlFor={f.name}>{f.label}</label>
      {!ready || listed ? (
        <select id={f.name} name={f.name} required disabled={!ready} value={value} onChange={(e) => set(f.name, e.target.value)} {...aria(f.name, error)}>
          <option value="">{ready ? `Select ${noun}` : waiting}</option>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input
          id={f.name}
          name={f.name}
          type="text"
          required
          maxLength={f.maxLength}
          placeholder={`Type your ${noun}`}
          autoComplete={kind === 'suburb' ? 'address-level3' : 'off'}
          value={value}
          onChange={(e) => set(f.name, e.target.value)}
          {...aria(f.name, error)}
        />
      )}
      {ready && options.length > 0 && (
        <button
          type="button"
          className="alt"
          onClick={() => {
            setTyping(listed)
            set(f.name, '')
          }}
        >
          {listed ? `My ${noun} isn’t listed` : `Choose a ${noun} from the list`}
        </button>
      )}
      <Bad id={f.name} msg={error} />
    </div>
  )
}

function FieldInput(props: FieldProps) {
  const { f, answers, error, set } = props
  const value = str(answers, f.name)
  const cls = `f${f.full ? ' full' : ''}`

  if (f.kind === 'catalogue') return <CatalogueField {...props} />

  if (f.kind === 'checks') {
    const chosen = arr(answers, f.name)
    const chip = (o: string, id: string) => (
      <label key={o}>
        <input
          type="checkbox"
          id={id}
          name={f.name}
          value={o}
          checked={chosen.includes(o)}
          onChange={(e) => set(f.name, e.target.checked ? [...chosen, o] : chosen.filter((c) => c !== o))}
        />
        {o}
      </label>
    )
    if (f.groups)
      return (
        <div className="full">
          {f.groups.map((g, gi) => {
            const count = g.options.filter((o) => chosen.includes(o)).length
            return (
              <details key={g.label} className="group" open={gi === 0}>
                <summary>
                  <span>{g.label}</span>
                  <b>{count ? `${count} selected` : ''}</b>
                </summary>
                <div className="chips">{g.options.map((o, i) => chip(o, `${f.name}-${gi}-${i}`))}</div>
              </details>
            )
          })}
        </div>
      )
    return (
      <fieldset className="f full">
        <legend>
          {f.label} <span className="opt">(choose all that apply)</span>
        </legend>
        <div className="chips">{f.options!.map((o, i) => chip(o, `${f.name}-${i}`))}</div>
      </fieldset>
    )
  }

  if (f.kind === 'radio')
    return (
      <fieldset className="f full">
        <legend>
          {f.label}
          {!f.required && <> <span className="opt">(optional)</span></>}
        </legend>
        <div className="chips">
          {f.options!.map((o, i) => (
            <label key={o}>
              <input
                type="radio"
                id={`${f.name}-${i}`}
                name={f.name}
                value={o}
                required={f.required}
                checked={value === o}
                onChange={() => set(f.name, o)}
                {...(i === 0 ? aria(f.name, error) : {})}
              />
              {o}
            </label>
          ))}
        </div>
        <Bad id={f.name} msg={error} />
      </fieldset>
    )

  const common = { id: f.name, name: f.name, required: f.required, value, ...aria(f.name, error, Boolean(f.hint)) }
  let control: ReactNode
  if (f.kind === 'select') {
    const max = f.name === 'NCBHistory' ? yearsIn(answers.ClaimHistory) : Infinity
    control = (
      <select {...common} onChange={(e) => set(f.name, e.target.value)}>
        <option value="">{f.placeholder}</option>
        {f.options!.map((o) => (
          <option key={o} disabled={yearsIn(o) > max}>
            {o}
          </option>
        ))}
      </select>
    )
  } else if (f.kind === 'textarea') {
    control = <textarea {...common} maxLength={f.maxLength} onChange={(e) => set(f.name, e.target.value)} />
  } else {
    control = (
      <input
        {...common}
        type={f.kind}
        autoComplete={f.autoComplete}
        inputMode={f.inputMode}
        maxLength={f.kind === 'date' ? undefined : f.maxLength}
        placeholder={f.placeholder}
        {...(f.kind === 'date' ? dateRange(f.name) : {})}
        onChange={(e) => set(f.name, e.target.value)}
      />
    )
  }
  return (
    <div className={cls}>
      <label htmlFor={f.name}>
        {f.label}
        {!f.required && <> <span className="opt">(optional)</span></>}
      </label>
      {control}
      {f.hint && (
        <p className="hint" id={`${f.name}-hint`}>
          {f.hint}
        </p>
      )}
      <Bad id={f.name} msg={error} />
    </div>
  )
}

const PiLink = () => <Link to="/pi">www.bcovered.co.za/pi</Link>

export function SteppedForm({ spec }: { spec: FormSpec }) {
  const [at, setAt] = useState(0)
  const [answers, setAnswers] = useState<Answers>(() => readPrefill(spec.type) ?? {})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [consent, setConsent] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState('')
  const [reference, setReference] = useState<string | null>(null)
  const key = useRef(`web:${crypto.randomUUID()}`)
  const card = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  const busy = useRef(false)

  const stage = spec.stages[at]
  const last = at === spec.stages.length - 1

  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    card.current?.scrollIntoView({ block: 'start' })
    heading.current?.focus({ preventScroll: true })
  }, [at])

  useEffect(() => {
    if (!reference) return
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'center' })
  }, [reference])

  const set = (name: string, value: string | string[]) => {
    const next: Answers = { ...answers, [name]: value }
    if (answers[name] !== value) for (const d of DEPENDS[name] ?? []) delete next[d]
    if (name === 'ClaimHistory' && yearsIn(next.NCBHistory) > yearsIn(value)) delete next.NCBHistory
    if (name === 'SAID' && typeof value === 'string' && /^\d{13}$/.test(value)) next.Gender = Number(value.slice(6, 10)) >= 5000 ? 'Male' : 'Female'
    setAnswers(next)
    if (Object.keys(errors).length) {
      const fresh: Record<string, string> = {}
      for (const f of stage.fields) if (errors[f.name]) fresh[f.name] = problem(f, next)
      if (errors[spec.consent]) fresh[spec.consent] = errors[spec.consent]
      setErrors(Object.fromEntries(Object.entries(fresh).filter(([, m]) => m)))
    }
  }

  const check = () => {
    const found: Record<string, string> = {}
    for (const f of stage.fields) {
      const m = problem(f, answers)
      if (m) found[f.name] = m
    }
    if (last && !consent) found[spec.consent] = 'Tick this box so we can process your request.'
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      const el = document.getElementById(first) ?? document.getElementById(`${first}-0`)
      el?.focus()
      return false
    }
    return true
  }

  const go = (i: number) => {
    moved.current = true
    setErrors({})
    setFailure('')
    setAt(i)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy.current || !check()) return
    if (!last) return go(at + 1)
    busy.current = true
    setSending(true)
    setFailure('')
    const payload: Answers = {}
    for (const f of formFields(spec)) {
      const v = answers[f.name]
      if (Array.isArray(v) ? v.length : v?.trim()) payload[f.name] = Array.isArray(v) ? v : v.trim()
    }
    try {
      const res = await submitWebsiteForm(spec.type, payload, marketing, key.current)
      if (!res?.ok) throw new Error('Not saved')
      setReference(res.reference)
    } catch (err) {
      setFailure(err instanceof WebsiteError ? err.message : 'We couldn’t send your details. Your answers are still here, so please try again.')
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  const queued = nextQueuedForm()

  if (reference)
    return (
      <div className="bc-card" id="quote-form" ref={card}>
        <div className="done" role="status">
          <Icon name="mail" />
          <h3 tabIndex={-1} ref={heading}>
            {spec.done.title}
          </h3>
          <p>{spec.done.body}</p>
          <p className="hint">Reference: {reference}</p>
          {queued && (
            <p>
              <Link
                className="bc-btn navy"
                to={queued.path}
                onClick={() => {
                  const payload = prefillForCover(queued.cover)
                  const next = advanceQueue()
                  if (payload) storePrefill(payload, next)
                }}
              >
                Continue to the next cover
              </Link>
            </p>
          )}
        </div>
      </div>
    )

  const consentBox = (label: string) => (
    <div className="tickbox">
      <label className="tick" htmlFor={spec.consent}>
        <input
          type="checkbox"
          id={spec.consent}
          name={spec.consent}
          value="yes"
          required
          checked={consent}
          onChange={(e) => {
            setConsent(e.target.checked)
            if (e.target.checked) setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== spec.consent)))
          }}
          {...aria(spec.consent, errors[spec.consent])}
        />
        <span>{label}</span>
      </label>
      <Bad id={spec.consent} msg={errors[spec.consent]} />
    </div>
  )

  return (
    <div className="bc-card" id="quote-form" ref={card}>
      <form noValidate onSubmit={submit} aria-busy={sending}>
        {spec.stages.length > 1 && (
          <ol className="prog" aria-label="Progress">
            {spec.stages.map((s, i) => (
              <li key={s.step} className={i <= at ? 'on' : undefined} aria-current={i === at ? 'step' : undefined}>
                {s.step}
              </li>
            ))}
          </ol>
        )}
        <div className="stage" key={at}>
          <h3 tabIndex={-1} ref={heading}>
            {stage.title}
          </h3>
          <p>{stage.intro}</p>
          <div className="fields two">
            {stage.fields.map((f) => (
              <FieldInput key={f.name} f={f} answers={answers} error={errors[f.name]} set={set} />
            ))}
            {last && (
              <>
                {spec.type === 'car' ? (
                  <div className="consent full">
                    {consentBox('I give permission to process my personal information')}
                    <p>
                      We process your personal information as legally required for our business operations. This information may be verified through insurance, financial services, and risk management databases. Pre-populated data comes from legitimate sources and our internal records to ensure accuracy and completeness.
                    </p>
                    <p>Please note: to generate your quote, we'll run an ITC credit check. By accepting, you consent to your credit score being checked.</p>
                  </div>
                ) : (
                  <div className="consent full">
                    {consentBox('Consent to process my information')}
                    <p>
                      We need to process your info to contact and assist you. This might entail additional processing to find you alternate solutions. You can view your info and withdraw consent at any time by going to <PiLink />.
                    </p>
                    <details>
                      <summary>More</summary>
                      <p>Duration: We will remove your personal information after 365 days, unless you purchase from us, in which case we may need to keep your information for warranty and service purposes, or you consent to receive marketing communication.</p>
                      <p>3rd Party Operators: We utilise the services of 3rd party software service providers to process your personal information.</p>
                      <p>Overseas: At times we use overseas software service providers to process your information. These operators are contracted to abide by POPIA regulations.</p>
                      <p>
                        Responsible Party: <PiLink />
                      </p>
                    </details>
                  </div>
                )}
                <div className="consent full">
                  <label className="tick" htmlFor={spec.marketing}>
                    <input type="checkbox" id={spec.marketing} name={spec.marketing} value="yes" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
                    <span>
                      Consent to marketing <span className="opt">(optional)</span>
                    </span>
                  </label>
                  <p>
                    For similar products and services, from us only. You can withdraw consent at any time by going to <PiLink />
                  </p>
                </div>
              </>
            )}
          </div>
          {failure && (
            <p className="bad form-error" role="alert">
              {failure}
            </p>
          )}
          <div className="acts">
            {at > 0 && (
              <button className="bc-btn line back" type="button" disabled={sending} onClick={() => go(at - 1)}>
                Back
              </button>
            )}
            {last ? (
              <button className="bc-btn navy" type="submit" disabled={sending}>
                {sending ? 'Sending…' : failure ? 'Try again' : 'Submit'}
              </button>
            ) : (
              <button className="bc-btn navy next" type="submit">
                Next <Icon name="arrow" />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
