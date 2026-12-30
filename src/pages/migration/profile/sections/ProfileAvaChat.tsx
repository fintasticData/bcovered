import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ProfileAvaMessage } from '../types';
import { Chevron, Status, useAction } from '../shared';
import { askProfileAva, buildAvaMailboxContext, loadProfileAvaChat, saveProfileAvaMessage } from '../profileAva';

export function ProfileAvaChat({
  unreadSubjects, open, onOpenChange,
}: {
  unreadSubjects: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const chat = useAction();
  const [messages, setMessages] = useState<ProfileAvaMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [ready, setReady] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    loadProfileAvaChat()
      .then((rows) => { if (live) { setMessages(rows); setReady(true); } })
      .catch(() => {
        if (!live) return;
        setReady(true);
        chat.say('Saved chat could not be loaded. You can still write to Ava.', true);
      });
    return () => { live = false };
    // Load saved chat once when the mailbox opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length, open]);

  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) window.setTimeout(() => draftRef.current?.focus(), 0);
    wasOpen.current = open;
  }, [open]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const question = draft.trim();
    if (!question) return;
    const ok = await chat.run(async () => {
      const savedUser = await saveProfileAvaMessage('user', question);
      const userRow: ProfileAvaMessage = {
        id: savedUser.id,
        role: 'user',
        body: question,
        createdAt: new Date().toISOString(),
      };
      setMessages((all) => [...all, userRow]);
      setDraft('');
      const context = await buildAvaMailboxContext({ unreadSubjects, recentChat: [...messages, userRow] });
      const reply = await askProfileAva(question, context.prompt);
      const savedAva = await saveProfileAvaMessage('ava', reply, context.note);
      setMessages((all) => [...all, {
        id: savedAva.id,
        role: 'ava',
        body: reply,
        contextNote: context.note,
        createdAt: new Date().toISOString(),
      }]);
    }, '', 'Ava could not reply just now.');
    return ok;
  };

  return (
    <aside ref={panelRef} id="profile-ava" className={`bcp-ava${open ? '' : ' bcp-ava--collapsed'}`} aria-labelledby="bcp-ava-title">
      <button type="button" className="bcp-community-toggle" aria-expanded={open} aria-controls="profile-ava-body" onClick={() => onOpenChange(!open)}>
        <span>
          <strong id="bcp-ava-title">Ava</strong>
          <small>{open ? 'Hide this chat' : 'Show Ava'}</small>
        </span>
        <span className="bcp-community-toggle__action">{open ? 'Hide' : 'Show'}<Chevron open={open} /></span>
      </button>
      {open && (
        <div id="profile-ava-body" className="bcp-ava__body">
          <p className="bcp-muted">Ask about your mail, community posts, or quotes. Chats are saved so Ava can refer back. She sees subjects and titles only, with personal numbers removed.</p>
          <div className="bcp-ava__log" role="log" aria-live="polite">
            {!ready && <p className="bcp-muted">Loading saved chat…</p>}
            {ready && !messages.length && <p className="bcp-panel">Ask Ava about a message, a community post, or how to write to another member.</p>}
            {messages.map((m) => (
              <article key={m.id} className={`bcp-ava__msg${m.role === 'ava' ? ' bcp-ava__msg--ava' : ''}`}>
                <strong>{m.role === 'ava' ? 'Ava' : 'You'}</strong>
                <p>{m.body.replace(/\*\*/g, '')}</p>
                {m.contextNote && <p className="bcp-muted">{m.contextNote}</p>}
              </article>
            ))}
            <div ref={endRef} />
          </div>
          <form className="bcp-form" onSubmit={(e) => void send(e)}>
            <div className="bcp-field">
              <label htmlFor="bcp-ava-draft">Message Ava</label>
              <textarea ref={draftRef} id="bcp-ava-draft" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} required />
            </div>
            <Status message={chat.message} failed={chat.failed} />
            <div className="bcp-actions">
              <button type="submit" className="bcp-button" disabled={chat.busy || !draft.trim()}>Send to Ava</button>
              <button type="button" className="bcp-button bcp-button--outline" onClick={() => onOpenChange(false)}>Hide</button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
