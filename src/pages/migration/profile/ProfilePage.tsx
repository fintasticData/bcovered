import { useEffect, useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import type { ProfileActions, ProfileData, SectionId, VehicleCatalogue } from './types';
import { Arrow, ProfileContext, SectionLink, Status, useAction } from './shared';
import type { LinkProps } from './shared';
import { FrontPage } from './sections/FrontPage';
import { Details } from './sections/Details';
import { Inbox } from './sections/Inbox';
import { ChatCentre } from './chat/ChatCentre';
import { InsuredItems } from './sections/InsuredItems';
import { Quotes } from './sections/Quotes';
import { PolicyDocuments } from './sections/PolicyDocuments';
import { Settings } from './sections/Settings';
import { AccountCalculators } from '@/calculators/pages/AccountCalculators';
import './profile.css';

export interface ProfilePageProps {
  /** Which page to show. Take it from the route. */
  section: SectionId;
  /** From ?cover= in the address. Opens that cover on My items. */
  cover?: string;
  /** From ?box=sent|archive|folder. Opens that mailbox view. */
  mailBox?: 'sent' | 'archive' | 'folder';
  /** From ?folder=. Opens a user-created mail folder. */
  mailFolder?: string;
  /** Loaded for the signed-in customer. */
  initialData: ProfileData;
  actions: ProfileActions;
  catalogue: VehicleCatalogue;
  /** Where the front page lives. Sections are basePath/inbox, basePath/quotes and so on. */
  basePath?: string;
  /** Public folder that holds the icons. */
  assetPath?: string;
  /** Where the Pet and Tracker rings go. */
  petHref?: string;
  trackerHref?: string;
  /** Your router's link, if it takes href. Defaults to a plain <a>. */
  Link?: ComponentType<LinkProps>;
  navigate?: (href: string) => void;
  /** Shows the "Open Ava Work" button. */
  workHref?: string;
  extraLinks?: { href: string; label: string }[];
  allInOneVisible?: boolean;
  canPublishCommunity?: boolean;
}

const SECTIONS: { id: Exclude<SectionId, 'front'>; title: string; lead: string }[] = [
  { id: 'details', title: 'Profile', lead: 'The details we hold for you.' },
  { id: 'inbox', title: 'Inbox', lead: 'Private messages, Community posts, and Ava beside your mailbox.' },
  { id: 'chats', title: 'Chats', lead: 'Real-time conversations with your broker, groups and claim rooms. A chat message does not change cover.' },
  { id: 'community', title: 'Community', lead: 'News, promotions and updates for everyone. Personal details stay in your private inbox.' },
  { id: 'insured-items', title: 'My items', lead: 'Add what you own, get quotes from these items, and keep already insured items here.' },
  { id: 'calculators', title: 'Calculators', lead: 'Saved and working calculations. These never change cover, items or claims.' },
  { id: 'quotes', title: 'Quotes', lead: 'Compare freely, then select "Pick Me" on the one you prefer.' },
  { id: 'documents', title: 'Policy documents', lead: 'Already insured? Upload your current policies and keep them all here.' },
  { id: 'settings', title: 'Settings', lead: 'Password, notifications, users and the settings you can apply.' },
];

const PlainLink = (props: LinkProps) => <a {...props} />;

/** Banner and content only. Keep your existing site header and footer around it. */
export function ProfilePage({
  section, cover, mailBox, mailFolder, initialData, actions, catalogue,
  basePath = '/account', assetPath = '/profile', petHref = '/pets/my', trackerHref = '/cartrack',
  Link = PlainLink, navigate, workHref, extraLinks, allInOneVisible = true, canPublishCommunity = false,
}: ProfilePageProps) {
  const [data, setData] = useState(initialData);
  useEffect(() => { setData(initialData); }, [initialData]);
  const session = useAction();
  const context = useMemo(() => ({ basePath, assetPath, petHref, trackerHref, Link, navigate }), [basePath, assetPath, petHref, trackerHref, Link, navigate]);
  const current = SECTIONS.find((s) => s.id === section);
  const unread = data.messages.filter((m) => !m.read).length;
  const mailOpen = section === 'inbox' || section === 'community';
  const chatOpen = section === 'chats';
  const signOut = () => session.run(() => actions.signOut(), '', 'We could not log you out. Please try again.');

  return (
    <ProfileContext.Provider value={context}>
      <div className={`bcp${chatOpen ? ' bcp--chat' : ''}`}>
        <div className="bcp-banner">
          <nav aria-label="Breadcrumb" className="bcp-crumbs">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            {current ? <SectionLink to="front">Profile</SectionLink> : <span>Profile</span>}
            {current && current.id !== 'details' && <><span aria-hidden="true">/</span><span>{current.title}</span></>}
          </nav>
          <h1>{current ? current.title : `Hi, ${data.customer.firstName}`}</h1>
          <p>{current ? current.lead : 'What would you like to do?'}</p>
          <svg className="bcp-wave" aria-hidden="true" viewBox="0 0 1280 172" preserveAspectRatio="none">
            <path fill="#fff" d="M0 170 C160 165 250 120 380 84 C480 56 600 52 750 54 C930 56 1080 62 1280 31 V173 H0 Z" />
            <path fill="#8bd8bd" d="M0 152 C160 130 230 75 350 52 C480 22 600 28 750 32 C930 40 1080 42 1280 5 V32 C1080 63 930 57 750 55 C600 53 480 57 380 85 C250 121 160 166 0 172 Z" />
          </svg>
        </div>

        <div className="bcp-body">
          <Status message={session.message} failed={session.failed} />
          {!current && <FrontPage data={data} onSignOut={signOut} extraLinks={extraLinks} />}
          {current && (
            <>
              <nav aria-label="Profile sections" className="bcp-tabs">
                {SECTIONS.map((s) => (
                  <SectionLink key={s.id} to={s.id} aria-current={s.id === current.id ? 'page' : undefined}>
                    {s.id === 'inbox' && unread ? `${s.title} · ${unread}` : s.title}
                  </SectionLink>
                ))}
              </nav>
              <SectionLink to="front" className="bcp-back"><Arrow back />All sections</SectionLink>
              <div className={mailOpen || chatOpen || section === 'settings' ? 'bcp-mailwide' : 'bcp-narrow'}>
                {section === 'details' && <Details customer={data.customer} workHref={workHref} extraLinks={extraLinks} />}
                {mailOpen && (
                  <Inbox
                    messages={data.messages}
                    actions={actions}
                    canPublish={canPublishCommunity}
                    startTab={section === 'community' ? 'community' : mailBox === 'sent' || mailBox === 'archive' || mailBox === 'folder' ? mailBox : 'inbox'}
                    startFolderId={mailBox === 'folder' ? mailFolder : undefined}
                    mailAlerts={data.notifications.mailAlerts !== false}
                    documents={data.documents}
                    onDocuments={(documents) => setData((d) => ({ ...d, documents }))}
                    onChange={(messages) => setData((d) => ({ ...d, messages }))}
                  />
                )}
                {chatOpen && <ChatCentre />}
                {section === 'insured-items' && (
                  <InsuredItems
                    key={cover}
                    cover={cover}
                    answers={data.answers}
                    items={data.items ?? []}
                    actions={actions}
                    catalogue={catalogue}
                    allInOneVisible={allInOneVisible}
                    onChange={(answers) => setData((d) => ({ ...d, answers }))}
                    onItems={(items) => setData((d) => ({ ...d, items }))}
                    documents={data.documents}
                    onDocuments={(documents) => setData((d) => ({ ...d, documents }))}
                  />
                )}
                {section === 'calculators' && <AccountCalculators items={data.items ?? []} />}
                {section === 'quotes' && <Quotes quotes={data.quotes} pending={data.pending} actions={actions} onChange={(quotes) => setData((d) => ({ ...d, quotes }))} documents={data.documents} onDocuments={(documents) => setData((d) => ({ ...d, documents }))} />}
                {section === 'documents' && <PolicyDocuments documents={data.documents} actions={actions} onChange={(update) => setData((d) => ({ ...d, documents: update(d.documents) }))} />}
                {section === 'settings' && <Settings notifications={data.notifications} actions={actions} onSignOut={signOut} onChange={(notifications) => setData((d) => ({ ...d, notifications }))} />}
              </div>
            </>
          )}
        </div>
      </div>
    </ProfileContext.Provider>
  );
}
