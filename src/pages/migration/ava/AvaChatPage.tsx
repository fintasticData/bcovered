import { AvaSideChat } from './components/AvaSideChat'

/**
 * Public Ava chat — plain conversation for anyone.
 * Structured board work lives on /migration/ava/desk.
 */
export default function AvaChatPage() {
  return (
    <div className="ava-chat-simple flex h-full min-h-0 flex-col">
      <AvaSideChat variant="simple" />
    </div>
  )
}
