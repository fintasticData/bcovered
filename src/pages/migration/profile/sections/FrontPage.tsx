import { useEffect, useState } from 'react';
import type { ProfileData, SectionId } from '../types';
import { loadChatUnread } from '../chat/api';
import { isValidQuote } from '../rules';
import { CoverRings } from './CoverRings';
import { Arrow, SectionLink, useProfile } from '../shared';

export function FrontPage({ data, onSignOut, extraLinks }: { data: ProfileData; onSignOut: () => void; extraLinks?: { href: string; label: string }[] }) {
  const { assetPath, Link } = useProfile();
  const unreadCount = data.messages.filter((m) => !m.read).length;
  const [chatUnread, setChatUnread] = useState(0);
  useEffect(() => {
    let live = true;
    const refresh = () => { loadChatUnread().then((n) => { if (live) setChatUnread(n); }).catch(() => undefined); };
    refresh();
    window.addEventListener('bcp-chat-unread-changed', refresh);
    return () => { live = false; window.removeEventListener('bcp-chat-unread-changed', refresh); };
  }, []);
  const unreadAlert = data.notifications.mailAlerts !== false && unreadCount > 0;
  const quotes = data.quotes.filter((q) => isValidQuote(q)).length;
  const pending = data.pending.length;
  const docs = data.documents.length;
  const myItems = data.items ?? [];
  const coveredItems = myItems.filter((item) => item.status === 'covered').length;
  const itemsLine = !myItems.length
    ? 'Add things to insure'
    : coveredItems
      ? `${myItems.length} item${myItems.length === 1 ? '' : 's'} · ${coveredItems} covered`
      : `${myItems.length} item${myItems.length === 1 ? '' : 's'} to insure`;
  const identity = [data.customer.fullName, data.customer.memberMail, data.customer.publicMail || data.customer.loginEmail].filter(Boolean).join(' · ')
    || 'Your name, email and role';

  const tiles: { id: SectionId; title: string; line: string; icon: string; alert?: boolean }[] = [
    { id: 'details', title: 'Profile', line: identity, icon: 'icon-profile.png' },
    { id: 'inbox', title: 'Inbox', line: unreadCount ? `${unreadCount} unread` : 'All read', icon: 'icon-inbox.svg', alert: unreadAlert },
    { id: 'chats', title: 'Chats', line: chatUnread ? `${chatUnread} unread` : 'Broker, groups and claims', icon: 'icon-inbox.svg', alert: chatUnread > 0 },
    { id: 'community', title: 'Community', line: data.latestCommunity || 'News, promotions and updates', icon: 'icon-inbox.svg' },
    { id: 'insured-items', title: 'My items', line: itemsLine, icon: 'icon-insured-items.png' },
    { id: 'calculators', title: 'Calculators', line: 'Premium, cover and value tools', icon: 'icon-quotes.png' },
    { id: 'quotes', title: 'Quotes', line: quotes ? 'Quotes ready to compare' : pending ? 'Request with BCovered' : 'No valid quotes', icon: 'icon-quotes.png' },
    { id: 'documents', title: 'Policy documents', line: docs === 1 ? '1 document saved' : `${docs} documents saved`, icon: 'icon-policy-documents.png' },
    { id: 'settings', title: 'Settings', line: 'Password, users and notifications', icon: 'icon-settings.svg' },
  ];

  return (
    <>
      <CoverRings data={data} />
      <nav aria-label="Profile sections" className="bcp-tiles">
        {tiles.map((t) => (
          <SectionLink key={t.id} to={t.id} className="bcp-tile">
            <img src={`${assetPath}/${t.icon}`} alt="" className="bcp-tile__icon" />
            <span className="bcp-tile__row">
              <span>
                <span className="bcp-tile__title">{t.title}</span>
                <span className={`bcp-tile__line${t.alert ? ' bcp-tile__line--alert' : ''}`}>{t.line}</span>
              </span>
              <Arrow />
            </span>
          </SectionLink>
        ))}
      </nav>
      {extraLinks && extraLinks.length > 0 && (
        <nav aria-label="Your tools" className="bcp-actions" style={{ justifyContent: 'center', marginTop: 24 }}>
          {extraLinks.map((l) => <Link key={l.href} href={l.href} className="bcp-button bcp-button--outline">{l.label}</Link>)}
        </nav>
      )}
      <button type="button" className="bcp-textbutton bcp-center" onClick={onSignOut}>Log out</button>
    </>
  );
}
