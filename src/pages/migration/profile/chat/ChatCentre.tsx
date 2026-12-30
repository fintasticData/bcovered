import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  addChatMembers,
  blockChatUser,
  chatFileUrl,
  createChatGroup,
  currentChatUserId,
  hideChatMessage,
  loadChatHome,
  loadChatThread,
  markChatUnread,
  openDirectChat,
  reactToChat,
  registerChatFile,
  respondChatRequest,
  searchChatPeople,
  sendChatMessage,
  subscribeChat,
  uploadChatFile,
  type ChatAttachment,
  type ChatHome,
  type ChatMessage,
  type ChatPerson,
  type ChatThread,
} from './api'
import { isImageFile } from '../attachments'
import { AttachmentPreview } from '../sections/AttachmentPreview'
import './chat.css'

function ChatAttachmentView({ file }: { file: ChatAttachment }) {
  const open = () => void chatFileUrl(file.id).then((url) => window.open(url, '_blank', 'noopener'))
  return (
    <div className="bcc-attach">
      {isImageFile(file.file_name, file.mime_type) && (
        <AttachmentPreview
          fileName={file.file_name}
          mimeType={file.mime_type}
          size="card"
          loadUrl={() => chatFileUrl(file.id)}
          onOpen={open}
        />
      )}
      <button type="button" className="bcc-file" onClick={open}>
        {file.file_name}
      </button>
    </div>
  )
}

type Filter = 'all' | 'unread' | 'direct' | 'groups'
type Composer = 'none' | 'direct' | 'group' | 'add'

const KIND_LABEL: Record<string, string> = {
  direct: 'Direct',
  private_group: 'Group',
  broker: 'Broker',
  claim: 'Claim',
  policy: 'Policy',
  concierge: 'Concierge',
  support: 'Support',
}

const GROUP_KINDS = new Set(['private_group', 'public_group', 'channel', 'claim', 'policy'])

function when(value: string | null) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-ZA', {
    timeZone: 'Africa/Johannesburg',
    hour: '2-digit',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
  }).format(new Date(value))
}

function narrowScreen() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches
}

