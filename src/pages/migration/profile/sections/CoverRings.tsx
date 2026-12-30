import { useState } from 'react';
import type { ReactNode } from 'react';
import type { CoverId, CoverSteps, ProfileData } from '../types';
import { BUILDING_FIELDS, CONTENTS_FIELDS, HOME_FIELDS, VEHICLE_FIELDS } from '../options';
import type { FieldDef } from '../options';
import { STEP_PERCENT, coverPercent, isValidQuote } from '../rules';
import { SectionLink, useProfile } from '../shared';

const ICONS = {
  vehicle: 'M5 21H3v-5l4-2 3-6h10l5 6 4 2v5h-2M11 21h10M7 14h18M15.500 8v6M5 21a3 3 0 1 0 6 0a3 3 0 1 0-6 0M21 21a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  contents: 'M7 15v-5a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v5M3 17.500a2.500 2.500 0 0 1 5 0V20h16v-2.500a2.500 2.500 0 0 1 5 0V25H3zM6 25v2.500M26 25v2.500M16 7v13',
  building: 'M4 15L16 5l12 10M7 13v14h18V13M13 27v-8h6v8',
  pet: 'M16 16c-4 0-7 4-7 7.500 0 2 1.500 3.500 3.500 3.500 1.500 0 2-1 3.500-1s2 1 3.500 1c2 0 3.500-1.500 3.500-3.500 0-3.500-3-7.500-7-7.500zM4 15a2.200 2.800 0 1 0 4.400 0a2.200 2.800 0 1 0-4.400 0M9.500 8.500a2.200 3 0 1 0 4.400 0a2.200 3 0 1 0-4.400 0M18.100 8.500a2.200 3 0 1 0 4.400 0a2.200 3 0 1 0-4.400 0M23.600 15a2.200 2.800 0 1 0 4.400 0a2.200 2.800 0 1 0-4.400 0',
  tracker: 'M16 29s9-9 9-16a9 9 0 0 0-18 0c0 7 9 16 9 16zM16 9.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0-7',
};

const FORMS: { id: CoverId; name: string; fields: FieldDef[] }[] = [
  { id: 'vehicle', name: 'Car', fields: VEHICLE_FIELDS },
  { id: 'contents', name: 'Home contents', fields: [...HOME_FIELDS, ...CONTENTS_FIELDS] },
  { id: 'building', name: 'Building', fields: [...HOME_FIELDS, ...BUILDING_FIELDS] },
];

const STEPS: { id: keyof CoverSteps; label: string }[] = [
  { id: 'details', label: 'Profile and details added' },
  { id: 'documents', label: 'Documents uploaded' },
  { id: 'quote', label: 'Quote done' },
  { id: 'picked', label: 'Pick Me selected' },
  { id: 'closed', label: 'Policy closed using BCovered' },
];

const RADIUS = 44;
const LENGTH = 2 * Math.PI * RADIUS;

interface RingItem {
  id: keyof typeof ICONS;
  name: string;
  steps: CoverSteps;
  /** Shown under the first step while the form is part done. */
  note?: string;
  next: ReactNode;
}

