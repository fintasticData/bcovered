import { useEffect, useMemo, useState } from 'react';
import type { Answers, CoverId, PolicyDocument, PolicyMode, ProfileActions, ProfileItem, ProfileItemType, VehicleCatalogue } from '../types';
import { itemImageUrl, loadItemImages, openMailAttachment, openProfileDocument, type ItemImage } from '../attachments';
import { AttachmentPreview } from './AttachmentPreview';
import { RecordFiles } from './RecordFiles';
import {
  BUILDING_FIELDS, CONTENTS_FIELDS, COVER_IDS, COVER_NAMES, HOME_FIELDS, VEHICLE_FIELDS, vehicleYears,
} from '../options';
import type { FieldDef } from '../options';
import { Chevron, Status, useAction, useProfile } from '../shared';

interface Props {
  answers: Answers;
  items: ProfileItem[];
  onChange: (answers: Answers) => void;
  onItems: (items: ProfileItem[]) => void;
  actions: ProfileActions;
  catalogue: VehicleCatalogue;
  /** Opens this cover first and moves to it. */
  cover?: string;
  allInOneVisible?: boolean;
  documents?: PolicyDocument[];
  onDocuments?: (documents: PolicyDocument[]) => void;
}

const VEHICLE_CHAIN = ['vehicleYear', 'vehicleMake', 'vehicleModel', 'vehicleVariant'];
const EQUIPMENT_FIELDS: FieldDef[] = [
  { id: 'itemName', label: 'Item name', prompt: 'For example laptop or camera', kind: 'text' },
  { id: 'itemValue', label: 'Value', prompt: 'R', kind: 'text' },
];
const ADD_TYPES: { id: Exclude<ProfileItemType, 'pet'>; label: string }[] = [
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'contents', label: 'Home contents' },
  { id: 'building', label: 'Building' },
  { id: 'equipment', label: 'Other item' },
];
const TYPE_NAMES: Record<ProfileItemType, string> = {
  vehicle: 'Vehicle',
  contents: 'Home contents',
  building: 'Building',
  pet: 'Pet',
  equipment: 'Other item',
};

function stringifyDetails(details: Record<string, unknown> | undefined): Answers {
  const next: Answers = {};
  Object.entries(details ?? {}).forEach(([key, value]) => {
    if (value == null || typeof value === 'object') return;
    next[key] = String(value);
  });
  return next;
}

function fieldsFor(item: ProfileItem): FieldDef[] {
  if (item.itemType === 'vehicle') return VEHICLE_FIELDS;
  if (item.itemType === 'contents') return [...HOME_FIELDS, ...CONTENTS_FIELDS];
  if (item.itemType === 'building') return [...HOME_FIELDS, ...BUILDING_FIELDS];
  if (item.itemType === 'equipment') return EQUIPMENT_FIELDS;
  return [];
}

function answersFor(item: ProfileItem, profile: Answers, items: ProfileItem[]): Answers {
  const own = stringifyDetails(item.details);
  const filled = fieldsFor(item).some((field) => own[field.id]?.trim());
  const onlyOne = items.filter((row) => row.itemType === item.itemType).length === 1;
  if (filled || !onlyOne || item.itemType === 'pet' || item.itemType === 'equipment') return own;
  if (item.itemType === 'vehicle') {
    return { ...own, ...Object.fromEntries(VEHICLE_FIELDS.map((f) => [f.id, profile[f.id] ?? own[f.id] ?? ''])) };
  }
  if (item.itemType === 'contents' || item.itemType === 'building') {
    const extra = item.itemType === 'contents' ? CONTENTS_FIELDS : BUILDING_FIELDS;
    return {
      ...own,
      ...Object.fromEntries([...HOME_FIELDS, ...extra].map((f) => [f.id, profile[f.id] ?? own[f.id] ?? ''])),
    };
  }
  return own;
}

function itemStatus(item: ProfileItem, values: Answers): string {
  if (item.status === 'covered') return 'Covered';
  if (item.status === 'replaced') return 'Replaced';
  const fields = fieldsFor(item);
  if (!fields.length) return 'Awaiting cover';
  const done = fields.filter((f) => values[f.id]?.trim()).length;
  return done === fields.length ? 'Ready to compare' : done ? `${done} of ${fields.length} details added` : 'Details needed';
}

