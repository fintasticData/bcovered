import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMe } from '@/api/hooks'
import { AgentCharacter } from '@/ai-helpers'
import { useDataCategory } from '@/lib/supabase/category'
import { useWorkingOn } from '../context/WorkingOnContext'
import { runAppTurn, type InlineFormCard, type ItemCard } from '../services/appTurn'
import {
  QUOTE_STATUS_LABEL,
  saveVehicleDemoRecord,
  type DemoQuoteStatus,
  type DemoVehicleFields,
} from '../services/demoRecordStore'
import { InlineItemForm } from './InlineItemForm'

type Msg = {
  role: 'ava' | 'user'
  text: string
  links?: Array<{ label: string; to: string }>
  form?: InlineFormCard
  items?: ItemCard[]
  quoteCounts?: Record<DemoQuoteStatus | 'total', number>
  formSaved?: boolean
}

const STARTER_CHIPS = [
  'Add a vehicle Mercedes Benz C180',
  'List my vehicles',
  'Quote counts',
  'Get me 10 fleet insurance leads in Cape Town',
]

function QuoteCountStrip({ counts }: { counts: Record<DemoQuoteStatus | 'total', number> }) {
  const keys = (Object.keys(QUOTE_STATUS_LABEL) as DemoQuoteStatus[]).filter((k) => counts[k] > 0)
  return (
    <div className="mig-quote-strip" aria-label="Quote counts by status">
      <span className="total">Quotes {counts.total}</span>
      {keys.length === 0 ? <span className="mig-muted">none yet</span> : null}
      {keys.map((k) => (
        <span key={k} className="pill">
          {QUOTE_STATUS_LABEL[k]} {counts[k]}
        </span>
      ))}
    </div>
  )
}

export function AvaRail() {
  const category = useDataCategory()
  const working = useWorkingOn()
  const { data: me } = useMe()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const roleLabel = (me as { role?: string } | undefined)?.role ?? 'customer'
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [chips, setChips] = useState(STARTER_CHIPS)
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'ava',
      text: 'Ask me to add or edit DEMO items in this chat (thin form), show quote counts by status, or build a lead collection.',
      links: [{ label: 'Try: add Mercedes-Benz C180', to: '#' }],
    },
  ])
  const promptHandled = useRef<string | null>(null)

  const workingItemId =
    working.state.kind === 'item' ? working.state.item.id : null

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: trimmed }])
    setBusy(true)
    try {
      const result = await runAppTurn({ text: trimmed, category, workingItemId })
      setMessages((m) => [
        ...m,
        {
          role: 'ava',
          text: result.summary,
          links: result.links,
          form: result.form,
          items: result.items,
          quoteCounts: result.quoteCounts,
        },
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
      if (result.form) {
        working.setItem({
          entityType: result.form.entityType,
          id: result.form.id,
          label: result.form.draft.makeModel || result.form.title,
        })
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

  function saveForm(msgIndex: number, card: InlineFormCard, fields: DemoVehicleFields) {
    const id = card.mode === 'edit' && !card.id.startsWith('draft-') ? card.id : undefined
    const row = saveVehicleDemoRecord({ id, fields, roleAtSave: roleLabel })
    working.setItem({ entityType: 'vehicle', id: row.id, label: row.title })
    setMessages((m) =>
      m.map((msg, i) =>
        i === msgIndex
          ? {
              ...msg,
              formSaved: true,
              text: `Saved DEMO vehicle · ${row.title}. Working on is set — say “update year to 2025” or open My Vehicles.`,
              form: undefined,
              items: [
                {
                  id: row.id,
                  entityType: 'vehicle',
                  title: row.title,
                  subtitle: row.summary,
                  badge: 'DEMO',
                  to: '/migration/app/demos/my-vehicles',
                },
              ],
              links: [
                { label: 'My Vehicles', to: '/migration/app/demos/my-vehicles' },
                { label: 'Call me back', to: '/migration/app/demos/call-me-back' },
              ],
            }
          : msg,
      ),
    )
    setChips(['List my vehicles', 'Add another vehicle', 'Quote counts', 'Call me back quote'])
  }

  function openItemForEdit(item: ItemCard) {
    if (item.entityType !== 'vehicle') {
      if (item.to) navigate(item.to)
      return
    }
    void send(`edit vehicle ${item.title}`)
  }

  useEffect(() => {
    const prompt = searchParams.get('prompt')?.trim()
    if (!prompt || promptHandled.current === prompt || busy) return
    promptHandled.current = prompt
    const next = new URLSearchParams(searchParams)
    next.delete('prompt')
    setSearchParams(next, { replace: true })
    void send(prompt)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per prompt value
  }, [searchParams, busy])

  return (
    <div className="mig-chat">
      <div
        style={{
          padding: '0.65rem 0.75rem',
          borderBottom: '1px solid var(--surface-border,#e2e5e9)',
          display: 'flex',
          gap: 10,
          alignItems: 'center',
        }}
      >
        <AgentCharacter agentId="ava" state={busy ? 'thinking' : 'helping'} size="sm" animated />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <strong style={{ color: 'var(--brand-primary,#243665)', fontSize: 13 }}>Ava</strong>
            <Link
              to="/migration/app/ai-helpers"
              className="mig-muted"
              style={{ fontSize: 11, fontWeight: 600, textDecoration: 'none' }}
            >
              Meet the team
            </Link>
          </div>
          <p className="mig-muted" style={{ margin: '2px 0 0' }}>
            {working.banner}
          </p>
        </div>
      </div>
      <div className="mig-chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`mig-bubble ${msg.role}`}>
            <div>{msg.text}</div>
            {msg.quoteCounts ? <QuoteCountStrip counts={msg.quoteCounts} /> : null}
            {msg.form && !msg.formSaved ? (
              <InlineItemForm
                card={msg.form}
                onSave={(fields) => saveForm(i, msg.form!, fields)}
                onCancel={() =>
                  setMessages((m) => m.map((x, j) => (j === i ? { ...x, form: undefined } : x)))
                }
              />
            ) : null}
            {msg.items?.length ? (
              <div className="mig-chat-items">
                {msg.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="mig-chat-item"
                    onClick={() => openItemForEdit(item)}
                  >
                    <span>
                      <strong>{item.title}</strong>
                      <span className="mig-muted" style={{ display: 'block', fontSize: 11 }}>
                        {item.subtitle}
                      </span>
                    </span>
                    {item.badge ? <span className="mig-demo-pill">{item.badge}</span> : null}
                  </button>
                ))}
              </div>
            ) : null}
            {msg.links?.map((l) =>
              l.to === '#' ? (
                <div key={l.label} style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    className="mig-chip"
                    onClick={() => void send('Add a vehicle Mercedes Benz C180')}
                  >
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
          placeholder="e.g. add vehicle Mercedes C180…"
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
