import type { Customer } from '../types';
import { useProfile } from '../shared';

export function Details({ customer, workHref, extraLinks }: { customer: Customer; workHref?: string; extraLinks?: { href: string; label: string }[] }) {
  const { Link } = useProfile();
  const rows: [string, string | undefined][] = [
    ['Name', customer.fullName],
    ['Login email', customer.loginEmail],
    ['BCovered mailbox', customer.memberMail],
    ['Public mailbox', customer.publicMail || customer.loginEmail],
    ['Role', customer.role],
    ['Workspace', customer.workspace],
  ];
  return (
    <section aria-label="Your details" className="bcp-panel">
      <dl className="bcp-details">
        {rows.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {workHref && <Link href={workHref} className="bcp-button bcp-button--outline">Open Ava Work</Link>}
      {extraLinks?.map((l) => <Link key={l.href} href={l.href} className="bcp-button bcp-button--outline">{l.label}</Link>)}
    </section>
  );
}
