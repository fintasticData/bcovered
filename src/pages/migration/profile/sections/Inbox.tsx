import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { InboxMessage, ProfileActions } from '../types';
import { formatDate } from '../rules';
import { Chevron, SectionLink, Status, useAction, useProfile } from '../shared';
import { Community } from './Community';
import { ProfileAvaChat } from './ProfileAvaChat';
import {
  MAIL_CATEGORIES,
  ensureMyMailbox,
  isMemberAddress,
  listAllMessages,
  searchMembers,
  sendMail,
  type MailCategory,
  type Mailbox,
  type MemberAddress,
} from '../../ava/services/mailbox';

type MailTab = 'inbox' | 'sent' | 'community';

interface Props {
  messages: InboxMessage[];
  onChange: (messages: InboxMessage[]) => void;
  actions: ProfileActions;
  canPublish?: boolean;
  startTab?: MailTab;
  mailAlerts?: boolean;
}

function fromMail(row: Awaited<ReturnType<typeof listAllMessages>>[number]): InboxMessage {
  return {
    id: row.id,
    title: row.subject,
    body: row.body || row.snippet,
    sentAt: row.receivedAt,
    read: row.read,
    fromName: row.fromName || row.fromAddress,
    fromAddress: row.fromAddress,
    folder: row.folder,
    replyable: Boolean(row.meta.internal) || isMemberAddress(row.fromAddress),
    threadId: row.threadId ?? undefined,
    action: row.category === 'quote' ? { label: 'See quotes', section: 'quotes' } : undefined,
  };
}

function notifyUnreadChanged() {
  window.dispatchEvent(new Event('bcp-unread-changed'));
}

