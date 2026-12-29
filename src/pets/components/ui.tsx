import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Loader2, PawPrint, Pencil, Trash2 } from 'lucide-react'
import { avaPath, signInPath } from '@/lib/routes'
import { errorText } from '../api'
import { speciesInfo } from '../content'
import { usePets } from '../PetsSession'
import type { Availability, Pet } from '../types'

export const avaPetsHref = (text = 'I would like to know more about pet insurance.') => `${avaPath()}?prefill=${encodeURIComponent(text)}`

export function PageHead({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="pets-pagehead">
      <div className="mig-wrap">
        {eyebrow && <span className="mig-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
        {children && <div className="pets-actions">{children}</div>}
      </div>
    </header>
  )
}

export function SectionHead({ eyebrow, title, lead, left }: { eyebrow?: string; title: string; lead?: string; left?: boolean }) {
  return (
    <div className={`pets-sechead${left ? ' is-left' : ''}`}>
      {eyebrow && <span className="mig-eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {lead && <p>{lead}</p>}
    </div>
  )
}

export function Badge({ tone = 'inactive', children }: { tone?: 'success' | 'attention' | 'info' | 'inactive' | 'error'; children: ReactNode }) {
  return <span className={`pets-badge is-${tone}`}>{children}</span>
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success'; children: ReactNode }) {
  return (
    <div className={`pets-notice is-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="pets-loading" role="status">
      <Loader2 className="pets-spin" size={20} aria-hidden /> {label}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="pets-empty">
      <PawPrint size={28} aria-hidden />
      <strong>{title}</strong>
      {children}
    </div>
  )
}

export function AvailabilityMark({ value }: { value: Availability }) {
  const label = { included: 'Included', limited: 'Limited', optional: 'Optional', excluded: 'Not covered' }[value]
  return <span className={`pets-avail is-${value}`}>{label}</span>
}

type FieldProps = { label: string; hint?: string; children: (id: string) => ReactNode; wide?: boolean }
export function Field({ label, hint, children, wide }: FieldProps) {
  const id = useId()
  return (
    <div className={`mig-field pets-field${wide ? ' is-wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <small>{hint}</small>}
    </div>
  )
}

export function TextField({
  label, value, onChange, type = 'text', hint, wide, ...rest
}: { label: string; value: string; onChange: (v: string) => void; hint?: string; wide?: boolean } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <Field label={label} hint={hint} wide={wide}>
      {(id) => <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />}
    </Field>
  )
}

export function SelectField({
  label, value, onChange, options, placeholder, hint, wide, required,
}: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; placeholder?: string; hint?: string; wide?: boolean; required?: boolean }) {
  return (
    <Field label={label} hint={hint} wide={wide}>
      {(id) => (
        <select id={id} value={value} required={required} onChange={(e) => onChange(e.target.value)}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      )}
    </Field>
  )
}

export function AreaField({ label, value, onChange, hint, required, placeholder }: { label: string; value: string; onChange: (v: string) => void; hint?: string; required?: boolean; placeholder?: string }) {
  return (
    <Field label={label} hint={hint} wide>
      {(id) => <textarea id={id} value={value} required={required} placeholder={placeholder} maxLength={1000} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}

export function PetPhoto({ pet, className = '' }: { pet: Pick<Pet, 'name' | 'species' | 'photo_storage_path'>; className?: string }) {
  const { api } = usePets()
  const signed = useQuery({
    queryKey: ['pets', 'photo', pet.photo_storage_path],
    enabled: Boolean(api && pet.photo_storage_path),
    staleTime: 8 * 60_000,
    queryFn: () => api!.signedUrl(pet.photo_storage_path!),
  })
  const src = (pet.photo_storage_path && signed.data) || speciesInfo(pet.species).image
  return <img className={`pets-photo ${className}`} src={src} alt={pet.name} loading="lazy" />
}

/** Log in or create an account, then come back to `next`. */
export function LoginActions({ next, light }: { next: string; light?: boolean }) {
  return (
    <>
      <Link className={`mig-btn ${light ? 'mig-btn-mint' : 'mig-btn-navy'}`} to={signInPath(next)}>Log in</Link>
      <Link className={`mig-btn ${light ? 'pets-btn-light' : 'mig-btn-ghost'}`} to={signInPath(next, 'sign_up')}>Create account</Link>
    </>
  )
}

/** Edit and remove buttons for a user-owned item. */
export function ItemActions({ label, onEdit, onRemove, removeLabel = 'Remove' }: { label: string; onEdit?: () => void; onRemove?: () => void; removeLabel?: string }) {
  return (
    <span className="pets-itemactions">
      {onEdit && <button type="button" className="pets-iconbtn" aria-label={`Edit ${label}`} title="Edit" onClick={onEdit}><Pencil size={15} /></button>}
      {onRemove && <button type="button" className="pets-iconbtn" aria-label={`${removeLabel} ${label}`} title={removeLabel} onClick={onRemove}><Trash2 size={15} /></button>}
    </span>
  )
}

/** Wraps customer-only pages. */
export function RequireHousehold({ title, children }: { title: string; children: ReactNode }) {
  const s = usePets()
  const { pathname, search } = useLocation()
  if (s.mode === 'loading') return <div className="mig-wrap pets-page"><Loading label="Loading your pets…" /></div>
  if (s.household && s.api) return <>{children}</>
  if (s.mode === 'error')
    return (
      <div className="mig-wrap pets-page">
        <Notice tone="error">{s.error ?? 'Your pets could not be loaded.'}</Notice>
        <div className="pets-actions">
          <button type="button" className="mig-btn mig-btn-navy" onClick={() => window.location.reload()}>Try again</button>
        </div>
      </div>
    )
  return (
    <>
      <PageHead eyebrow="B-Covered Pets" title={title} />
      <div className="mig-wrap pets-page">
        <div className="pets-card pets-gate">
          <img src="/pets/family.webp" alt="Two dogs and a cat sitting together" />
          <div>
            <h2>Log in to continue</h2>
            <p>Log in or create an account to add your pets, request quotes and manage their care.</p>
            <div className="pets-actions">
              <LoginActions next={pathname + search} />
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

/** Runs an async action with busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      return true
    } catch (e) {
      setError(errorText(e))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}
