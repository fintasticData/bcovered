import { AvaSideChat } from './components/AvaSideChat'

/**
 * Bare Ava Chat — B Covered logo, conversation, composer.
 * Ava Work (/migration/ava/desk) keeps the full migration shell.
 */
export default function AvaChatPage() {
  return (
    <div className="ava-chat-simple flex h-full min-h-0 flex-col">
      <AvaSideChat variant="simple" />
    </div>
  )
}
