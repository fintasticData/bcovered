import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import {
  directoryQuery,
  isDeliverableAddress,
  memberLabel,
  searchMembers,
  type MemberAddress,
} from '../services/mailbox'

const MAX_RECIPIENTS = 10

export function PeoplePicker({
  label,
  selected,
  onChange,
  blocked = [],
  variant,
  hint,
}: {
  label: string
  selected: string[]
  onChange: (next: string[]) => void
  blocked?: string[]
  variant: 'profile' | 'ava'
  hint?: string
}) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<MemberAddress[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [localHint, setLocalHint] = useState('')
  const taken = new Set([...selected, ...blocked].map((a) => a.toLowerCase()))

  useEffect(() => {
    let live = true
    setReady(false)
    const t = window.setTimeout(() => {
      searchMembers(directoryQuery(query))
        .then((rows) => {
          if (!live) return
          setMatches(rows)
          setError('')
          setReady(true)
        })
        .catch(() => {
          if (!live) return
          setMatches([])
          setError('People could not be loaded.')
          setReady(true)
        })
    }, 150)
    return () => { live = false; window.clearTimeout(t) }
  }, [query])

  const add = (address: string) => {
    const a = address.trim().toLowerCase()
    if (!a) return
    if (!isDeliverableAddress(a)) {
      setLocalHint('Pick someone from the list, or type their BCovered mailbox or public email.')
      return
    }
    if (blocked.map((x) => x.toLowerCase()).includes(a)) {
      setLocalHint('That person is already on the other recipient line.')
      return
    }
    if (selected.includes(a)) {
      setQuery('')
      return
    }
    if (selected.length + blocked.length >= MAX_RECIPIENTS) {
      setLocalHint('You can send to at most 10 people at a time.')
      return
    }
    setLocalHint('')
    onChange([...selected, a])
    setQuery('')
    inputRef.current?.focus()
  }

  const toggle = (address: string) => {
    if (selected.includes(address)) onChange(selected.filter((a) => a !== address))
    else add(address)
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ';') {
      if (!query.trim()) return
      e.preventDefault()
      const first = matches.find((m) => !taken.has(m.address.toLowerCase()))
      add(first?.address ?? (directoryQuery(query) || query))
    } else if (e.key === 'Backspace' && !query && selected.length) {
      onChange(selected.slice(0, -1))
    }
  }

  const visible = matches.filter((m) => !blocked.map((x) => x.toLowerCase()).includes(m.address.toLowerCase()))
  const profile = variant === 'profile'

  return (
    <div className={profile ? 'bcp-field bcp-people' : 'ava-mail-people'}>
      <label className={profile ? undefined : 'ava-mail-field-label'} htmlFor={id}>{label}</label>
      <div className={profile ? 'bcp-people__box' : 'ava-mail-to'} onClick={() => inputRef.current?.focus()}>
        {selected.map((address) => (
          <span key={address} className={profile ? 'bcp-people__chip' : 'ava-mail-chip'}>
            {address}
            <button type="button" aria-label={`Remove ${address}`} onClick={() => onChange(selected.filter((a) => a !== address))}>
              {profile ? '×' : <X className="h-3 w-3" />}
            </button>
          </span>
        ))}
        <input
          id={id}
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKey}
          autoComplete="off"
          placeholder={selected.length ? 'Add another person' : 'Name, BCovered mailbox or public email'}
          aria-autocomplete="list"
          aria-controls={`${id}-list`}
        />
      </div>
      {hint && <p className={profile ? 'bcp-muted' : 'ava-mail-hint'}>{hint}</p>}
      <ul id={`${id}-list`} className={profile ? 'bcp-people__list' : 'ava-mail-matches'} role="listbox" aria-multiselectable="true" aria-label={`${label} matches`}>
        {!ready && <li className={profile ? 'bcp-muted' : 'ava-mail-hint'}>Loading people…</li>}
        {ready && visible.length === 0 && <li className={profile ? 'bcp-muted' : 'ava-mail-hint'}>{directoryQuery(query).length < 2 ? 'Type at least two letters of a name to search' : 'No people match this search'}</li>}
        {visible.map((m) => {
          const checked = selected.includes(m.address)
          return (
            <li key={m.address}>
              <button
                type="button"
                role="option"
                aria-selected={checked}
                className={checked ? (profile ? 'is-picked' : 'is-picked') : undefined}
                onClick={() => toggle(m.address)}
              >
                <span aria-hidden="true">{checked ? '☑' : '☐'}</span>
                <strong>{memberLabel(m)}</strong>
              </button>
            </li>
          )
        })}
      </ul>
      {error && <p className={profile ? 'bcp-status bcp-status--error' : 'ava-mail-hint'} role="status">{error}</p>}
      {localHint && <p className={profile ? 'bcp-status bcp-status--error' : 'ava-mail-hint'} role="status">{localHint}</p>}
    </div>
  )
}
