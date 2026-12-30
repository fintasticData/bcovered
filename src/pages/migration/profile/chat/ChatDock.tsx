import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useMigrationSession } from '../../lib/useMigrationSession'
import { loadChatUnread } from './api'
import { ChatCentre } from './ChatCentre'
import '../profile.css'
import './chat.css'

export function ChatDock() {
  const session = useMigrationSession()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const onChats = pathname.startsWith('/account/chats')

  useEffect(() => {
    if (session.status !== 'signed_in') {
      setUnread(0)
      setOpen(false)
      return
    }
    let live = true
    const refresh = () => {
      loadChatUnread().then((n) => { if (live) setUnread(n) }).catch(() => undefined)
    }
    refresh()
    window.addEventListener('bcp-chat-unread-changed', refresh)
    const t = window.setInterval(refresh, 20000)
    return () => {
      live = false
      window.removeEventListener('bcp-chat-unread-changed', refresh)
      window.clearInterval(t)
    }
  }, [session.status, pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (session.status !== 'signed_in' || onChats) return null

  return (
    <div className={`bcc-dock bcp${open ? ' is-open' : ''}`}>
      {open && (
        <div className="bcc-dock__panel" role="dialog" aria-modal="true" aria-label="Messages">
          <div className="bcc-dock__bar">
            <strong>Messages</strong>
            <div className="bcc-dock__bar-actions">
              <Link to="/account/chats" onClick={() => setOpen(false)}>Open centre</Link>
              <button type="button" className="bcp-button bcp-button--outline" onClick={() => setOpen(false)}>Close</button>
            </div>
          </div>
          <ChatCentre compact />
        </div>
      )}
      {!open && (
        <button type="button" className="bcc-dock__btn" onClick={() => setOpen(true)} aria-label={unread ? `${unread} unread chats` : 'Open chats'}>
          <span className="bcc-dock__label">Chat</span>
          {unread > 0 && <span className="bcc-dock__count">{unread > 9 ? '9+' : unread}</span>}
        </button>
      )}
    </div>
  )
}
