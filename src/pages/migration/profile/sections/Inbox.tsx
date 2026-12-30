import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { InboxMessage, PolicyDocument, ProfileActions } from '../types';
import { ACCEPTED_FILES, fileProblem, formatSize } from '../rules';
import {
  attachMailDocuments,
  findOwnSentMessage,
  linkRecord,
  listMailAttachments,
  loadLinkTargets,
  isImageFile,
  mailAttachmentUrl,
  openMailAttachment,
  saveMailAttachment,
  uploadProfileFiles,
  type LinkTargets,
  type RecordKind,
} from '../attachments';
import { AttachmentPreview } from './AttachmentPreview';
import { RecordLinkBar } from './RecordFiles';
import { AvaIcon, ComposeIcon, CreatePostIcon, SectionLink, Status, useAction, useProfile } from '../shared';
import { Community } from './Community';
import { ProfileAvaChat } from './ProfileAvaChat';
import { PeoplePicker } from '../../ava/components/PeoplePicker';
import {
  MAIL_CATEGORIES,
  createMailFolder,
  deleteMailFolder,
  ensureMyMailbox,
  fileMailMessage,
  fileMailMessages,
  isMemberAddress,
  listAllMessages,
  listMailFolders,
  renameMailFolder,
  sendMail,
  setMailRead,
  type MailCategory,
  type MailUserFolder,
  type Mailbox,
} from '../../ava/services/mailbox';

type MailTab = 'inbox' | 'sent' | 'community' | 'archive' | 'folder';

interface Props {
  messages: InboxMessage[];
  onChange: (messages: InboxMessage[]) => void;
  actions: ProfileActions;
  canPublish?: boolean;
  startTab?: MailTab;
  startFolderId?: string;
  mailAlerts?: boolean;
  documents?: PolicyDocument[];
  onDocuments?: (documents: PolicyDocument[]) => void;
}

const ZA = 'Africa/Johannesburg';

function zaDayKey(value: string | Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZA, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(value));
}

function formatMailListWhen(value: string) {
  const date = new Date(value);
  if (zaDayKey(date) === zaDayKey(new Date())) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: ZA, hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(date);
  }
  const sameYear = zaDayKey(date).slice(0, 4) === zaDayKey(new Date()).slice(0, 4);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: ZA, day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date);
}

function formatMailFullWhen(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: ZA,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
}