function coverOf(item: ProfileItem): CoverId | null {
  return COVER_IDS.includes(item.itemType as CoverId) ? (item.itemType as CoverId) : null;
}

function displayLabel(item: ProfileItem): string {
  const raw = item.label.trim();
  const details = stringifyDetails(item.details);
  if (item.itemType === 'vehicle') {
    const named = [details.vehicleYear, details.vehicleMake, details.vehicleModel].filter(Boolean).join(' ');
    if (named) return named;
    if (!raw || /^motor$/i.test(raw)) return 'Covered vehicle';
  }
  return raw || TYPE_NAMES[item.itemType];
}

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

export function InsuredItems({ answers, items, onChange, onItems, actions, catalogue, cover, allInOneVisible = true, documents = [], onDocuments }: Props) {
  const startCover = COVER_IDS.find((id) => id === cover);
  const { assetPath, petHref, Link, basePath } = useProfile();
  const [mode, setMode] = useState<PolicyMode>('separate');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Answers>({});
  const [adding, setAdding] = useState(false);
  const [included, setIncluded] = useState<string[]>([]);
  const addAction = useAction();
  const saveAction = useAction();
  const [itemImages, setItemImages] = useState<Record<string, ItemImage[]>>({});
  const [previewTick, setPreviewTick] = useState(0);

  const selected = items.find((item) => item.id === selectedId) ?? null;
  const { vehicleYear: year = '', vehicleMake: make = '', vehicleModel: model = '' } = draft;
  const makes = useOptions(`makes|${year}`, selected?.itemType === 'vehicle' && year ? () => catalogue.makes(year) : null);
  const models = useOptions(`models|${year}|${make}`, selected?.itemType === 'vehicle' && year && make ? () => catalogue.models(year, make) : null);
  const variants = useOptions(`variants|${year}|${make}|${model}`, selected?.itemType === 'vehicle' && year && make && model ? () => catalogue.variants(year, make, model) : null);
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
    setSelectedId((current) => {
      if (current && items.some((item) => item.id === current) && !startCover) return current;
      const match = startCover ? items.find((item) => item.itemType === startCover && item.status !== 'covered')
        ?? items.find((item) => item.itemType === startCover)
        : undefined;
      const ready = items.find((item) => item.status !== 'covered') ?? items[0];
      return (match ?? items.find((item) => item.id === current) ?? ready ?? null)?.id ?? null;
    });
    setIncluded((ids) => (ids.length ? ids.filter((id) => items.some((item) => item.id === id)) : items.filter((item) => coverOf(item)).map((item) => item.id)));
    // Keep the current item when the list grows after Add item.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startCover, items]);

  useEffect(() => {
    const next = items.find((item) => item.id === selectedId) ?? null;
    setDraft(next ? answersFor(next, answers, items) : {});
    // Load the selected item's saved details into the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    let live = true;
    void loadItemImages(items.map((item) => item.id))
      .then((next) => { if (live) setItemImages(next); })
      .catch(() => { if (live) setItemImages({}); });
    return () => { live = false; };
  }, [items, previewTick]);

  const selectItem = (item: ProfileItem) => {
    setSelectedId(item.id);
    setDraft(answersFor(item, answers, items));
    saveAction.say('');
    window.setTimeout(() => document.getElementById(`my-item-${item.id}`)?.scrollIntoView({ block: 'nearest' }), 0);
  };

  const setAnswer = (id: string, value: string) => {
    const next = { ...draft, [id]: value };
    const at = VEHICLE_CHAIN.indexOf(id);
    if (at >= 0) VEHICLE_CHAIN.slice(at + 1).forEach((later) => { next[later] = ''; });
    setDraft(next);
  };

  const renderField = (field: FieldDef, scope: string, values: Answers, onField: (id: string, value: string) => void) => {
    const id = `${scope}-${field.id}`;
    const value = values[field.id] ?? '';
    if (field.kind === 'text') {
      return (
        <div key={id} className="bcp-field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id} type="text" value={value} placeholder={field.prompt}
            inputMode={field.id === 'buildingValue' || field.id === 'itemValue' ? 'numeric' : undefined}
            autoComplete={field.id === 'address' ? 'street-address' : undefined}
            onChange={(e) => onField(field.id, e.target.value)}
          />
        </div>
      );
    }
    const list = field.options ?? vehicleOptions[field.id] ?? [];
    const catalogueState = vehicleLists[field.id];
    const typeInstead = Boolean(catalogueState?.ready && !catalogueState.loading && (catalogueState.failed || list.length === 0));
    if (typeInstead) {
      return (
        <div key={id} className="bcp-field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id} type="text" value={value} placeholder={`Type your ${field.label.replace('Vehicle ', '').toLowerCase()}`}
            onChange={(e) => onField(field.id, e.target.value)}
          />
        </div>
      );
    }
    const options = value && !list.includes(value) ? [value, ...list] : list;
    return (
      <div key={id} className="bcp-field">
        <label htmlFor={id}>{field.label}</label>
        <span className="bcp-select">
          <select id={id} value={value} disabled={!options.length || Boolean(catalogueState && !catalogueState.ready)} onChange={(e) => onField(field.id, e.target.value)}>
            <option value="">{catalogueState?.loading ? 'Loading…' : field.prompt}</option>
            {options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <Chevron />
        </span>
      </div>
    );
  };

  const replaceItem = (next: ProfileItem) => onItems(items.map((item) => (item.id === next.id ? next : item)));

  const addItem = (itemType: Exclude<ProfileItemType, 'pet'>) =>
    addAction.run(async () => {
      const row = await actions.addItem(itemType);
      onItems([...items, row]);
      setAdding(false);
      setSelectedId(row.id);
      setDraft({});
      setIncluded((ids) => (coverOf(row) ? [...ids, row.id] : ids));
    }, 'Item added.');

  const saveSelected = () => {
    if (!selected) return saveAction.say('Select an item first.', true);
    const fields = fieldsFor(selected);
    const mine = Object.fromEntries(fields.map((f) => [f.id, draft[f.id] ?? '']));
    return saveAction.run(async () => {
      const row = await actions.saveItem(selected.id, mine);
      replaceItem(row);
      onChange({ ...answers, ...mine });
    }, 'Details saved.');
  };

  const compareSelected = () => {
    if (!selected) return saveAction.say('Select an item first.', true);
    const coverId = coverOf(selected);
    if (!coverId) return saveAction.say('Quotes for this item start from My Pets or your broker.', true);
    const fields = fieldsFor(selected);
    const mine = Object.fromEntries(fields.map((f) => [f.id, draft[f.id] ?? '']));
    const ready = fields.every((f) => mine[f.id]?.trim());
    if (!ready) return saveAction.say('Add the missing details first.', true);
    return saveAction.run(async () => {
      const row = await actions.saveItem(selected.id, mine);
      replaceItem(row);
      onChange({ ...answers, ...mine });
      await actions.startQuote([coverId], 'separate', { ...answers, ...mine });
    });
  };

  const compareAll = () => {
    const chosen = items.filter((item) => included.includes(item.id) && coverOf(item));
    const covers = COVER_IDS.filter((id) => chosen.some((item) => item.itemType === id));
    if (!covers.length) return saveAction.say('Choose what to cover first.', true);
    const merged = { ...answers };
    chosen.forEach((item) => Object.assign(merged, answersFor(item, answers, items)));
    Object.assign(merged, draft);
    return saveAction.run(async () => {
      await actions.saveAnswers(merged);
      onChange(merged);
      await actions.startQuote(covers, 'all-in-one', merged);
    });
  };

  const artFor = (item: ProfileItem) => {
    const photo = itemImages[item.id]?.[0];
    if (photo) {
      return (
        <AttachmentPreview
          fileName={photo.fileName}
          mimeType={photo.mimeType}
          size="hero"
          loadUrl={() => itemImageUrl(photo)}
        />
      );
    }
    if (item.itemType === 'pet' || item.itemType === 'equipment') return <img src={`${assetPath}/icon-insured-items.png`} alt="" />;
    return <img src={`${assetPath}/cover-${item.itemType}.png`} alt="" />;
  };

  const openItemImage = (photo: ItemImage) =>
    photo.source === 'document' ? openProfileDocument(photo.id) : openMailAttachment(photo.id);

  const selectedFields = selected ? fieldsFor(selected) : [];
  const selectedValues = selected ? { ...answersFor(selected, answers, items), ...draft } : {};
  const selectedCover = selected ? coverOf(selected) : null;
  const allGroups: { title: string; fields: FieldDef[] }[] = [];
  if (included.some((id) => items.find((item) => item.id === id)?.itemType === 'vehicle')) allGroups.push({ title: 'Vehicle', fields: VEHICLE_FIELDS });
  if (included.some((id) => ['contents', 'building'].includes(items.find((item) => item.id === id)?.itemType ?? ''))) {
    allGroups.push({
      title: 'Your home',
      fields: [
        ...HOME_FIELDS,
        ...(included.some((id) => items.find((item) => item.id === id)?.itemType === 'contents') ? CONTENTS_FIELDS : []),
        ...(included.some((id) => items.find((item) => item.id === id)?.itemType === 'building') ? BUILDING_FIELDS : []),
      ],
    });
  }

  return (
    <section aria-label="My items" className="bcp-stack">
      {allInOneVisible && (
        <div role="group" aria-label="Policy type" className="bcp-switch">
          <button type="button" aria-pressed={mode === 'separate'} onClick={() => setMode('separate')}>Separate policies</button>
          <button type="button" aria-pressed={mode === 'all-in-one'} onClick={() => setMode('all-in-one')}>All-in-one policy</button>
        </div>
      )}

      <section className="bcp-card bcp-card--padded" aria-labelledby="my-items-heading">
        <div className="bcp-items-head">
          <div>
            <h2 id="my-items-heading">My items</h2>
            <p className="bcp-muted">Add what you own. We use these items for quotes, and already insured items stay on this list.</p>
          </div>
          <button type="button" className="bcp-button bcp-button--outline" onClick={() => setAdding(!adding)} aria-expanded={adding}>
            {adding ? 'Close' : 'Add item'}
          </button>
        </div>
        {adding && (
          <div className="bcp-items-add" role="group" aria-label="Add an item">
            {ADD_TYPES.map((type) => (
              <button key={type.id} type="button" className="bcp-button bcp-button--outline" disabled={addAction.busy} onClick={() => addItem(type.id)}>
                {type.label}
              </button>
            ))}
            <Link href={petHref} className="bcp-button bcp-button--outline">Pet in My Pets</Link>
          </div>
        )}
        <Status message={addAction.message} failed={addAction.failed} />
        {items.length === 0 ? (
          <p className="bcp-notice">Nothing listed yet. Add a vehicle, home contents, building, pet or other item.</p>
        ) : (
          <ul className="bcp-items" aria-label="Item list">
            {items.map((item) => {
              const values = item.id === selectedId ? selectedValues : answersFor(item, answers, items);
              const status = itemStatus(item, values);
              const checked = included.includes(item.id);
              const open = mode === 'separate' && item.id === selectedId;
              return (
                <li key={item.id} id={`my-item-${item.id}`} className={open ? 'is-open' : undefined}>
                  {mode === 'all-in-one' && coverOf(item) && (
                    <label className="bcp-items__check">
                      <span className="bcp-visually-hidden">Include {item.label} on the all-in-one policy</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setIncluded((ids) => (checked ? ids.filter((id) => id !== item.id) : [...ids, item.id]))}
                      />
                    </label>
                  )}
                  <div className={`bcp-item-card${open ? ' is-open' : ''}`}>
                    <button
                      type="button"
                      className={`bcp-item${item.id === selectedId ? ' is-selected' : ''}`}
                      aria-current={item.id === selectedId ? 'true' : undefined}
                      aria-expanded={mode === 'separate' ? open : undefined}
                      aria-controls={open ? `my-item-detail-${item.id}` : undefined}
                      onClick={() => selectItem(item)}
                    >
                      <span className="bcp-item__art">{artFor(item)}</span>
                      <span className="bcp-item__text">
                        <span className="bcp-item__title">{displayLabel(item)}</span>
                        <span className="bcp-muted">{TYPE_NAMES[item.itemType]}</span>
                        <span className={`bcp-cover__status${status === 'Ready to compare' || status === 'Covered' ? ' bcp-cover__status--ready' : ''}`}>{status}</span>
                      </span>
                    </button>
                    {open && selected && selected.id === item.id && (
                      <div id={`my-item-detail-${item.id}`} className="bcp-item-expand">
                        {(itemImages[selected.id] ?? []).length > 0 && (
                          <ul className="bcp-item-photos" aria-label={`Photos for ${displayLabel(selected)}`}>
                            {(itemImages[selected.id] ?? []).map((photo) => (
                              <li key={`${photo.source}:${photo.id}`}>
                                <AttachmentPreview
                                  fileName={photo.fileName}
                                  mimeType={photo.mimeType}
                                  size="card"
                                  loadUrl={() => itemImageUrl(photo)}
                                  onOpen={() => void openItemImage(photo).catch((err: Error) => saveAction.say(err.message, true))}
                                />
                              </li>
                            ))}
                          </ul>
                        )}
                        <Status failed message={listFailed ? 'We could not load the vehicle list. Please refresh the page.' : ''} />
                        {selected.itemType === 'pet' ? (
                          <div className="bcp-stack">
                            <p>This pet is on your items list. Finish pet details and quotes in My Pets.</p>
                            <Link href={petHref} className="bcp-button bcp-button--primary">Open My Pets</Link>
                          </div>
                        ) : (
                          <>
                            <div className="bcp-fields">{selectedFields.map((field) => renderField(field, selected.id, draft, setAnswer))}</div>
                            <div className="bcp-actions">
                              {selectedCover && selected.status !== 'covered' && (
                                <button type="button" className="bcp-button bcp-button--primary" disabled={saveAction.busy} onClick={compareSelected}>
                                  {selectedCover === 'vehicle' ? 'Compare car quotes' : `Compare ${COVER_NAMES[selectedCover].toLowerCase()} quotes`}
                                </button>
                              )}
                              {selectedCover && selected.status === 'covered' && (
                                <button type="button" className="bcp-button bcp-button--primary" disabled={saveAction.busy} onClick={compareSelected}>
                                  Compare quotes again
                                </button>
                              )}
                              <Link href={`${basePath}/calculators?item=${selected.id}`} className="bcp-button bcp-button--outline">Calculate</Link>
                              <button type="button" className="bcp-button bcp-button--outline" disabled={saveAction.busy} onClick={saveSelected}>Save details</button>
                              <Status message={saveAction.message} failed={saveAction.failed} />
                            </div>
                          </>
                        )}
                        <RecordFiles
                          kind="item"
                          id={selected.id}
                          title={`Files and mail for ${displayLabel(selected)}`}
                          documents={documents}
                          onDocuments={onDocuments}
                          onChanged={() => setPreviewTick((n) => n + 1)}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {allInOneVisible && mode === 'all-in-one' && (
        <section id="my-item-detail" className="bcp-card bcp-card--padded" aria-labelledby="my-item-all-heading">
          <h2 id="my-item-all-heading">{COVER_NAMES['all-in-one']}</h2>
          <p className="bcp-muted">Tick the items to include, then fill in the details once.</p>
          {allGroups.map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <div className="bcp-fields">
                {group.fields.map((field) => renderField(field, 'all', { ...answers, ...draft }, (id, value) => {
                  setDraft((current) => ({ ...current, [id]: value }));
                  onChange({ ...answers, [id]: value });
                }))}
              </div>
            </div>
          ))}
          <div className="bcp-actions">
            <button type="button" className="bcp-button bcp-button--primary" disabled={saveAction.busy} onClick={compareAll}>Compare all-in-one quotes</button>
            <button
              type="button" className="bcp-button bcp-button--outline" disabled={saveAction.busy}
              onClick={() => saveAction.run(() => actions.saveAnswers({ ...answers, ...draft }), 'Details saved.')}
            >
              Save details
            </button>
            <Status message={saveAction.message} failed={saveAction.failed} />
          </div>
        </section>
      )}
    </section>
  );
}
