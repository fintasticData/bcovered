import { useEffect, useId, useRef, useState } from 'react'
import {
  articleSharePayload,
  canNativeShare,
  copyShareText,
  emailShareHref,
  nativeShare,
  shareMessage,
  shareOnWhatsApp,
} from '../lib/shareArticle'

export function ShareArticle({
  title,
  path,
  excerpt,
  text,
  imageUrl,
  variant = 'site',
}: {
  title: string
  path?: string
  excerpt?: string
  text?: string
  imageUrl?: string | null
  variant?: 'site' | 'profile'
}) {
  const payload = articleSharePayload({ title, path, excerpt, text, imageUrl })
  const menuId = useId()
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const native = canNativeShare(payload)
  const site = variant === 'site'
  const buttonClass = site ? 'bc-btn line share-btn' : 'bcp-button bcp-button--outline'

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onPointer = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onPointer)
    }
  }, [open])

  const say = (message: string) => {
    setNote(message)
    window.setTimeout(() => setNote(''), 2400)
  }

  const copy = async () => {
    try {
      await copyShareText(payload.url ?? shareMessage(payload))
      say(payload.url ? 'Link copied.' : 'Post copied.')
      setOpen(false)
    } catch {
      say('Could not copy. Try WhatsApp or email.')
    }
  }

  const whatsapp = async () => {
    try {
      const result = await shareOnWhatsApp(payload)
      if (result === 'cancelled') return
      say(result === 'shared' ? 'Shared.' : 'WhatsApp opened.')
      setOpen(false)
    } catch {
      say('WhatsApp could not open. Copy the link instead.')
    }
  }

  const more = async () => {
    try {
      const result = await nativeShare(payload)
      if (result === 'cancelled') return
      say('Shared.')
      setOpen(false)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      say('Sharing is not available. Copy the link instead.')
    }
  }

  return (
    <div ref={root} className={`share-article share-article--${variant}`}>
      <button
        type="button"
        className={buttonClass}
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        Share
      </button>
      {open && (
        <div id={menuId} className="share-article__menu" role="menu" aria-label={`Share ${payload.title}`}>
          {payload.imageUrl && (
            <img className="share-article__preview" src={payload.imageUrl} alt="" width={240} height={126} />
          )}
          <button type="button" role="menuitem" onClick={() => void copy()}>
            {payload.url ? 'Copy link' : 'Copy post'}
          </button>
          <button type="button" role="menuitem" onClick={() => void whatsapp()}>
            WhatsApp
          </button>
          <a role="menuitem" href={emailShareHref(payload)} onClick={() => setOpen(false)}>
            Email
          </a>
          {native && (
            <button type="button" role="menuitem" onClick={() => void more()}>
              More options
            </button>
          )}
        </div>
      )}
      <p className="share-article__note" role="status" hidden={!note}>{note}</p>
    </div>
  )
}
