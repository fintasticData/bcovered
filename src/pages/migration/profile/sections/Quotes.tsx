import type { PendingQuote, PolicyDocument, ProfileActions, QuoteGroup } from '../types';
import { COVER_IDS, COVER_NAMES } from '../options';
import { formatDate, formatQuoteMoney, isValidQuote, QUOTE_VALID_DAYS, validUntil } from '../rules';
import { SectionLink, Status, useAction, useProfile } from '../shared';
import { RecordFiles } from './RecordFiles';

interface Props {
  quotes: QuoteGroup[];
  pending?: PendingQuote[];
  onChange: (quotes: QuoteGroup[]) => void;
  actions: ProfileActions;
  documents?: PolicyDocument[];
  onDocuments?: (documents: PolicyDocument[]) => void;
}

export function Quotes({ quotes, pending = [], onChange, actions, documents = [], onDocuments }: Props) {
  const { Link } = useProfile();
  const valid = quotes.filter((q) => isValidQuote(q));
  const waiting = pending.filter((p) => !valid.some((q) => q.cover === p.cover || q.cover === 'all-in-one'));
  const missing = COVER_IDS.filter((c) => !valid.some((q) => q.cover === c || q.cover === 'all-in-one') && !waiting.some((p) => p.cover === c));

  const markPicked = (groupId: string, offerId: string) =>
    onChange(quotes.map((g) => (g.id !== groupId ? g : { ...g, offers: g.offers.map((o) => (o.id === offerId ? { ...o, picked: true } : o)) })));

  return (
    <div className="bcp-stack">
      <p className="bcp-notice">
        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 4a12 12 0 1 0 0 24 12 12 0 0 0 0-24zM16 10v7l5 3" />
        </svg>
        <span>Quotes are valid for {QUOTE_VALID_DAYS} days. Only valid quotes are shown here. Personal details stay hidden.</span>
      </p>
      {valid.map((group) => <Group key={group.id} group={group} actions={actions} onPicked={markPicked} documents={documents} onDocuments={onDocuments} />)}
      {waiting.map((row) => (
        <section key={row.id} className="bcp-card bcp-card--padded">
          <div className="bcp-quote-empty">
            <div>
              <h2>{COVER_NAMES[row.cover]}</h2>
              <p className="bcp-muted">Your request is with BCovered. We will show insurer prices here when they are ready.</p>
            </div>
            <SectionLink to="insured-items" className="bcp-button bcp-button--outline">Check details</SectionLink>
          </div>
          <RecordFiles kind="quote" id={row.id} title="Files and mail for this quote request" documents={documents} onDocuments={onDocuments} />
        </section>
      ))}
      {missing.map((cover) => (
        <section key={cover} className="bcp-card bcp-card--padded bcp-quote-empty">
          <div>
            <h2>{COVER_NAMES[cover]}</h2>
            <p className="bcp-muted">
              {cover === 'vehicle'
                ? 'No valid quotes. Get motor quotes with Ava. Demo packs are labelled and personal details stay hidden.'
                : 'No valid quotes. Check your details to get new ones.'}
            </p>
          </div>
          {cover === 'vehicle' ? (
            <Link href="/ava/quotes" className="bcp-button bcp-button--outline">Get quotes with Ava</Link>
          ) : (
            <SectionLink to="insured-items" className="bcp-button bcp-button--outline">Check details</SectionLink>
          )}
        </section>
      ))}
    </div>
  );
}

function Group({ group, actions, onPicked, documents, onDocuments }: { group: QuoteGroup; actions: ProfileActions; onPicked: (groupId: string, offerId: string) => void; documents: PolicyDocument[]; onDocuments?: (documents: PolicyDocument[]) => void }) {
  const { busy, message, failed, run } = useAction();
  const picked = group.offers.filter((o) => o.picked).map((o) => o.insurer);
  const demo = Boolean(group.demo || group.demoLabel);

  const pick = async (offerId: string) => {
    if (await run(() => actions.pickQuote(group.id, offerId), '', 'We could not send your choice. Please try again.')) {
      onPicked(group.id, offerId);
    }
  };

  return (
    <section className="bcp-card bcp-card--padded">
      <h2>{COVER_NAMES[group.cover]}</h2>
      {group.demoLabel && <p className="bcp-pill">{group.demoLabel}</p>}
      <p className="bcp-muted">{group.description.replace(/[.\s]*$/, '')}. Quotes are indicative. The insurer confirms your details on the call.</p>
      {group.qeRequestId != null && group.qeRequestId !== '' && (
        <p className="bcp-muted">Quote reference QE{group.qeRequestId}</p>
      )}
      <p className="bcp-quote-dates">Received {formatDate(group.receivedAt)}, valid until {formatDate(validUntil(group.receivedAt))}</p>
      <ul className="bcp-quotes">
        {group.offers.map((o) => (
          <li key={o.id}>
            <strong>{o.insurer}</strong>
            <span>
              {formatQuoteMoney(o.monthlyPremium)} a month
              {o.basicExcess ? ` · excess ${formatQuoteMoney(o.basicExcess)}` : ''}
            </span>
            <button
              type="button" className={`bcp-button ${o.picked ? 'bcp-button--picked' : 'bcp-button--primary'}`}
              disabled={busy || o.picked} aria-label={o.picked ? `${o.insurer} picked` : `Pick ${o.insurer}`}
              onClick={() => pick(o.id)}
            >
              {o.picked ? 'Picked' : 'Pick Me'}
            </button>
          </li>
        ))}
      </ul>
      {(group.unquoted ?? []).length > 0 && (
        <ul className="bcp-quote-unquoted">
          {(group.unquoted ?? []).map((row) => (
            <li key={row.insurer}>
              <strong>{row.insurer}</strong>
              <span>{row.reason}</span>
            </li>
          ))}
        </ul>
      )}
      <Status
        failed={failed}
        message={message || (picked.length
          ? demo
            ? `${picked.join(' and ')} was recorded as a labelled demo pick. This does not bind cover.`
            : `${picked.join(' and ')} will call you to finalise your insurance.`
          : '')}
      />
      <RecordFiles kind="quote" id={group.id} title="Files and mail for this quote" documents={documents} onDocuments={onDocuments} />
    </section>
  );
}
