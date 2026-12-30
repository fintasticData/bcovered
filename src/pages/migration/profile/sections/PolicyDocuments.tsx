import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { DocumentCover, PolicyDocument, ProfileActions } from '../types';
import { COVER_NAMES } from '../options';
import { ACCEPTED_FILES, fileProblem, formatDate, formatSize } from '../rules';
import { Chevron, Status, useAction } from '../shared';
import { isImageFile, loadLinkTargets, openProfileDocument, profileDocumentUrl, type LinkTarget } from '../attachments';
import { AttachmentPreview } from './AttachmentPreview';
import { RecordFiles, RecordLinkBar } from './RecordFiles';

interface Props {
  documents: PolicyDocument[];
  onChange: (update: (documents: PolicyDocument[]) => PolicyDocument[]) => void;
  actions: ProfileActions;
}

/** Each document is titled with what it covers. */
export const documentTitle = (cover: DocumentCover | '') =>
  !cover ? 'New document' : cover === 'all-in-one' ? COVER_NAMES[cover] : `${COVER_NAMES[cover]} policy`;

export function PolicyDocuments({ documents, onChange, actions }: Props) {
  const { busy, message, failed, run, say } = useAction();
  const [dragging, setDragging] = useState(false);
  const [policies, setPolicies] = useState<LinkTarget[]>([]);
  const [openDoc, setOpenDoc] = useState<string | null>(null);

  useEffect(() => {
    void loadLinkTargets().then((targets) => setPolicies(targets.policies ?? [])).catch(() => setPolicies([]));
  }, []);

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    setDragging(false);
    const problems = files.map(fileProblem).filter((p): p is string => p !== null);
    const good = files.filter((f) => !fileProblem(f));
    if (!good.length) {
      if (problems.length) say(problems.join(' '), true);
      return;
    }
    let added: PolicyDocument[] = [];
    const ok = await run(async () => { added = await actions.uploadDocuments(good); }, '', 'The upload did not work. Please try again.');
    if (!ok) return;
    onChange((docs) => [...added, ...docs]);
    const summary = `${added.length === 1 ? '1 document' : `${added.length} documents`} added. Choose what each one covers.`;
    say([...problems, summary].join(' '), problems.length > 0);
  };

  const setCover = async (doc: PolicyDocument, cover: DocumentCover | '') => {
    const change = (value: DocumentCover | '') => onChange((docs) => docs.map((d) => (d.id === doc.id ? { ...d, cover: value } : d)));
    change(cover);
    if (!(await run(() => actions.setDocumentCover(doc.id, cover)))) change(doc.cover);
  };

  const remove = async (doc: PolicyDocument) => {
    if (!window.confirm(`Remove ${doc.fileName}? This can't be undone.`)) return;
    if (await run(() => actions.removeDocument(doc.id), `${doc.fileName} removed.`)) {
      onChange((docs) => docs.filter((d) => d.id !== doc.id));
    }
  };

  return (
    <section aria-label="Upload and manage documents" className="bcp-stack">
      <div className={`bcp-drop${dragging ? ' bcp-drop--over' : ''}`}>
        <svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 6h20l10 10v30a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill="#243665" />
          <path d="M34 6l10 10H34z" fill="#8bd8bd" />
          <path d="M27 40V25M20 31l7-7 7 7" stroke="#fff" strokeWidth="3.5" />
        </svg>
        <span className="bcp-drop__title">{busy ? 'Working…' : 'Add your policy documents'}</span>
        <span className="bcp-muted">PDF, JPG or PNG, up to 10 MB each</span>
        <span aria-hidden="true" className="bcp-button">Choose files</span>
        {/* Covers the whole box, so clicking, dropping and the keyboard all work natively. */}
        <input
          type="file" multiple accept={ACCEPTED_FILES} aria-label="Upload policy documents" disabled={busy}
          onChange={upload} onDragEnter={() => setDragging(true)} onDragLeave={() => setDragging(false)} onDrop={() => setDragging(false)}
        />
      </div>
      <Status message={message} failed={failed} />
      {documents.length > 0 && (
        <ul className="bcp-docs">
          {documents.map((d) => (
            <li key={d.id} className="bcp-doc">
              {isImageFile(d.fileName) ? (
                <AttachmentPreview
                  fileName={d.fileName}
                  size="thumb"
                  loadUrl={() => profileDocumentUrl(d.id)}
                  onOpen={() => void openProfileDocument(d.id).catch((err: Error) => say(err.message, true))}
                />
              ) : (
                <span aria-hidden="true" className="bcp-doc__kind">{(d.fileName.split('.').pop() ?? '').toUpperCase().replace('JPEG', 'JPG')}</span>
              )}
              <div className="bcp-doc__text">
                <h2>{documentTitle(d.cover)}</h2>
                <strong>{d.fileName}</strong>
                <span className="bcp-muted">{formatSize(d.sizeBytes)}, added {formatDate(d.addedAt)}</span>
              </div>
              <span className={`bcp-select bcp-doc__cover${d.cover ? '' : ' bcp-select--needed'}`}>
                <select aria-label={`What does ${d.fileName} cover?`} value={d.cover} disabled={busy} onChange={(e) => setCover(d, e.target.value as DocumentCover | '')}>
                  <option value="">What does it cover?</option>
                  {Object.entries(COVER_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
                <Chevron />
              </span>
              <button type="button" className="bcp-textbutton" onClick={() => void openProfileDocument(d.id).catch((err: Error) => say(err.message, true))}>Open</button>
              <button type="button" className="bcp-textbutton" onClick={() => setOpenDoc(openDoc === d.id ? null : d.id)}>{openDoc === d.id ? 'Hide links' : 'Link'}</button>
              <button type="button" className="bcp-textbutton" disabled={busy} aria-label={`Remove ${d.fileName}`} onClick={() => remove(d)}>Remove</button>
              {openDoc === d.id && <RecordLinkBar sourceKind="document" sourceId={d.id} />}
            </li>
          ))}
        </ul>
      )}
      {policies.map((policy) => (
        <section key={policy.id} className="bcp-card bcp-card--padded">
          <h2>{policy.label}</h2>
          <p className="bcp-muted">{policy.insurer ? `${policy.insurer} policy` : 'Policy'}{policy.cover ? ` · ${policy.cover}` : ''}</p>
          <RecordFiles kind="policy" id={policy.id} title="Files and mail for this policy" documents={documents} onDocuments={(docs) => onChange(() => docs)} />
        </section>
      ))}
    </section>
  );
}
