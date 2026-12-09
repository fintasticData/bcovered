import { Link } from 'react-router-dom'
import { LayoutGrid } from 'lucide-react'
import { AvaSideChat } from './components/AvaSideChat'

/**
 * Simple Ava chat entry — default when clicking Ava.
 * Work board / Surface / Amazenga stay one tap away; no identity gate in dev.
 */
export default function AvaChatPage() {
  return (
    <div className="ava-chat-simple flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-navy-100 bg-white px-3 py-2 sm:hidden">
        <p className="text-xs text-navy-600">Chat first · open Work desk when you need the board</p>
        <Link
          to="/migration/ava/desk"
          className="inline-flex items-center gap-1 rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-semibold text-white"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          Work desk
        </Link>
      </div>
      <div className="min-h-0 flex-1">
        <AvaSideChat variant="simple" />
      </div>
    </div>
  )
}
