import { useState } from 'react';
import type { FormEvent } from 'react';
import type { NotificationSettings, ProfileActions } from '../types';
import { Status, useAction } from '../shared';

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

export function Settings({ notifications, onChange, actions, onSignOut }: Props) {
  const password = useAction();
  const alerts = useAction();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');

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

  return (
    <div className="bcp-stack">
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
    </div>
  );
}
