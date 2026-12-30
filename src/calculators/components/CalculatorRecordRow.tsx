import { useEffect, useRef, useState } from 'react'

import { Arrow } from '@/pages/migration/profile/shared'

export interface CalculatorRecordAction {
  id: string
  label: string
  onSelect: () => void
  primary?: boolean
}

export function CalculatorRecordRow({
  title,
  meta,
  mark,
  amount,
  status,
  statusTone = 'ready',
  checked,
  checkLabel,
  primaryLabel,
  more = [],
  appearance = 'default',
  onCheck,
  onOpen,
}: {
  title: string
  meta: string
  mark: string
  amount?: string
  status?: string
  statusTone?: 'ready' | 'saved' | 'linked' | 'favourite'
  checked?: boolean
  checkLabel?: string
  primaryLabel: string
  more?: CalculatorRecordAction[]
  appearance?: 'default' | 'account'
  onCheck?: () => void
  onOpen: () => void
}) {
  const [menu, setMenu] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const close = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMenu(false)
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(false) }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  if (appearance === 'account') {
    return (
      <article role="listitem" className={`bc-calc-record bc-calc-record--account${checked ? ' is-checked' : ''}`}>
        <div className="bc-calc-record__row">
          {onCheck && checkLabel ? (
            <label className="bc-calc-record__check">
              <input
                type="checkbox"
                checked={Boolean(checked)}
                aria-label={checkLabel}
                onChange={onCheck}
                onClick={(event) => event.stopPropagation()}
              />
            </label>
          ) : null}
          <button type="button" className="bcp-tile bc-calc-tile" onClick={onOpen} aria-label={`${primaryLabel} ${title}`}>
            <img src="/profile/icon-quotes.png" alt="" className="bcp-tile__icon" />
            <span className="bcp-tile__row">
              <span>
                <span className="bcp-tile__title">{title}</span>
                <span className="bcp-tile__line">{meta}</span>
              </span>
              {amount ? <strong className="bc-calc-record__amount">{amount}</strong> : null}
              <Arrow />
            </span>
          </button>
          {more.length > 0 && (
            <div className="bc-calc-record__more" ref={moreRef}>
              <button
                type="button"
                className="bc-calc-record__action"
                aria-expanded={menu}
                aria-label={`More actions for ${title}`}
                onClick={(event) => {
                  event.stopPropagation()
                  setMenu((value) => !value)
                }}
              >
                More
              </button>
              {menu && (
                <div className="bc-calc-record__menu" role="menu">
                  {more.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenu(false)
                        action.onSelect()
                      }}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    )
  }

  return (
    <article role="listitem" className={`bc-calc-record${checked ? ' is-checked' : ''}`}>
      <div className="bc-calc-record__row">
        {onCheck && checkLabel ? (
          <label className="bc-calc-record__check">
            <input
              type="checkbox"
              checked={Boolean(checked)}
              aria-label={checkLabel}
              onChange={onCheck}
              onClick={(event) => event.stopPropagation()}
            />
          </label>
        ) : null}
        <button type="button" className="bc-calc-record__identity" onClick={onOpen}>
          <span className="bc-calc-record__mark" aria-hidden="true">{mark}</span>
          <span>
            <strong>{title}</strong>
            <span className="bc-calc-note">{meta}</span>
          </span>
        </button>
        <div className="bc-calc-record__aside">
          {amount ? <strong className="bc-calc-record__amount">{amount}</strong> : null}
          {status ? <span className={`bc-calc-record__status is-${statusTone}`}>{status}</span> : null}
        </div>
        <div className="bc-calc-record__actions">
          <button
            type="button"
            className="bc-calc-record__action is-primary"
            onClick={(event) => {
              event.stopPropagation()
              onOpen()
            }}
          >
            {primaryLabel}
          </button>
          {more.length > 0 && (
            <div className="bc-calc-record__more" ref={moreRef}>
              <button
                type="button"
                className="bc-calc-record__action"
                aria-expanded={menu}
                aria-label={`More actions for ${title}`}
                onClick={(event) => {
                  event.stopPropagation()
                  setMenu((value) => !value)
                }}
              >
                More
              </button>
              {menu && (
                <div className="bc-calc-record__menu" role="menu">
                  {more.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenu(false)
                        action.onSelect()
                      }}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