export function CoverRings({ data }: { data: ProfileData }) {
  const { Link, basePath, petHref, trackerHref } = useProfile();
  const [openId, setOpenId] = useState<RingItem['id'] | null>(null);
  const button = 'bcp-button bcp-rings__next';

  const hasProfile = !!data.customer.fullName.trim() && !!data.customer.loginEmail.trim();

  const forms = FORMS.map(({ id, name, fields }): RingItem => {
    const item = (data.items ?? []).find((row) => row.itemType === id);
    const source = item
      ? Object.fromEntries(Object.entries(item.details ?? {}).map(([key, value]) => [key, value == null || typeof value === 'object' ? '' : String(value)]))
      : data.answers;
    const added = fields.filter((f) => (source[f.id] ?? data.answers[f.id])?.trim()).length;
    const mine = data.quotes.filter((q) => q.cover === id || q.cover === 'all-in-one');
    const closed = data.closedCovers.includes(id);
    const picked = closed || mine.some((q) => q.offers.some((o) => o.picked));
    const steps: CoverSteps = {
      details: hasProfile && added === fields.length,
      documents: data.documents.some((d) => d.cover === id || d.cover === 'all-in-one'),
      quote: picked || mine.some((q) => isValidQuote(q)),
      picked,
      closed,
    };
    const form = `${basePath}/insured-items?cover=${id}`;
    const next = (
      <>
        {picked && !closed && <p>Your insurer will call you to finalise your insurance.</p>}
        <div className="bcp-rings__actions">
          {!steps.details && <Link href={form} className={button}>Add details</Link>}
          {steps.details && !steps.quote && <Link href={form} className={button}>Compare quotes</Link>}
          {steps.details && steps.quote && !picked && <SectionLink to="quotes" className={button}>Compare quotes</SectionLink>}
          {!steps.documents && <SectionLink to="documents" className="bcp-button bcp-button--outline">Upload documents</SectionLink>}
        </div>
      </>
    );
    return { id, name, steps, next, note: added && added < fields.length ? `${added} of ${fields.length} added so far` : undefined };
  });

  const items: RingItem[] = [
    ...forms,
    { id: 'pet', name: 'Pet', steps: data.petSteps, next: <div className="bcp-rings__actions"><Link href={petHref} className={button}>Open My Pets</Link></div> },
    { id: 'tracker', name: 'Tracker', steps: data.trackerSteps, next: <div className="bcp-rings__actions"><Link href={trackerHref} className={button}>See trackers</Link></div> },
  ];
  const open = items.find((item) => item.id === openId);

  return (
    <section className="bcp-rings" aria-labelledby="bcp-rings">
      <h2 id="bcp-rings">Insurance progress</h2>
      <ul className="bcp-rings__list">
        {items.map(({ id, name, steps }) => {
          const percent = coverPercent(steps);
          return (
            <li key={id}>
              <button
                type="button" className="bcp-rings__item" aria-label={`${name}, ${percent}% done`}
                aria-expanded={openId === id} aria-controls="bcp-ring-steps"
                onClick={() => setOpenId(openId === id ? null : id)}
              >
                <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="50" cy="50" r={RADIUS} className="bcp-ring" />
                  {percent > 0 && (
                    <circle
                      cx="50" cy="50" r={RADIUS} transform="rotate(-90 50 50)"
                      className={`bcp-ring ${percent === 100 ? 'bcp-ring--full' : 'bcp-ring--part'}`}
                      strokeDasharray={`${(percent / 100) * LENGTH} ${LENGTH}`}
                    />
                  )}
                  <path d={ICONS[id]} transform="translate(26 26) scale(1.5)" className="bcp-ring__icon" />
                </svg>
                <span>{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div id="bcp-ring-steps" className="bcp-steps" hidden={!open}>
        {open && (
          <>
            <div className="bcp-steps__head"><h3>{open.name}</h3><strong>{coverPercent(open.steps)}%</strong></div>
            <ul>
              {STEPS.map(({ id, label }) => (
                <li key={id} className={open.steps[id] ? 'bcp-step--done' : undefined}>
                  <svg role="img" aria-label={open.steps[id] ? 'Done' : 'Not done yet'} width="24" height="24" viewBox="0 0 20 20" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="10" cy="10" r="9" />
                    {open.steps[id] && <path d="M5 10.500l3.500 3.500L15 7" />}
                  </svg>
                  <span className="bcp-step__label">{label}{id === 'details' && open.note && <small>{open.note}</small>}</span>
                  <span>{STEP_PERCENT[id]}%</span>
                </li>
              ))}
            </ul>
            {coverPercent(open.steps) < 100 && open.next}
          </>
        )}
      </div>
    </section>
  );
}
