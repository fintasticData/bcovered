import { AvaSideChat } from './components/AvaSideChat'

/**
 * Ava Quotes — special mode next to Chat (separate from Ava Work).
 * Runs QE / sample motor quotes and shows the comparison inline in the conversation.
 */
export default function AvaQuotesPage() {
  return (
    <div className="ava-chat-simple flex h-full min-h-0 flex-col">
      <AvaSideChat variant="quotes" />
    </div>
  )
}
