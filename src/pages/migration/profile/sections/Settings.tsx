import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ACCESS_ROLE_LABEL, ACCESS_ROLE_SUMMARY, useSiteAccess } from '@/lib/access';
import { SYSTEMS } from '@/lib/routes';
import { useRestrictedLinks } from '../../lib/useRestrictedLinks';
import { useMigrationSession } from '../../lib/useMigrationSession';
import type { NotificationSettings, ProfileActions } from '../types';
import { Status, useAction } from '../shared';
import { SettingsOps } from './SettingsOps';
import { SettingsUsers } from './SettingsUsers';

interface Props {
  notifications: NotificationSettings;
  onChange: (settings: NotificationSettings) => void;
  actions: ProfileActions;
  onSignOut: () => void;
}

const CHOICES: [keyof NotificationSettings, string][] = [
  ['emailQuotesReady', 'Email me when my quotes are ready'],
  ['mailAlerts', 'Show unread mail alerts on my profile'],
];

type Panel = 'you' | 'users' | 'operations' | 'systems';

export function Settings({ notifications, onChange, actions, onSignOut }: Props) {
  const password = useAction();
  const alerts = useAction();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [params, setParams] = useSearchParams();
  const access = useSiteAccess();
  const session = useMigrationSession();
  const { links } = useRestrictedLinks();

  const panels = useMemo(() => {
    const items: { id: Panel; label: string }[] = [{ id: 'you', label: 'You' }];
    if (access.can('access_admin')) items.push({ id: 'users', label: 'Users and access' });
    if (access.can('website_admin')) items.push({ id: 'operations', label: 'Operations' });
    if (links.length) items.push({ id: 'systems', label: 'Systems' });
    return items;
  }, [access, links.length]);

  const requested = params.get('panel') as Panel | null;
  const panel = panels.some((p) => p.id === requested) ? requested! : 'you';

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (await password.run(() => actions.changePassword(current, next), 'Password updated.', 'We could not update your password. Check your current password and try again.')) {
      setCurrent('');
      setNext('');
    }
  };

  const flip = async (key: keyof NotificationSettings) => {
    const updated = { ...notifications, [key]: !notifications[key] };
    onChange(updated);
    const save = key === 'mailAlerts'
      ? () => actions.saveMailAlerts(updated.mailAlerts)
      : () => actions.saveNotifications(updated);
    if (!(await alerts.run(save, 'Saved.'))) onChange(notifications);
  };

  const openPanel = (id: Panel) => {
    const nextParams = new URLSearchParams(params);
    if (id === 'you') nextParams.delete('panel');
    else nextParams.set('panel', id);
    setParams(nextParams, { replace: true });
  };

  return (
    <div className="bcp-stack">
      {panels.length > 1 && (
        <nav className="bcp-settings-tabs" aria-label="Settings">
          {panels.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`bcp-settings-chip${panel === item.id ? ' is-on' : ''}`}
              aria-current={panel === item.id ? 'page' : undefined}
              onClick={() => openPanel(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}

      {panel === 'you' && (
        <>
          <section className="bcp-card bcp-card--padded" aria-labelledby="bcp-you">
            <h2 id="bcp-you">Your account</h2>
            <dl className="bcp-details">
              <div><dt>Name</dt><dd>{session.name || '—'}</dd></div>
              <div><dt>Login email</dt><dd>{session.email || access.email || '—'}</dd></div>
              <div><dt>Site access</dt><dd>{access.role ? ACCESS_ROLE_LABEL[access.role] : 'Member'}</dd></div>
              {session.roleLabel ? <div><dt>Workspace role</dt><dd>{session.roleLabel}</dd></div> : null}
            </dl>
            {access.role ? <p className="bcp-muted">{ACCESS_ROLE_SUMMARY[access.role]}</p> : <p className="bcp-muted">You can use the public site, Ava and My App.</p>}
          </section>
          <form className="bcp-card bcp-card--padded bcp-form" onSubmit={changePassword}>
            <h2>Change password</h2>
            <div className="bcp-field">
              <label htmlFor="bcp-current">Current password</label>
              <input id="bcp-current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
            <div className="bcp-field">
              <label htmlFor="bcp-new">New password</label>
              <input id="bcp-new" type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <button type="submit" className="bcp-button" disabled={password.busy}>Update password</button>
            <Status message={password.message} failed={password.failed} />
          </form>
          <section className="bcp-card bcp-card--padded" aria-labelledby="bcp-notifications">
            <h2 id="bcp-notifications">Notifications</h2>
            {CHOICES.map(([key, label]) => (
              <label key={key} className="bcp-toggle">
                <input type="checkbox" checked={Boolean(notifications[key])} disabled={alerts.busy} onChange={() => flip(key)} />
                {label}
              </label>
            ))}
            <Status message={alerts.message} failed={alerts.failed} />
          </section>
          <button type="button" className="bcp-textbutton" onClick={onSignOut}>Log out</button>
        </>
      )}

      {panel === 'users' && <SettingsUsers selfId={session.authUserId} />}
      {panel === 'operations' && <SettingsOps />}
      {panel === 'systems' && (
        <section className="bcp-card bcp-card--padded" aria-labelledby="bcp-systems">
          <h2 id="bcp-systems">Systems</h2>
          <p className="bcp-muted">Open the restricted areas this login can use.</p>
          <nav className="bcp-settings-links" aria-label="Systems">
            {links.map((link) => <Link key={link.to} to={link.to}>{link.label}</Link>)}
            <Link to={SYSTEMS}>All systems</Link>
          </nav>
        </section>
      )}
    </div>
  );
}