function initials(label: string) {
  const clean = label.replace(/@.*/, '').replace(/[._-]+/g, ' ').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function preview(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function correspondent(message: InboxMessage, tab: MailTab) {
  if (tab === 'sent' || message.folder === 'sent' || message.filedFrom === 'sent') {
    const to = message.toAddresses ?? [];
    if (!to.length) return 'You';
    return to[0];
  }
  return message.fromName || message.fromAddress || 'BCovered';
}

function listWho(message: InboxMessage, tab: MailTab) {
  if (tab === 'sent' || message.folder === 'sent' || message.filedFrom === 'sent') {
    const to = message.toAddresses ?? [];
    if (!to.length) return 'You';
    return to.length === 1 ? `To ${to[0]}` : `To ${to[0]} +${to.length - 1}`;
  }
  return correspondent(message, tab);
}

function fromMail(row: Awaited<ReturnType<typeof listAllMessages>>[number]): InboxMessage {
  return {
    id: row.id,
    title: row.subject,
    body: row.body || row.snippet,
    snippet: row.snippet,
    sentAt: row.receivedAt,
    read: row.read,
    fromName: row.fromName || row.fromAddress,
    fromAddress: row.fromAddress,
    toAddresses: row.meta.mail_to?.length ? row.meta.mail_to : row.toAddresses,
    ccAddresses: row.meta.cc ?? [],
    folder: row.folder,
    userFolderId: row.userFolderId,
    filedFrom: row.filedFrom,
    replyable: Boolean(row.meta.internal) || isMemberAddress(row.fromAddress),
    threadId: row.threadId ?? undefined,
    action: row.category === 'quote' ? { label: 'See quotes', section: 'quotes' } : undefined,
  };
}

function notifyUnreadChanged() {
  window.dispatchEvent(new Event('bcp-unread-changed'));
}

export function Inbox({
  messages, onChange, actions, canPublish = false, startTab = 'inbox', startFolderId, mailAlerts = true,
  documents = [], onDocuments,
}: Props) {
  const { Link, basePath, navigate } = useProfile();
  const mail = useAction();
  const load = useAction();
  const [mailbox, setMailbox] = useState<Mailbox | null>(null);
  const [tab, setTab] = useState<MailTab>(startTab);
  const [rows, setRows] = useState<InboxMessage[]>(messages);
  const [openId, setOpenId] = useState<string | null>(null);
  const [compose, setCompose] = useState(false);
  const [composingPost, setComposingPost] = useState(false);
  const [avaOpen, setAvaOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1100px)').matches);
  const [composeKind, setComposeKind] = useState<'new' | 'reply'>('new');
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [to, setTo] = useState<string[]>([]);
  const [cc, setCc] = useState<string[]>([]);
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<MailCategory>('general');
  const [folders, setFolders] = useState<MailUserFolder[]>([]);
  const [folderId, setFolderId] = useState<string | null>(startFolderId ?? null);
  const [newFolder, setNewFolder] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [pickedDocs, setPickedDocs] = useState<string[]>([]);
  const [linkKind, setLinkKind] = useState<RecordKind | ''>('');
  const [linkId, setLinkId] = useState('');
  const [targets, setTargets] = useState<LinkTargets | null>(null);

  const withAttachments = async (all: InboxMessage[]) => {
    const files = await listMailAttachments(all.map((m) => m.id)).catch(() => []);
    return all.map((m) => ({
      ...m,
      attachments: files.filter((file) => file.messageId === m.id).map((file) => ({
        id: file.id, fileName: file.fileName, sizeBytes: file.sizeBytes, mimeType: file.mimeType,
      })),
    }));
  };

  const reload = async (box: Mailbox) => {
    const all = await withAttachments((await listAllMessages(box)).map(fromMail));
    setRows(all);
    onChange(all.filter((m) => (m.folder ?? 'inbox') === 'inbox'));
    setFolders(await listMailFolders());
    notifyUnreadChanged();
  };

  useEffect(() => {
    setTab(startTab);
    setFolderId(startFolderId ?? null);
    setCompose(false);
    setComposingPost(false);
    setQuery('');
    setUnreadOnly(false);
    setCreatingFolder(false);
    setRenaming(false);
    setSelectedIds([]);
  }, [startTab, startFolderId]);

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
    void loadLinkTargets().then(setTargets).catch(() => undefined);
  }, [compose]);

  const visible = useMemo(() => {
    if (tab === 'sent') return rows.filter((m) => (m.folder ?? 'inbox') === 'sent');
    if (tab === 'archive') return rows.filter((m) => m.folder === 'archive');
    if (tab === 'folder') return rows.filter((m) => m.folder === 'filed' && m.userFolderId === folderId);
    return rows.filter((m) => (m.folder ?? 'inbox') === 'inbox');
  }, [rows, tab, folderId]);
  const activeFolder = folders.find((f) => f.id === folderId) ?? null;
  const archiveCount = rows.filter((m) => m.folder === 'archive').length;
  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visible.filter((m) => {
      if (tab === 'inbox' && unreadOnly && m.read) return false;
      if (!q) return true;
      return [m.title, m.body, m.snippet, m.fromName, m.fromAddress, ...(m.toAddresses ?? []), ...(m.ccAddresses ?? [])]
        .some((value) => (value ?? '').toLowerCase().includes(q));
    });
  }, [visible, query, tab, unreadOnly]);
  const unreadRows = rows.filter((m) => (m.folder ?? 'inbox') === 'inbox' && !m.read);
  const unread = unreadRows.length;
  const unreadSubjects = unreadRows.map((m) => m.title);

  const resetCompose = () => {
    setTo([]);
    setCc([]);
    setShowCc(false);
    setSubject('');
    setBody('');
    setCategory('general');
    setComposeKind('new');
    setPendingFiles([]);
    setPickedDocs([]);
    setLinkKind('');
    setLinkId('');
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
    const quoted = (message.body || '').split('\n').map((line) => `> ${line}`).join('\n');
    setCompose(true);
    setComposeKind('reply');
    setTab('inbox');
    setTo(message.fromAddress ? [message.fromAddress] : []);
    setCc([]);
    setShowCc(false);
    setSubject(message.title.startsWith('Re:') ? message.title : `Re: ${message.title}`);
    setBody(`\n\nOn ${formatMailFullWhen(message.sentAt)}, ${message.fromName || message.fromAddress || 'BCovered'} wrote:\n${quoted}`);
    setCategory('general');
    setOpenId(null);
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!mailbox) return;
    if (!to.length) {
      mail.say('Add at least one person in To.', true);
      return;
    }
    const problems = pendingFiles.map(fileProblem).filter((p): p is string => p !== null);
    if (problems.length) {
      mail.say(problems.join(' '), true);
      return;
    }
    if (pendingFiles.length + pickedDocs.length > 5) {
      mail.say('You can attach up to 5 files.', true);
      return;
    }
    if (linkKind && !linkId) {
      mail.say('Choose the item, quote or policy to link.', true);
      return;
    }
    let sourceId = '';
    const ok = await mail.run(async () => {
      const sent = await sendMail(mailbox, { to, cc, subject, body, category });
      sourceId = sent.sourceMessageId;
      const uploaded = pendingFiles.length ? await uploadProfileFiles(pendingFiles, false) : [];
      if (uploaded.length) onDocuments?.([...uploaded, ...documents]);
      const documentIds = [...pickedDocs, ...uploaded.map((doc) => doc.id)];
      if (documentIds.length) await attachMailDocuments(sourceId, documentIds);
      if (linkKind && linkId && sourceId) {
        const sentId = await findOwnSentMessage(sourceId);
        if (sentId) await linkRecord('mail', sentId, linkKind, linkId);
        for (const docId of documentIds) await linkRecord('document', docId, linkKind, linkId);
      }
    }, pendingFiles.length || pickedDocs.length ? 'Message sent with attachments.' : 'Message sent.', 'The message could not be sent.');
    if (!ok) return;
    setCompose(false);
    resetCompose();
    setTab('sent');
    await reload(mailbox);
    navigate?.(`${basePath}/inbox?box=sent`);
  };

  const folderClass = (id: MailTab) => `bcp-mailbox-folder${tab === id && !compose ? ' is-active' : ''}`;
  const fileClass = (on: boolean) => `bcp-mailbox-file${on && !compose ? ' is-active' : ''}`;
  const fileMessage = async (message: InboxMessage, dest: 'inbox' | 'archive' | 'folder', nextFolderId?: string) => {
    if (!mailbox) return;
    const ok = await mail.run(
      () => fileMailMessage(message.id, dest, nextFolderId),
      dest === 'archive' ? 'Moved to Archive.' : dest === 'folder' ? 'Moved to folder.' : message.filedFrom === 'sent' ? 'Moved back to Sent.' : 'Moved back to Inbox.',
      'The message could not be moved.',
    );
    if (!ok) return;
    setOpenId(null);
    await reload(mailbox);
  };
  const addFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!mailbox) return;
    const name = newFolder.trim();
    if (!name) return mail.say('Give the folder a name.', true);
    let createdId = '';
    const ok = await mail.run(async () => {
      createdId = (await createMailFolder(name)).id;
    }, 'Folder created.', 'The folder could not be created.');
    if (!ok || !createdId) return;
    setNewFolder('');
    setCreatingFolder(false);
    await reload(mailbox);
    setTab('folder');
    setFolderId(createdId);
    navigate?.(`${basePath}/inbox?box=folder&folder=${createdId}`);
  };
  const saveRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!mailbox || !folderId) return;
    const name = renameValue.trim();
    if (!name) return mail.say('Give the folder a name.', true);
    const ok = await mail.run(() => renameMailFolder(folderId, name), 'Folder renamed.', 'The folder could not be renamed.');
    if (!ok) return;
    setRenaming(false);
    await reload(mailbox);
  };
  const removeFolder = async () => {
    if (!mailbox || !folderId) return;
    const ok = await mail.run(() => deleteMailFolder(folderId), 'Folder removed. Messages went back to Inbox or Sent.', 'The folder could not be removed.');
    if (!ok) return;
    setTab('inbox');
    setFolderId(null);
    await reload(mailbox);
    navigate?.(`${basePath}/inbox`);
  };
  const showCreate = canPublish && tab === 'community' && !compose;
  const openCompose = () => {
    setCompose(true);
    setOpenId(null);
    setComposingPost(false);
    resetCompose();
  };
  const toggleCreatePost = () => {
    const next = !composingPost;
    setComposingPost(next);
    if (next) window.setTimeout(() => document.getElementById('community-create')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };
  const toggleAva = () => {
    setAvaOpen((open) => {
      const next = !open;
      if (next) window.setTimeout(() => document.getElementById('profile-ava')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
      return next;
    });
  };
  const listCount = tab === 'sent'
    ? `${searched.length} sent`
    : tab === 'archive'
      ? `${searched.length} archived`
      : tab === 'folder'
        ? `${searched.length} in ${activeFolder?.name ?? 'folder'}`
        : unreadOnly
          ? `${searched.length} unread`
          : unread
            ? `${visible.length} messages · ${unread} unread`
            : `${visible.length} ${visible.length === 1 ? 'message' : 'messages'}`;
  const emptyCopy = tab === 'sent'
    ? 'You have not sent any messages yet.'
    : tab === 'archive'
      ? 'Archive is empty. Archive mail from Inbox or Sent to keep this mailbox clear.'
      : tab === 'folder'
        ? 'This folder is empty. Open a message and move it here.'
        : 'You have no messages yet.';
  const showFiles = tab !== 'community' && !compose;
  const selectedVisible = searched.filter((m) => selectedIds.includes(m.id));
  const selectedHidden = selectedIds.filter((id) => !searched.some((m) => m.id === id)).length;
  const allVisibleSelected = searched.length > 0 && selectedVisible.length === searched.length;
  const selectedInboxUnread = selectedVisible.filter((m) => (m.folder ?? 'inbox') === 'inbox' && !m.read).length;
  const selectedInboxRead = selectedVisible.filter((m) => (m.folder ?? 'inbox') === 'inbox' && m.read).length;
  const canRestore = tab === 'archive' || tab === 'folder';
  const restoreLabel = selectedVisible.every((m) => m.filedFrom === 'sent') ? 'Move to Sent' : selectedVisible.every((m) => m.filedFrom !== 'sent') ? 'Move to Inbox' : 'Restore';
  const toggleSelected = (id: string) => {
    setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };
  const toggleSelectAll = () => {
    setSelectedIds(allVisibleSelected ? [] : searched.map((m) => m.id));
  };
  const fileSelected = async (dest: 'inbox' | 'archive' | 'folder', nextFolderId?: string) => {
    if (!mailbox || !selectedIds.length) return;
    const count = selectedIds.length;
    const ok = await mail.run(
      () => fileMailMessages(selectedIds, dest, nextFolderId),
      dest === 'archive'
        ? `${count} ${count === 1 ? 'message' : 'messages'} moved to Archive.`
        : dest === 'folder'
          ? `${count} ${count === 1 ? 'message' : 'messages'} moved to folder.`
          : `${count} ${count === 1 ? 'message' : 'messages'} restored.`,
      'The selected messages could not be moved.',
    );
    if (!ok) return;
    setSelectedIds([]);
    setOpenId(null);
    await reload(mailbox);
  };
  const markSelected = async (read: boolean) => {
    if (!mailbox || !selectedIds.length) return;
    const ids = selectedVisible.filter((m) => (m.folder ?? 'inbox') === 'inbox').map((m) => m.id);
    if (!ids.length) return mail.say('Only Inbox messages can be marked read or unread.', true);
    const ok = await mail.run(
      () => setMailRead(ids, read),
      read ? 'Selected messages marked as read.' : 'Selected messages marked as unread.',
      'The selected messages could not be updated.',
    );
    if (!ok) return;
    setSelectedIds([]);
    await reload(mailbox);
  };

  return (
    <div className="bcp-mailbox-shell">
      <div className="bcp-mail-tools" role="toolbar" aria-label="Mailbox actions">
          <button
            type="button"
            className={`bcp-mail-tool bcp-mail-tool--compose${compose ? ' is-open' : ''}`}
            aria-pressed={compose}
            aria-controls="mail-compose"
            onClick={() => { if (!compose) openCompose(); else document.getElementById('mail-compose')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
          >
            <ComposeIcon />
            <span>{compose ? 'Composing' : 'Compose'}</span>
          </button>
          {showCreate && (
            <button
              type="button"
              className={`bcp-mail-tool${composingPost ? ' is-open' : ''}`}
              aria-expanded={composingPost}
              aria-controls="community-create"
              onClick={toggleCreatePost}
            >
              <CreatePostIcon />
              <span>{composingPost ? 'Hide post' : 'Create post'}</span>
            </button>
          )}
          <button
            type="button"
            className={`bcp-mail-tool${avaOpen ? ' is-open' : ''}`}
            aria-expanded={avaOpen}
            aria-controls="profile-ava"
            onClick={toggleAva}
          >
            <AvaIcon />
            <span>{avaOpen ? 'Hide Ava' : 'Ava'}</span>
          </button>
      </div>
      <div className="bcp-mailstage">
      <section aria-label="Mailbox" className="bcp-stack">
        <div className="bcp-mailbox-head">
          {mailbox && (
            <div className="bcp-mailbox-id">
              <p className="bcp-mailbox-id__label">Your mailbox</p>
              <p className="bcp-mailbox-id__addr">{mailbox.address}</p>
              {mailbox.publicAddress && (
                <p className="bcp-muted">Public mailbox {mailbox.publicAddress}</p>
              )}
            </div>
          )}
        </div>
        {mailAlerts && unread > 0 && !compose && tab === 'inbox' && (
          <p className="bcp-mailbox-note" role="status">
            {unread === 1 ? '1 unread message. Open it below to read it.' : `${unread} unread messages. Open one below to read them.`}
          </p>
        )}
        <div className="bcp-mailbox-folders" role="tablist" aria-label="Mailbox">
          <Link href={`${basePath}/inbox`} role="tab" aria-selected={tab === 'inbox' && !compose} className={folderClass('inbox')}>
            Inbox{unread ? ` · ${unread}` : ''}
          </Link>
          <Link href={`${basePath}/inbox?box=sent`} role="tab" aria-selected={tab === 'sent' && !compose} className={folderClass('sent')}>Sent</Link>
          <Link href={`${basePath}/community`} role="tab" aria-selected={tab === 'community' && !compose} className={folderClass('community')}>Community</Link>
        </div>
        {showFiles && (
          <div className="bcp-mailbox-files" aria-label="Archive and folders">
            <Link href={`${basePath}/inbox?box=archive`} className={fileClass(tab === 'archive')}>
              Archive{archiveCount ? ` · ${archiveCount}` : ''}
            </Link>
            {folders.map((f) => (
              <Link key={f.id} href={`${basePath}/inbox?box=folder&folder=${f.id}`} className={fileClass(tab === 'folder' && folderId === f.id)}>
                {f.name}{f.count ? ` · ${f.count}` : ''}
              </Link>
            ))}
            <button type="button" className="bcp-mailbox-file" onClick={() => { setCreatingFolder((on) => !on); setRenaming(false); }}>
              {creatingFolder ? 'Cancel' : 'New folder'}
            </button>
          </div>
        )}
        {showFiles && creatingFolder && (
          <form className="bcp-mailbox-newfolder" onSubmit={(e) => void addFolder(e)}>
            <label htmlFor="mail-folder-name">Folder name</label>
            <input id="mail-folder-name" value={newFolder} onChange={(e) => setNewFolder(e.target.value)} maxLength={40} placeholder="Quotes" />
            <button type="submit" className="bcp-button" disabled={mail.busy || !mailbox}>Create folder</button>
          </form>
        )}
        {showFiles && tab === 'folder' && activeFolder && (
          <div className="bcp-mailbox-folderbar">
            {renaming ? (
              <form className="bcp-mailbox-newfolder" onSubmit={(e) => void saveRename(e)}>
                <label htmlFor="mail-folder-rename">Rename folder</label>
                <input id="mail-folder-rename" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} maxLength={40} />
                <button type="submit" className="bcp-button" disabled={mail.busy}>Save name</button>
                <button type="button" className="bcp-textbutton" onClick={() => setRenaming(false)}>Cancel</button>
              </form>
            ) : (
              <>
                <p className="bcp-muted">Messages in {activeFolder.name} stay out of Inbox.</p>
                <button type="button" className="bcp-textbutton" onClick={() => { setRenameValue(activeFolder.name); setRenaming(true); }}>Rename</button>
                <button type="button" className="bcp-textbutton" onClick={() => void removeFolder()}>Remove folder</button>
              </>
            )}
          </div>
        )}
        <Status message={load.message} failed={load.failed} />
        <Status message={mail.message} failed={mail.failed} />
        {compose && (
          <form id="mail-compose" className="bcp-card bcp-card--padded bcp-form bcp-mailcompose" onSubmit={(e) => void send(e)}>
            <h2>{composeKind === 'reply' ? 'Reply' : 'New message'}</h2>
            {mailbox && (
              <p className="bcp-mailcompose__from">
                From <strong>{mailbox.address}</strong>
                {mailbox.publicAddress ? <> · also {mailbox.publicAddress}</> : null}
              </p>
            )}
            <p className="bcp-muted">Search by name, BCovered mailbox or public email. Tick more than one person. Mail to either address arrives in the same inbox.</p>
            <PeoplePicker
              variant="profile"
              label="To"
              selected={to}
              blocked={cc}
              onChange={setTo}
              hint="Search, then tick each person. You can also type a comma after a name and keep searching."
            />
            {showCc ? (
              <PeoplePicker
                variant="profile"
                label="CC"
                selected={cc}
                blocked={to}
                onChange={setCc}
              />
            ) : (
              <button type="button" className="bcp-textbutton" onClick={() => setShowCc(true)}>Add CC</button>
            )}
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
              <textarea id="mail-body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} required />
            </div>
            <div className="bcp-field">
              <label htmlFor="mail-files">Attachments</label>
              <input
                id="mail-files"
                type="file"
                multiple
                accept={ACCEPTED_FILES}
                onChange={(e) => {
                  const next = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  setPendingFiles((current) => [...current, ...next].slice(0, 5));
                }}
              />
              <p className="bcp-muted">PDF, JPG or PNG, up to 10 MB each. You can also attach a file already saved on your profile.</p>
              {documents.length > 0 && (
                <label className="bcp-mailbox-move">
                  <span className="bcp-visually-hidden">Attach a saved file</span>
                  <select
                    value=""
                    onChange={(e) => {
                      const id = e.target.value;
                      if (id && !pickedDocs.includes(id)) setPickedDocs((current) => [...current, id].slice(0, 5));
                    }}
                  >
                    <option value="">Attach a saved file</option>
                    {documents.filter((doc) => !pickedDocs.includes(doc.id)).map((doc) => (
                      <option key={doc.id} value={doc.id}>{doc.fileName}</option>
                    ))}
                  </select>
                </label>
              )}
              {(pendingFiles.length > 0 || pickedDocs.length > 0) && (
                <ul className="bcp-attach-list">
                  {pendingFiles.map((file, index) => (
                    <li key={`${file.name}-${index}`}>
                      <span>{file.name}</span>
                      <span className="bcp-muted">{formatSize(file.size)}</span>
                      <button type="button" className="bcp-textbutton" onClick={() => setPendingFiles((current) => current.filter((_, i) => i !== index))}>Remove</button>
                    </li>
                  ))}
                  {pickedDocs.map((id) => {
                    const doc = documents.find((row) => row.id === id);
                    return (
                      <li key={id}>
                        <span>{doc?.fileName ?? 'Saved file'}</span>
                        <button type="button" className="bcp-textbutton" onClick={() => setPickedDocs((current) => current.filter((item) => item !== id))}>Remove</button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="bcp-field">
              <label htmlFor="mail-link-kind">Link to a record</label>
              <select
                id="mail-link-kind"
                value={linkKind}
                onChange={(e) => { setLinkKind(e.target.value as RecordKind | ''); setLinkId(''); }}
              >
                <option value="">Do not link</option>
                <option value="item">Item</option>
                <option value="quote">Quote</option>
                <option value="policy">Policy</option>
              </select>
              {linkKind && (
                <select aria-label="Record to link" value={linkId} onChange={(e) => setLinkId(e.target.value)}>
                  <option value="">Choose one</option>
                  {(linkKind === 'item' ? targets?.items : linkKind === 'quote' ? targets?.quotes : targets?.policies)?.map((row) => (
                    <option key={row.id} value={row.id}>{row.label}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="bcp-actions">
              <button type="submit" className="bcp-button bcp-button--primary" disabled={mail.busy || !mailbox}>Send</button>
              <button type="button" className="bcp-button bcp-button--outline" onClick={() => { setCompose(false); resetCompose(); }}>Cancel</button>
            </div>
          </form>
        )}
        {tab === 'community' && !compose && <Community canPublish={canPublish} composing={composingPost} onComposingChange={setComposingPost} />}
        {tab !== 'community' && !compose && (
          <div className="bcp-card bcp-mailbox">
            <div className="bcp-mailbox-toolbar">
              <label className="bcp-mailbox-search">
                <span className="bcp-visually-hidden">Search messages</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setOpenId(null); }}
                  placeholder="Search mail"
                />
              </label>
              {tab === 'inbox' && (
                <div className="bcp-mailbox-filters" role="group" aria-label="Inbox filter">
                  <button type="button" className={`bcp-mailbox-filter${!unreadOnly ? ' is-active' : ''}`} aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>All</button>
                  <button type="button" className={`bcp-mailbox-filter${unreadOnly ? ' is-active' : ''}`} aria-pressed={unreadOnly} onClick={() => { setUnreadOnly(true); setOpenId(null); }}>Unread</button>
                </div>
              )}
              <p className="bcp-mailbox-count" role="status">{listCount}</p>
            </div>
            {searched.length > 0 && (
              <div className="bcp-mailbox-bulk" role="toolbar" aria-label="Selected messages">
                <label className="bcp-mailcheck">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                  />
                  <span>{allVisibleSelected ? 'Clear selection' : `Select all ${searched.length}`}</span>
                </label>
                {selectedIds.length > 0 && (
                  <>
                    <p className="bcp-mailbox-bulk__count" role="status">
                      {selectedIds.length} selected
                      {selectedHidden ? ` · ${selectedHidden} hidden by search` : ''}
                    </p>
                    {tab !== 'archive' && (
                      <button type="button" className="bcp-button bcp-button--outline" disabled={mail.busy} onClick={() => void fileSelected('archive')}>Archive</button>
                    )}
                    {canRestore && (
                      <button type="button" className="bcp-button bcp-button--outline" disabled={mail.busy} onClick={() => void fileSelected('inbox')}>{restoreLabel}</button>
                    )}
                    {tab === 'inbox' && selectedInboxUnread > 0 && (
                      <button type="button" className="bcp-button bcp-button--outline" disabled={mail.busy} onClick={() => void markSelected(true)}>Mark as read</button>
                    )}
                    {tab === 'inbox' && selectedInboxRead > 0 && (
                      <button type="button" className="bcp-button bcp-button--outline" disabled={mail.busy} onClick={() => void markSelected(false)}>Mark as unread</button>
                    )}
                    {folders.length > 0 && (
                      <label className="bcp-mailbox-move">
                        <span className="bcp-visually-hidden">Move selected to folder</span>
                        <select
                          value=""
                          disabled={mail.busy}
                          onChange={(e) => {
                            const next = e.target.value;
                            if (next) void fileSelected('folder', next);
                          }}
                        >
                          <option value="">Move to folder</option>
                          {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                        </select>
                      </label>
                    )}
                  </>
                )}
              </div>
            )}
            {load.busy && !mailbox && <p className="bcp-mailbox-empty">Loading your mailbox…</p>}
            {!load.busy && !visible.length && (
              <p className="bcp-mailbox-empty">{emptyCopy}</p>
            )}
            {!load.busy && visible.length > 0 && !searched.length && (
              <p className="bcp-mailbox-empty">
                No messages match that search.
                {' '}
                <button type="button" className="bcp-textbutton" onClick={() => { setQuery(''); setUnreadOnly(false); }}>Show all</button>
              </p>
            )}
            {searched.length > 0 && (
              <ul className="bcp-messages">
                {searched.map((m) => {
                  const open = openId === m.id;
                  const who = listWho(m, tab);
                  const avatar = correspondent(m, tab);
                  const unreadRow = tab === 'inbox' && !m.read;
                  return (
                    <li key={m.id} className={`${open ? 'is-open' : ''}${selectedIds.includes(m.id) ? ' is-selected' : ''}`.trim() || undefined}>
                      <div className="bcp-mailrow">
                      <label className="bcp-mailcheck">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(m.id)}
                          onChange={() => toggleSelected(m.id)}
                          aria-label={`Select ${m.title}`}
                        />
                      </label>
                      <button
                        type="button"
                        className={`bcp-message${unreadRow ? ' bcp-message--unread' : ''}${open ? ' bcp-message--open' : ''}`}
                        aria-expanded={open}
                        aria-controls={`message-${m.id}`}
                        onClick={() => toggle(m)}
                      >
                        <span aria-hidden="true" className="bcp-mailrow__avatar">{initials(avatar)}</span>
                        <span className="bcp-message__text">
                          <span className="bcp-mailrow__top">
                            <span className="bcp-mailrow__who">{who}</span>
                            <time dateTime={m.sentAt}>{formatMailListWhen(m.sentAt)}</time>
                          </span>
                          <span className="bcp-message__title">{m.title}{m.attachments?.length ? <span className="bcp-mail-clip"> · {m.attachments.length} file{m.attachments.length === 1 ? '' : 's'}</span> : null}</span>
                          {!open && <span className="bcp-mailrow__snippet">{preview(m.snippet || m.body)}</span>}
                          {unreadRow && <span className="bcp-visually-hidden">unread</span>}
                        </span>
                      </button>
                      </div>
                      <div id={`message-${m.id}`} className="bcp-message__body" hidden={!open}>
                        <dl className="bcp-mailread">
                          <div>
                            <dt>From</dt>
                            <dd>
                              <strong>{m.fromName || 'BCovered'}</strong>
                              {m.fromAddress && m.fromAddress !== m.fromName ? <span>{m.fromAddress}</span> : null}
                            </dd>
                          </div>
                          {m.toAddresses?.length ? (
                            <div>
                              <dt>To</dt>
                              <dd>{m.toAddresses.join(', ')}</dd>
                            </div>
                          ) : null}
                          {m.ccAddresses?.length ? (
                            <div>
                              <dt>CC</dt>
                              <dd>{m.ccAddresses.join(', ')}</dd>
                            </div>
                          ) : null}
                          <div>
                            <dt>Date</dt>
                            <dd><time dateTime={m.sentAt}>{formatMailFullWhen(m.sentAt)}</time></dd>
                          </div>
                        </dl>
                        <p className="bcp-mailread__body">{m.body}</p>
                        {m.attachments?.length ? (
                          <ul className="bcp-attach-list" aria-label="Attachments">
                            {m.attachments.map((file) => (
                              <li key={file.id}>
                                {isImageFile(file.fileName, file.mimeType) && (
                                  <AttachmentPreview
                                    fileName={file.fileName}
                                    mimeType={file.mimeType}
                                    size="card"
                                    loadUrl={() => mailAttachmentUrl(file.id)}
                                    onOpen={() => void openMailAttachment(file.id).catch((err: Error) => mail.say(err.message, true))}
                                  />
                                )}
                                <button type="button" className="bcp-textbutton" onClick={() => void openMailAttachment(file.id).catch((err: Error) => mail.say(err.message, true))}>{file.fileName}</button>
                                <span className="bcp-muted">{formatSize(file.sizeBytes)}</span>
                                <button
                                  type="button"
                                  className="bcp-textbutton"
                                  disabled={mail.busy}
                                  onClick={() => void mail.run(async () => {
                                    const saved = await saveMailAttachment(file.id);
                                    onDocuments?.([saved, ...documents.filter((doc) => doc.id !== saved.id)]);
                                  }, `${file.fileName} saved to your files.`)}
                                >
                                  Save to my files
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {open && <RecordLinkBar sourceKind="mail" sourceId={m.id} />}
                        <div className="bcp-actions">
                          {(tab === 'inbox' || tab === 'archive' || tab === 'folder') && m.replyable && m.filedFrom !== 'sent' && m.folder !== 'sent' && (
                            <button type="button" className="bcp-button" onClick={() => startReply(m)}>Reply</button>
                          )}
                          {m.action && <SectionLink to={m.action.section} className="bcp-button bcp-button--outline">{m.action.label}</SectionLink>}
                          {m.folder !== 'archive' && (
                            <button type="button" className="bcp-button bcp-button--outline" disabled={mail.busy} onClick={() => void fileMessage(m, 'archive')}>Archive</button>
                          )}
                          {(m.folder === 'archive' || m.folder === 'filed') && (
                            <button type="button" className="bcp-button bcp-button--outline" disabled={mail.busy} onClick={() => void fileMessage(m, 'inbox')}>
                              {m.filedFrom === 'sent' ? 'Move to Sent' : 'Move to Inbox'}
                            </button>
                          )}
                          {folders.length > 0 && (
                            <label className="bcp-mailbox-move">
                              <span className="bcp-visually-hidden">Move to folder</span>
                              <select
                                value={m.userFolderId ?? ''}
                                disabled={mail.busy}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  if (next) void fileMessage(m, 'folder', next);
                                }}
                              >
                                <option value="">Move to folder</option>
                                {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                              </select>
                            </label>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>
      <ProfileAvaChat unreadSubjects={unreadSubjects} open={avaOpen} onOpenChange={setAvaOpen} />
      </div>
    </div>
  );
}