export function Inbox({
  messages, onChange, actions, canPublish = false, startTab = 'inbox', mailAlerts = true,
}: Props) {
  const { Link, basePath, navigate } = useProfile();
  const mail = useAction();
  const load = useAction();
  const [memberError, setMemberError] = useState('');
  const [mailbox, setMailbox] = useState<Mailbox | null>(null);
  const [tab, setTab] = useState<MailTab>(startTab);
  const [rows, setRows] = useState<InboxMessage[]>(messages);
  const [openId, setOpenId] = useState<string | null>(null);
  const [compose, setCompose] = useState(false);
  const [to, setTo] = useState('');
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<MailCategory>('general');
  const [members, setMembers] = useState<MemberAddress[]>([]);
  const [membersReady, setMembersReady] = useState(false);

  const reload = async (box: Mailbox) => {
    const all = (await listAllMessages(box)).map(fromMail);
    setRows(all);
    onChange(all.filter((m) => (m.folder ?? 'inbox') === 'inbox'));
    notifyUnreadChanged();
  };

  useEffect(() => {
    setTab(startTab);
    setCompose(false);
  }, [startTab]);

  useEffect(() => {
    let live = true;
    void load.run(async () => {
      const box = await ensureMyMailbox();
      if (!live) return;
      setMailbox(box);
      await reload(box);
    }, '', 'Your mailbox could not be loaded.');
    return () => { live = false };
    // Load the live mailbox once. Profile messages remain the first paint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!compose) return;
    let live = true;
    setMembersReady(false);
    const t = window.setTimeout(() => {
      searchMembers(query)
        .then((found) => {
          if (!live) return;
          setMembers(found);
          setMemberError('');
          setMembersReady(true);
        })
        .catch(() => {
          if (!live) return;
          setMembers([]);
          setMemberError('Members could not be loaded.');
          setMembersReady(true);
        });
    }, 150);
    return () => { live = false; window.clearTimeout(t); };
  }, [compose, query]);

  const folder = tab === 'sent' ? 'sent' : 'inbox';
  const visible = useMemo(
    () => rows.filter((m) => (m.folder ?? 'inbox') === folder),
    [rows, folder],
  );
  const unreadRows = rows.filter((m) => (m.folder ?? 'inbox') === 'inbox' && !m.read);
  const unread = unreadRows.length;
  const unreadSubjects = unreadRows.map((m) => m.title);

  const pickMember = (address: string) => {
    setTo(address);
    setQuery(members.find((m) => m.address === address)?.displayName ?? address);
  };

  const toggle = (message: InboxMessage) => {
    setOpenId(openId === message.id ? null : message.id);
    if (!message.read && (message.folder ?? 'inbox') === 'inbox') {
      setRows((all) => {
        const next = all.map((m) => (m.id === message.id ? { ...m, read: true } : m));
        onChange(next.filter((m) => (m.folder ?? 'inbox') === 'inbox'));
        return next;
      });
      actions.markMessageRead(message.id)
        .then(() => notifyUnreadChanged())
        .catch(() => {
          setRows((all) => {
            const next = all.map((m) => (m.id === message.id ? { ...m, read: false } : m));
            onChange(next.filter((m) => (m.folder ?? 'inbox') === 'inbox'));
            return next;
          });
          mail.say('This message could not be marked as read.', true);
        });
    }
  };

  const startReply = (message: InboxMessage) => {
    setCompose(true);
    setTab('inbox');
    setTo(message.fromAddress ?? '');
    setQuery(message.fromName || message.fromAddress || '');
    setSubject(message.title.startsWith('Re:') ? message.title : `Re: ${message.title}`);
    setBody(`\n\n---\n${message.body}`);
    setCategory('general');
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!mailbox) return;
    const recipients = to.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
    if (!recipients.length || recipients.some((address) => !isMemberAddress(address))) {
      mail.say('Choose a member from the list, or type a member address such as name@mail.bcovered.co.za.', true);
      return;
    }
    const ok = await mail.run(
      () => sendMail(mailbox, { to: recipients, subject, body, category }),
      'Message sent.',
      'The message could not be sent.',
    );
    if (!ok) return;
    setCompose(false);
    setTo('');
    setQuery('');
    setSubject('');
    setBody('');
    setTab('sent');
    await reload(mailbox);
    navigate?.(`${basePath}/inbox?box=sent`);
  };

  const tabClass = (id: MailTab) => `bcp-button${tab === id && !compose ? '' : ' bcp-button--outline'}`;

  return (
    <div className="bcp-mailstage">
      <section aria-label="Mailbox" className="bcp-stack">
        {mailAlerts && unread > 0 && (
          <p className="bcp-alert" role="status">
            You have {unread} unread {unread === 1 ? 'message' : 'messages'}. Open {unread === 1 ? 'it' : 'one'} below to read {unread === 1 ? 'it' : 'them'}.
          </p>
        )}
        <div className="bcp-mailbar" role="tablist" aria-label="Mailbox">
          <Link href={`${basePath}/inbox`} role="tab" aria-selected={tab === 'inbox' && !compose} className={tabClass('inbox')}>
            Inbox{unread ? ` · ${unread}` : ''}
          </Link>
          <Link href={`${basePath}/inbox?box=sent`} role="tab" aria-selected={tab === 'sent' && !compose} className={tabClass('sent')}>Sent</Link>
          <Link href={`${basePath}/community`} role="tab" aria-selected={tab === 'community' && !compose} className={tabClass('community')}>Community</Link>
          <button type="button" className="bcp-button bcp-button--primary" onClick={() => { setCompose(true); setOpenId(null); }}>Compose</button>
        </div>
        <Status message={load.message} failed={load.failed} />
        <Status message={mail.message} failed={mail.failed} />
        {compose && (
          <form className="bcp-card bcp-card--padded bcp-form" onSubmit={(e) => void send(e)}>
            <h2>New message</h2>
            <p className="bcp-muted">Search or choose another member. You can still type a member address.</p>
            <div className="bcp-field">
              <label htmlFor="mail-search">Search members</label>
              <input id="mail-search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" placeholder="Name or address" />
            </div>
            <div className="bcp-field">
              <label htmlFor="mail-pick">Member</label>
              <div className="bcp-select">
                <select id="mail-pick" value={members.some((m) => m.address === to) ? to : ''} onChange={(e) => pickMember(e.target.value)} disabled={!membersReady}>
                  <option value="">{!membersReady ? 'Loading members…' : members.length ? 'Choose a member' : 'No members match this search'}</option>
                  {members.map((m) => <option key={m.address} value={m.address}>{m.displayName} · {m.address}</option>)}
                </select>
                <Chevron />
              </div>
              {memberError && <p className="bcp-status bcp-status--error" role="status">{memberError}</p>}
            </div>
            <div className="bcp-field">
              <label htmlFor="mail-to">To member address</label>
              <input id="mail-to" value={to} onChange={(e) => setTo(e.target.value)} required autoComplete="off" />
            </div>
            <div className="bcp-field">
              <label htmlFor="mail-subject">Subject</label>
              <input id="mail-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </div>
            <div className="bcp-field">
              <label htmlFor="mail-cat">Category</label>
              <select id="mail-cat" value={category} onChange={(e) => setCategory(e.target.value as MailCategory)}>
                {MAIL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div className="bcp-field">
              <label htmlFor="mail-body">Message</label>
              <textarea id="mail-body" rows={8} value={body} onChange={(e) => setBody(e.target.value)} required />
            </div>
            <div className="bcp-actions">
              <button type="submit" className="bcp-button bcp-button--primary" disabled={mail.busy || !mailbox}>Send</button>
              <button type="button" className="bcp-button bcp-button--outline" onClick={() => setCompose(false)}>Cancel</button>
            </div>
          </form>
        )}
        {tab === 'community' && !compose && <Community canPublish={canPublish} />}
        {tab !== 'community' && !compose && (
          <>
            <span role="status" className="bcp-pill">{tab === 'sent' ? `${visible.length} sent` : unread ? `${unread} unread` : 'All read'}</span>
            {load.busy && !mailbox && <p className="bcp-panel">Loading your mailbox…</p>}
            {!load.busy && !visible.length && <p className="bcp-panel">{tab === 'sent' ? 'You have not sent any messages yet.' : 'You have no messages yet.'}</p>}
            {visible.length > 0 && (
              <ul className="bcp-card bcp-messages">
                {visible.map((m) => {
                  const open = openId === m.id;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        className={`bcp-message${m.read || tab === 'sent' ? '' : ' bcp-message--unread'}`}
                        aria-expanded={open}
                        aria-controls={`message-${m.id}`}
                        onClick={() => toggle(m)}
                      >
                        <span aria-hidden="true" className="bcp-message__dot" />
                        <span className="bcp-message__text">
                          <span className="bcp-message__title">{m.title}</span>
                          <span className="bcp-muted">{m.fromName || 'BCovered'}, {formatDate(m.sentAt)}{m.read || tab === 'sent' ? '' : ', unread'}</span>
                        </span>
                        <Chevron open={open} />
                      </button>
                      <div id={`message-${m.id}`} className="bcp-message__body" hidden={!open}>
                        <p>{m.body}</p>
                        {m.action && <SectionLink to={m.action.section} className="bcp-button">{m.action.label}</SectionLink>}
                        {tab === 'inbox' && m.replyable && (
                          <button type="button" className="bcp-button bcp-button--outline" onClick={() => startReply(m)}>Reply</button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </section>
      <ProfileAvaChat unreadSubjects={unreadSubjects} />
    </div>
  );
}
