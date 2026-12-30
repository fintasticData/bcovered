import { createContext, useContext, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import type { SectionId } from './types';

export interface LinkProps {
  href: string;
  className?: string;
  children?: ReactNode;
  role?: string;
  'aria-current'?: 'page';
  'aria-selected'?: boolean;
}

interface ProfileContextValue {
  basePath: string;
  assetPath: string;
  petHref: string;
  trackerHref: string;
  Link: ComponentType<LinkProps>;
  navigate?: (href: string) => void;
}

const PlainLink = (props: LinkProps) => <a {...props} />;

export const ProfileContext = createContext<ProfileContextValue>({
  basePath: '/account',
  assetPath: '/profile',
  petHref: '/pets/my',
  trackerHref: '/cartrack',
  Link: PlainLink,
});

export const useProfile = () => useContext(ProfileContext);

export function SectionLink({ to, ...rest }: Omit<LinkProps, 'href'> & { to: SectionId }) {
  const { Link, basePath } = useProfile();
  return <Link href={to === 'front' ? basePath : `${basePath}/${to}`} {...rest} />;
}

/** Runs an action, blocks double clicks and keeps a message for screen readers and customers. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const say = (text: string, isError = false) => {
    setMessage(text);
    setFailed(isError);
  };

  const run = async (task: () => Promise<unknown>, done = '', problem = 'That did not work. Please try again.') => {
    if (busy) return false;
    setBusy(true);
    say('');
    try {
      await task();
      say(done);
      return true;
    } catch (err) {
      const detail = err instanceof Error ? err.message.trim() : '';
      say(detail || problem, true);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { busy, message, failed, run, say };
}

export function Status({ message, failed }: { message: string; failed?: boolean }) {
  return (
    <p role="status" className={`bcp-status${failed ? ' bcp-status--error' : ''}`} hidden={!message}>
      {message}
    </p>
  );
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Chevron = ({ open }: { open?: boolean }) => (
  <svg className={`bcp-chevron${open ? ' bcp-chevron--open' : ''}`} aria-hidden="true" width="22" height="22" viewBox="0 0 20 20" {...stroke}>
    <path d="M4 7l6 6 6-6" />
  </svg>
);

export const Arrow = ({ back }: { back?: boolean }) => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" {...stroke}>
    <path d={back ? 'M20 12H4M10 6l-6 6 6 6' : 'M4 12h16M14 6l6 6-6 6'} />
  </svg>
);

export const ComposeIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" {...stroke}>
    <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
    <path d="M13.5 6.5l3 3" />
  </svg>
);

export const CreatePostIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" {...stroke}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const AvaIcon = () => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" {...stroke}>
    <path d="M5 6.5A3.5 3.5 0 0 1 8.5 3h7A3.5 3.5 0 0 1 19 6.5v5A3.5 3.5 0 0 1 15.5 15H11l-4 4v-4H8.5A3.5 3.5 0 0 1 5 11.5z" />
  </svg>
);