export function ChatCentre({ startId, compact = false }: { startId?: string; compact?: boolean }) {
  const [home, setHome] = useState<ChatHome | null>(null)
  const [thread, setThread] = useState<ChatThread | null>(null)
  const [activeId, setActiveId] = useState<string | null>(startId ?? null)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [people, setPeople] = useState<ChatPerson[]>([])
  const [peopleQuery, setPeopleQuery] = useState('')
  const [composer, setComposer] = useState<Composer>('none')
  const [groupTitle, setGroupTitle] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [details, setDetails] = useState(false)
  const [narrow, setNarrow] = useState(narrowScreen)
  const [me, setMe] = useState<string | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const refreshHome = async () => {
    const next = await loadChatHome()
    setHome(next)
    window.dispatchEvent(new Event('bcp-chat-unread-changed'))
    return next
  }

  const openThread = async (id: string, markRead = true) => {
    setActiveId(id)
    setError('')
    if (narrowScreen()) setDetails(false)
    const next = await loadChatThread(id, markRead)
    setThread(next)
    await refreshHome()
  }

  const closeThread = () => {
    setThread(null)
    setActiveId(null)
    setDetails(false)
  }

  const openComposer = (next: Composer) => {
    setComposer(next)
    setPeopleQuery('')
    setPicked([])
    setError('')
  }

  useEffect(() => {
    void currentChatUserId().then(setMe).catch(() => undefined)
    void refreshHome()
      .then((next) => {
        const first = startId || (compact || narrowScreen() ? undefined : next.conversations[0]?.id)
        if (first) return openThread(first)
        return undefined
      })
      .catch((err: Error) => setError(err.message || 'Chats could not be loaded.'))
    // Load once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => subscribeChat(activeId, () => {
    void refreshHome().catch(() => undefined)
    if (activeId) void loadChatThread(activeId, false).then(setThread).catch(() => undefined)
  }), [activeId])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [thread?.messages.length, activeId])

  useEffect(() => {
    if (composer === 'none') return
    const t = window.setTimeout(() => {
      searchChatPeople(peopleQuery).then(setPeople).catch(() => setPeople([]))
    }, 160)
    return () => window.clearTimeout(t)
  }, [composer, peopleQuery])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)')
    const sync = () => setNarrow(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (composer === 'none' && !details) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (composer !== 'none') setComposer('none')
      else if (details) setDetails(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [composer, details])

  const rows = useMemo(() => {
    const list = home?.conversations ?? []
    return list.filter((c) => {
      if (filter === 'unread' && !c.unread) return false
      if (filter === 'direct' && c.kind !== 'direct' && c.kind !== 'broker') return false
      if (filter === 'groups' && !GROUP_KINDS.has(c.kind)) return false
      if (query.trim() && !`${c.display_title} ${c.last_message_preview ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())) return false
      return true
    })
  }, [home, filter, query])

  const existingIds = useMemo(
    () => new Set((thread?.participants ?? []).map((p) => p.user_id)),
    [thread],
  )
  const pickable = people.filter((person) => composer !== 'add' || !existingIds.has(person.user_id))
  const pickedPeople = people.filter((person) => picked.includes(person.user_id))
  const canAddPeople = Boolean(thread && GROUP_KINDS.has(thread.conversation.kind))

  const send = async (e?: FormEvent, file?: File) => {
    e?.preventDefault()
    if (!activeId || busy) return
    const body = draft.trim() || (file ? file.name : '')
    if (!body) return
    setBusy(true)
    setError('')
    try {
      const sent = await sendChatMessage(activeId, body, replyTo?.id ?? null, crypto.randomUUID())
      if (file) {
        const uploaded = await uploadChatFile(activeId, file)
        await registerChatFile(activeId, sent.id, uploaded.path, file)
      }
      setDraft('')
      setReplyTo(null)
      await openThread(activeId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The message could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  const startDirect = async (userId: string) => {
    setBusy(true)
    try {
      const opened = await openDirectChat(userId)
      setComposer('none')
      await refreshHome()
      await openThread(opened.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The conversation could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  const startGroup = async () => {
    if (groupTitle.trim().length < 2) {
      setError('Give the group a name.')
      return
    }
    if (picked.length < 1) {
      setError('Tick at least one person to add to the group.')
      return
    }
    setBusy(true)
    try {
      const created = await createChatGroup(groupTitle, picked)
      setComposer('none')
      setGroupTitle('')
      setPicked([])
      await refreshHome()
      await openThread(created.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The group could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const addPeople = async () => {
    if (!thread || picked.length < 1) {
      setError('Tick at least one person to add.')
      return
    }
    setBusy(true)
    try {
      await addChatMembers(thread.conversation.id, picked)
      setComposer('none')
      setPicked([])
      await openThread(thread.conversation.id, false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Those people could not be added.')
    } finally {
      setBusy(false)
    }
  }

  const togglePick = (userId: string) => {
    setPicked((cur) => cur.includes(userId) ? cur.filter((id) => id !== userId) : [...cur, userId])
  }

  return (
    <section
      className={`bcc${compact ? ' bcc--compact' : ''}${activeId ? ' bcc--thread' : ''}${details && thread ? ' bcc--details' : ''}`}
      aria-label="Chats"
    >
      <aside className="bcc-list">
        <div className="bcc-list__head">
          <div>
            <h2>Chats</h2>
            <p className="bcc-lead">Message one person, or start a group. A chat message does not change cover.</p>
          </div>
          <div className="bcc-list__actions">
            <button type="button" className="bcp-button" onClick={() => openComposer('direct')}>New chat</button>
            <button type="button" className="bcp-button bcp-button--outline" onClick={() => openComposer('group')}>New group</button>
          </div>
        </div>
        <input className="bcc-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats" aria-label="Search chats" />
        <div className="bcc-filters" role="tablist" aria-label="Chat filters">
          {(['all', 'unread', 'direct', 'groups'] as Filter[]).map((id) => (
            <button key={id} type="button" className={filter === id ? 'is-active' : ''} onClick={() => setFilter(id)}>
              {id === 'all' ? 'All' : id === 'unread' ? 'Unread' : id === 'direct' ? 'Direct' : 'Groups'}
            </button>
          ))}
        </div>
        {(home?.requests ?? []).length > 0 && (
          <div className="bcc-requests">
            <p>Message requests</p>
            {home!.requests.map((req) => (
              <div key={req.id} className="bcc-request">
                <strong>{req.title}</strong>
                <span>{req.preview || 'Wants to start a conversation'}</span>
                <div>
                  <button type="button" onClick={() => void respondChatRequest(req.id, true).then(() => openThread(req.id))}>Accept</button>
                  <button type="button" onClick={() => void respondChatRequest(req.id, false).then(() => refreshHome())}>Decline</button>
                </div>
              </div>
            ))}
          </div>
        )}
        <ul className="bcc-rows">
          {rows.map((row) => (
            <li key={row.id}>
              <button type="button" className={`bcc-row${row.id === activeId ? ' is-active' : ''}${row.unread ? ' is-unread' : ''}`} onClick={() => void openThread(row.id)}>
                <span className="bcc-row__title">{row.display_title}</span>
                <span className="bcc-row__meta">{KIND_LABEL[row.kind] ?? row.kind} · {when(row.last_message_at)}</span>
                <span className="bcc-row__preview">{row.last_message_preview || 'No messages yet'}</span>
                {row.unread > 0 && <span className="bcc-badge">{row.unread}</span>}
              </button>
            </li>
          ))}
          {home && rows.length === 0 && (
            <li className="bcc-empty">
              {home.conversations.length === 0
                ? 'No chats yet. Use New chat to message someone, or New group to add several people.'
                : 'No chats match this view.'}
            </li>
          )}
        </ul>
      </aside>

      <div className="bcc-main">
        {!thread && (
          <div className="bcc-start-empty">
            <h2>Start a conversation</h2>
            <p>Choose a chat on the left, or start a new one. A chat message does not change cover.</p>
            <div className="bcc-list__actions">
              <button type="button" className="bcp-button" onClick={() => openComposer('direct')}>New chat</button>
              <button type="button" className="bcp-button bcp-button--outline" onClick={() => openComposer('group')}>New group</button>
            </div>
          </div>
        )}
        {thread && (
          <>
            <header className="bcc-main__head">
              <button type="button" className="bcc-back" onClick={closeThread}>Back to chats</button>
              <div>
                <h2>{thread.conversation.title}</h2>
                <p>
                  {KIND_LABEL[thread.conversation.kind] ?? thread.conversation.kind}
                  {thread.conversation.record_table === 'claims' ? ' · Linked claim' : ''}
                  {' · '}A chat message does not change cover.
                </p>
              </div>
              <div className="bcc-main__actions">
                {canAddPeople && (
                  <button type="button" className="bcp-button bcp-button--outline" onClick={() => openComposer('add')}>Add people</button>
                )}
                <button type="button" className="bcp-button bcp-button--outline" aria-expanded={details} onClick={() => setDetails((v) => !v)}>
                  {details ? 'Hide details' : 'Details'}
                </button>
              </div>
            </header>
            <div className="bcc-log" ref={logRef}>
              {thread.messages.map((msg) => (
                <article key={msg.id} className={`bcc-msg${msg.mine ? ' bcc-msg--mine' : ''}${msg.kind === 'system' ? ' bcc-msg--system' : ''}`}>
                  {msg.kind !== 'system' && <strong>{msg.mine ? 'You' : msg.sender_name}</strong>}
                  {msg.reply_to_id && <span className="bcc-reply">Reply</span>}
                  <p>{msg.body}</p>
                  {msg.attachments.map((file) => (
                    <ChatAttachmentView key={file.id} file={file} />
                  ))}
                  <footer>
                    <time>{when(msg.created_at)}</time>
                    {msg.mine && <span>{msg.read_count > 0 ? 'Read' : 'Sent'}</span>}
                    {msg.reactions.map((r) => <span key={`${r.user_id}-${r.emoji}`}>{r.emoji}</span>)}
                    {msg.kind !== 'system' && (
                      <>
                        <button type="button" onClick={() => setReplyTo(msg)}>Reply</button>
                        <button type="button" onClick={() => void reactToChat(msg.id, '👍').then(() => openThread(thread.conversation.id, false))}>👍</button>
                        <button type="button" onClick={() => void hideChatMessage(msg.id).then(() => openThread(thread.conversation.id, false))}>Delete for me</button>
                      </>
                    )}
                  </footer>
                </article>
              ))}
            </div>
            {thread.conversation.membership === 'requested' ? (
              <div className="bcc-composer">
                <p>Accept this request before you reply.</p>
                <button type="button" className="bcp-button" onClick={() => void respondChatRequest(thread.conversation.id, true).then(() => openThread(thread.conversation.id))}>Accept</button>
              </div>
            ) : (
              <form className="bcc-composer" onSubmit={(e) => void send(e)}>
                {replyTo && (
                  <p className="bcc-replying">
                    Replying to {replyTo.sender_name}: {replyTo.body.slice(0, 80)}
                    <button type="button" onClick={() => setReplyTo(null)}>Cancel</button>
                  </p>
                )}
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message" rows={compact || narrow ? 1 : 3} />
                <div className="bcc-composer__bar">
                  <input ref={fileRef} type="file" hidden accept="image/*,.pdf,.txt,audio/*" onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void send(undefined, file)
                    e.target.value = ''
                  }} />
                  <button type="button" className="bcp-button bcp-button--outline" onClick={() => fileRef.current?.click()} disabled={busy}>Attach</button>
                  <button type="submit" className="bcp-button" disabled={busy || !draft.trim()}>Send</button>
                </div>
              </form>
            )}
          </>
        )}
      </div>

      {details && thread && (
        <aside className="bcc-side">
          <div className="bcc-side__head">
            <h3>People in this chat</h3>
            <button type="button" className="bcp-button bcp-button--outline bcc-side__close" onClick={() => setDetails(false)}>Close details</button>
          </div>
          <ul>
            {thread.participants.map((p) => (
              <li key={p.user_id}>
                {p.name} · {p.role}
                {!p.user_id || p.user_id === me ? null : (
                  <button type="button" onClick={() => void blockChatUser(p.user_id).then(() => setError('This person is blocked from new chats.'))}>Block</button>
                )}
              </li>
            ))}
          </ul>
          {canAddPeople && (
            <button type="button" className="bcp-button" onClick={() => openComposer('add')}>Add people</button>
          )}
          <h3>Linked records</h3>
          {thread.links.length === 0 && !thread.conversation.record_id && <p>No insurance record is linked.</p>}
          {(thread.links.length ? thread.links : thread.conversation.record_id ? [{ record_table: thread.conversation.record_table!, record_id: thread.conversation.record_id }] : []).map((link) => (
            <p key={`${link.record_table}-${link.record_id}`}>{link.record_table} · membership does not open the full record</p>
          ))}
          <button type="button" className="bcp-button bcp-button--outline" onClick={() => void markChatUnread(thread.conversation.id).then(() => refreshHome())}>Mark as unread</button>
        </aside>
      )}

      {composer !== 'none' && (
        <div className="bcc-modal" role="dialog" aria-modal="true" aria-label={composer === 'group' ? 'New group' : composer === 'add' ? 'Add people' : 'New chat'}>
          <div className="bcc-modal__card">
            <h3>{composer === 'group' ? 'New group' : composer === 'add' ? 'Add people' : 'New chat'}</h3>
            <p className="bcc-lead">
              {composer === 'direct' && 'Search by name, then tap a person to open the chat.'}
              {composer === 'group' && 'Name the group, tick the people to include, then create it.'}
              {composer === 'add' && 'Tick people who are not already in this group, then add them.'}
            </p>
            {composer === 'group' && (
              <input value={groupTitle} onChange={(e) => setGroupTitle(e.target.value)} placeholder="Group name" aria-label="Group name" />
            )}
            <input value={peopleQuery} onChange={(e) => setPeopleQuery(e.target.value)} placeholder="Search by name" aria-label="Search by name" />
            <p className="bcc-hint">Phone numbers and emails stay hidden. You can contact people already related to you, or your broker team.</p>
            {pickedPeople.length > 0 && (
              <div className="bcc-picked" aria-label="Selected people">
                {pickedPeople.map((person) => <span key={person.user_id}>{person.name}</span>)}
              </div>
            )}
            <ul>
              {pickable.length === 0 && <li className="bcc-hint">{peopleQuery.trim().length > 0 && peopleQuery.trim().length < 2 ? 'Type at least two letters of a name.' : 'No people match this search.'}</li>}
              {pickable.map((person) => (
                <li key={person.user_id}>
                  {composer === 'direct' ? (
                    <button type="button" onClick={() => void startDirect(person.user_id)}>{person.name}{person.staff ? ' · Broker team' : ''}</button>
                  ) : (
                    <label>
                      <input
                        type="checkbox"
                        checked={picked.includes(person.user_id)}
                        onChange={() => togglePick(person.user_id)}
                      />
                      {person.name}{person.staff ? ' · Broker team' : ''}
                    </label>
                  )}
                </li>
              ))}
            </ul>
            <div className="bcc-composer__bar">
              {composer === 'group' && (
                <button type="button" className="bcp-button" disabled={busy} onClick={() => void startGroup()}>
                  Create group{picked.length ? ` · ${picked.length}` : ''}
                </button>
              )}
              {composer === 'add' && (
                <button type="button" className="bcp-button" disabled={busy} onClick={() => void addPeople()}>
                  Add to group{picked.length ? ` · ${picked.length}` : ''}
                </button>
              )}
              <button type="button" className="bcp-button bcp-button--outline" onClick={() => setComposer('none')}>Close</button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="bcc-error" role="alert">{error}</p>}
    </section>
  )
}
