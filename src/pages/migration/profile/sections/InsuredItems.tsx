import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Answers, CoverId, PolicyMode, ProfileActions, VehicleCatalogue } from '../types';
import {
  BUILDING_FIELDS, CONTENTS_FIELDS, COVER_IDS, COVER_NAMES, HOME_FIELDS, VEHICLE_FIELDS, vehicleYears,
} from '../options';
import type { FieldDef } from '../options';
import { Chevron, Status, useAction, useProfile } from '../shared';

interface Props {
  answers: Answers;
  onChange: (answers: Answers) => void;
  actions: ProfileActions;
  catalogue: VehicleCatalogue;
  /** Opens this cover first and moves to it. */
  cover?: string;
  allInOneVisible?: boolean;
}

/** Changing one of these clears everything after it. */
const VEHICLE_CHAIN = ['vehicleYear', 'vehicleMake', 'vehicleModel', 'vehicleVariant'];

/** Loads one dropdown's options and ignores answers that arrive after the question changed. */
function useOptions(key: string, load: (() => Promise<string[]>) | null) {
  const [state, setState] = useState<{ key: string; options: string[]; failed: boolean; loading: boolean }>({ key: '', options: [], failed: false, loading: false });
  useEffect(() => {
    if (!load) {
      setState({ key, options: [], failed: false, loading: false });
      return;
    }
    let current = true;
    setState({ key, options: [], failed: false, loading: true });
    load()
      .then((options) => current && setState({ key, options, failed: false, loading: false }))
      .catch(() => current && setState({ key, options: [], failed: true, loading: false }));
    return () => { current = false; };
    // The key describes everything load depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state.key === key ? state : { key, options: [] as string[], failed: false, loading: Boolean(load) };
}

export function InsuredItems({ answers, onChange, actions, catalogue, cover, allInOneVisible = true }: Props) {
  const startCover = COVER_IDS.find((id) => id === cover);
  const { assetPath } = useProfile();
  const [mode, setMode] = useState<PolicyMode>('separate');
  const [openCover, setOpenCover] = useState<CoverId | null>(startCover ?? 'vehicle');
  const [allOpen, setAllOpen] = useState(true);
  const [included, setIncluded] = useState<CoverId[]>(COVER_IDS);

  const { vehicleYear: year = '', vehicleMake: make = '', vehicleModel: model = '' } = answers;
  const makes = useOptions(`makes|${year}`, year ? () => catalogue.makes(year) : null);
  const models = useOptions(`models|${year}|${make}`, year && make ? () => catalogue.models(year, make) : null);
  const variants = useOptions(`variants|${year}|${make}|${model}`, year && make && model ? () => catalogue.variants(year, make, model) : null);
  const years = useMemo(() => vehicleYears(), []);
  const vehicleOptions: Record<string, string[]> = {
    vehicleYear: years, vehicleMake: makes.options, vehicleModel: models.options, vehicleVariant: variants.options,
  };
  const vehicleLists: Record<string, { loading: boolean; failed: boolean; ready: boolean }> = {
    vehicleMake: { loading: makes.loading, failed: makes.failed, ready: Boolean(year) },
    vehicleModel: { loading: models.loading, failed: models.failed, ready: Boolean(year && make) },
    vehicleVariant: { loading: variants.loading, failed: variants.failed, ready: Boolean(year && make && model) },
  };
  const listFailed = makes.failed || models.failed || variants.failed;

  useEffect(() => {
    if (!startCover) return;
    const heading = document.getElementById(`cover-heading-${startCover}`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  }, [startCover]);

  const setAnswer = (id: string, value: string) => {
    const next = { ...answers, [id]: value };
    const at = VEHICLE_CHAIN.indexOf(id);
    if (at >= 0) VEHICLE_CHAIN.slice(at + 1).forEach((later) => { next[later] = ''; });
    onChange(next);
  };

  const renderField = (field: FieldDef, scope: string) => {
    const id = `${scope}-${field.id}`;
    const value = answers[field.id] ?? '';
    if (field.kind === 'text') {
      return (
        <div key={id} className="bcp-field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id} type="text" value={value} placeholder={field.prompt}
            inputMode={field.id === 'buildingValue' ? 'numeric' : undefined}
            autoComplete={field.id === 'address' ? 'street-address' : undefined}
            onChange={(e) => setAnswer(field.id, e.target.value)}
          />
        </div>
      );
    }
    const list = field.options ?? vehicleOptions[field.id] ?? [];
    const catalogue = vehicleLists[field.id];
    const typeInstead = Boolean(catalogue?.ready && !catalogue.loading && (catalogue.failed || list.length === 0));
    if (typeInstead) {
      return (
        <div key={id} className="bcp-field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id} type="text" value={value} placeholder={`Type your ${field.label.replace('Vehicle ', '').toLowerCase()}`}
            onChange={(e) => setAnswer(field.id, e.target.value)}
          />
        </div>
      );
    }
    // Keep a saved answer visible while its list is still loading.
    const options = value && !list.includes(value) ? [value, ...list] : list;
    return (
      <div key={id} className="bcp-field">
        <label htmlFor={id}>{field.label}</label>
        <span className="bcp-select">
          <select id={id} value={value} disabled={!options.length || Boolean(catalogue && !catalogue.ready)} onChange={(e) => setAnswer(field.id, e.target.value)}>
            <option value="">{catalogue?.loading ? 'Loading…' : field.prompt}</option>
            {options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <Chevron />
        </span>
      </div>
    );
  };

  const vehicleLine = year && make && model ? `${year} ${make} ${model}` : 'Add your vehicle';
  const covers: { id: CoverId; summary: string; cta: string; fields: FieldDef[] }[] = [
    { id: 'vehicle', summary: vehicleLine, cta: 'Compare car quotes', fields: VEHICLE_FIELDS },
    { id: 'contents', summary: 'Furniture, appliances, electronics and valuables', cta: 'Compare contents quotes', fields: [...HOME_FIELDS, ...CONTENTS_FIELDS] },
    { id: 'building', summary: 'The physical structure of your home', cta: 'Compare building quotes', fields: [...HOME_FIELDS, ...BUILDING_FIELDS] },
  ];

  const allGroups: { title: string; fields: FieldDef[] }[] = [];
  if (included.includes('vehicle')) allGroups.push({ title: 'Vehicle', fields: VEHICLE_FIELDS });
  if (included.includes('contents') || included.includes('building')) {
    allGroups.push({
      title: 'Your home',
      fields: [
        ...HOME_FIELDS,
        ...(included.includes('contents') ? CONTENTS_FIELDS : []),
        ...(included.includes('building') ? BUILDING_FIELDS : []),
      ],
    });
  }

  const shared = { answers, actions, mode };

  return (
    <section aria-label="Insured items" className="bcp-stack">
      {allInOneVisible && (
        <div role="group" aria-label="Policy type" className="bcp-switch">
          <button type="button" aria-pressed={mode === 'separate'} onClick={() => setMode('separate')}>Separate policies</button>
          <button type="button" aria-pressed={mode === 'all-in-one'} onClick={() => setMode('all-in-one')}>All-in-one policy</button>
        </div>
      )}
      <Status failed message={listFailed ? 'We could not load the vehicle list. Please refresh the page.' : ''} />

      {mode === 'separate' && covers.map((c) => (
        <CoverPanel
          key={c.id} id={c.id} title={COVER_NAMES[c.id]} summary={c.summary} cta={c.cta} covers={[c.id]}
          art={<img src={`${assetPath}/cover-${c.id}.png`} alt="" />}
          open={openCover === c.id} onToggle={() => setOpenCover(openCover === c.id ? null : c.id)}
          fieldIds={c.fields.map((f) => f.id)} {...shared}
        >
          <div className="bcp-fields">{c.fields.map((f) => renderField(f, c.id))}</div>
        </CoverPanel>
      ))}

      {allInOneVisible && mode === 'all-in-one' && (
        <CoverPanel
          id="all" title={COVER_NAMES['all-in-one']} summary="One policy, and you fill in your home details once"
          cta="Compare all-in-one quotes" covers={included}
          art={<span className="bcp-art-pair"><img src={`${assetPath}/cover-building.png`} alt="" /><img src={`${assetPath}/cover-vehicle.png`} alt="" /></span>}
          open={allOpen} onToggle={() => setAllOpen(!allOpen)}
          fieldIds={allGroups.flatMap((g) => g.fields.map((f) => f.id))} {...shared}
        >
          <fieldset className="bcp-plain">
            <legend>What should this policy cover?</legend>
            <div className="bcp-checks">
              {COVER_IDS.map((id) => (
                <label key={id} className="bcp-check">
                  <input
                    type="checkbox" checked={included.includes(id)}
                    onChange={() => setIncluded(COVER_IDS.filter((c) => (c === id ? !included.includes(c) : included.includes(c))))}
                  />
                  {COVER_NAMES[id]}
                </label>
              ))}
            </div>
          </fieldset>
          {allGroups.map((g) => (
            <div key={g.title}>
              <h3>{g.title}</h3>
              <div className="bcp-fields">{g.fields.map((f) => renderField(f, 'all'))}</div>
            </div>
          ))}
        </CoverPanel>
      )}
    </section>
  );
}

interface PanelProps {
  id: string;
  title: string;
  summary: string;
  cta: string;
  covers: CoverId[];
  art: ReactNode;
  open: boolean;
  onToggle: () => void;
  fieldIds: string[];
  answers: Answers;
  actions: ProfileActions;
  mode: PolicyMode;
  children: ReactNode;
}

function CoverPanel({ id, title, summary, cta, covers, art, open, onToggle, fieldIds, answers, actions, mode, children }: PanelProps) {
  const { busy, message, failed, run, say } = useAction();
  const done = fieldIds.filter((f) => answers[f]?.trim()).length;
  const ready = fieldIds.length > 0 && done === fieldIds.length;
  const status = !fieldIds.length ? 'Choose what to cover' : ready ? 'Ready to compare' : `${done} of ${fieldIds.length} details added`;

  // Send only the answers this panel asks for.
  const mine = () => Object.fromEntries(fieldIds.map((f) => [f, answers[f] ?? '']));

  const compare = () => {
    if (!ready) return say(fieldIds.length ? 'Add the missing details first.' : 'Choose what to cover first.', true);
    return run(() => actions.startQuote(covers, mode, mine()));
  };

  return (
    <section className="bcp-card">
      <h2 className="bcp-cover__heading">
        <button type="button" id={`cover-heading-${id}`} className="bcp-cover" aria-expanded={open} aria-controls={`cover-${id}`} onClick={onToggle}>
          <span className="bcp-cover__art">{art}</span>
          <span className="bcp-cover__text">
            <span className="bcp-cover__title">{title}</span>
            <span className="bcp-muted">{summary}</span>
            <span className={`bcp-cover__status${ready ? ' bcp-cover__status--ready' : ''}`}>{status}</span>
          </span>
          <Chevron open={open} />
        </button>
      </h2>
      <div id={`cover-${id}`} className="bcp-cover__body" hidden={!open}>
        {children}
        <div className="bcp-actions">
          <button type="button" className="bcp-button bcp-button--primary" disabled={busy} onClick={compare}>{cta}</button>
          <button
            type="button" className="bcp-button bcp-button--outline" disabled={busy}
            onClick={() => run(() => actions.saveAnswers(mine()), 'Details saved.')}
          >
            Save details
          </button>
          <Status message={message} failed={failed} />
        </div>
      </div>
    </section>
  );
}
