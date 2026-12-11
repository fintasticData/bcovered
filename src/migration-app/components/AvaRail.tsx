import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDataCategory } from '@/lib/supabase/category'
import { useWorkingOn } from '../context/WorkingOnContext'
import { runAppTurn } from '../services/appTurn'

type Msg = { role: 'ava' | 'user'; text: string; links?: Array<{ label: string; to: string }> }

const STARTER_CHIPS = [
  'Get me 10 fleet insurance leads in Cape Town',
  'Open My Day',
  'Show renewals requiring attention',
  'Open Concierge',
]

export function AvaRail() {
  const category = useDataCategory()
  const working = useWorkingOn()
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [chips, setChips] = useState(STARTER_CHIPS)
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'ava',
      text: 'Ask me to find leads, build a collection, or run a bulk process. I return structured lists you can act on — not chat-only names.',
      links: [{ label: 'Try: 10 Cape Town fleet leads', to: '#' }],
    },
  ])

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: trimmed }])
    setBusy(true)
    try {
      const result = await runAppTurn({ text: trimmed, category })
      setMessages((m) => [
        ...m,
        { role: 'ava', text: result.summary, links: result.links },
      ])
      if (result.chips?.length) setChips(result.chips)
      if (result.collection) {
        working.setCollection(
          result.collection.id,
          result.collection.name,
          result.collection.record_count ?? result.collection.record_refs?.length ?? 0,
          result.collection.entity_type,
        )
        navigate(`/migration/app/collections/${result.collection.id}`)
      }
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          role: 'ava',
          text: e instanceof Error ? e.message : 'Something went wrong. Check MCP coverage and sign-in.',
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mig-chat">
      <div style={{ padding: '0.65rem 0.75rem', borderBottom: '1px solid var(--surface-border,#e2e5e9)' }}>
        <strong style={{ color: 'var(--brand-primary,#243665)', fontSize: 13 }}>Ava</strong>
        <p className="mig-muted" style={{ margin: '2px 0 0' }}>
          {working.banner}
        </p>
      </div>
      <div className="mig-chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`mig-bubble ${msg.role}`}>
            <div>{msg.text}</div>
            {msg.links?.map((l) =>
              l.to === '#' ? (
                <div key={l.label} style={{ marginTop: 6 }}>
                  <button type="button" className="mig-chip" onClick={() => void send('Get me 10 fleet insurance leads in Cape Town')}>
                    {l.label}
                  </button>
                </div>
              ) : (
                <div key={l.to} style={{ marginTop: 6 }}>
                  <Link to={l.to} className="mig-chip">
                    {l.label}
                  </Link>
                </div>
              ),
            )}
          </div>
        ))}
      </div>
      <div className="mig-chips">
        {chips.map((c) => (
          <button key={c} type="button" className="mig-chip" disabled={busy} onClick={() => void send(c)}>
            {c}
          </button>
        ))}
      </div>
      <form
        className="mig-chat-composer"
        onSubmit={(e) => {
          e.preventDefault()
          void send(input)
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Instruct Ava…"
          aria-label="Message Ava"
          disabled={busy}
        />
        <button type="submit" className="mig-btn" disabled={busy || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  )
}
