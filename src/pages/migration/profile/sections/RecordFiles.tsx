import { useEffect, useState, type ChangeEvent } from 'react'
import type { PolicyDocument } from '../types'
import { ACCEPTED_FILES, fileProblem, formatDate, formatSize } from '../rules'
import { Status, useAction } from '../shared'
import {
  kindLabel,
  linkRecord,
  loadLinkTargets,
  loadRecordWorkspace,
  loadSourceLinks,
  openProfileDocument,
  unlinkRecord,
  uploadProfileFiles,
  type LinkTargets,
  type RecordKind,
  type RecordWorkspace,
} from '../attachments'
import { ensureMyMailbox, listAllMessages } from '../../ava/services/mailbox'

interface Props {
  kind: RecordKind
  id: string
  title?: string
  documents?: PolicyDocument[]
  onDocuments?: (docs: PolicyDocument[]) => void
}

const empty: RecordWorkspace = { files: [], mail: [] }

export function RecordFiles({ kind, id, title, documents = [], onDocuments }: Props) {
  const action = useAction()
  const [workspace, setWorkspace] = useState<RecordWorkspace>(empty)
  const [targets, setTargets] = useState<LinkTargets | null>(null)
  const [pickDoc, setPickDoc] = useState('')
  const [pickMail, setPickMail] = useState('')
  const [mailChoices, setMailChoices] = useState<{ id: string; title: string }[]>([])

  const reload = async () => {
    const [next, nextTargets] = await Promise.all([loadRecordWorkspace(kind, id), loadLinkTargets().catch(() => null)])
    setWorkspace({ files: next.files ?? [], mail: next.mail ?? [] })
    if (nextTargets) setTargets(nextTargets)
  }

  useEffect(() => {
    let live = true
    setWorkspace(empty)
    void loadRecordWorkspace(kind, id)
      .then((next) => {
        if (!live) return
        setWorkspace({ files: next.files ?? [], mail: next.mail ?? [] })
      })
      .catch((err: Error) => {
        if (!live) return
        action.say(err.message || 'Files for this record could not be loaded.', true)
      })
    return () => { live = false }
    // Load files and linked mail whenever the focused record changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, id])

  useEffect(() => {
    void loadMail().catch(() => undefined)
    // Load mailbox subjects so a message can be linked without an extra click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, id])

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    const problems = files.map(fileProblem).filter((p): p is string => p !== null)
    const good = files.filter((f) => !fileProblem(f))
    if (!good.length) {
      if (problems.length) action.say(problems.join(' '), true)
      return
    }
    const ok = await action.run(async () => {
      const added = await uploadProfileFiles(good, kind === 'policy')
      for (const doc of added) await linkRecord('document', doc.id, kind, id)
      onDocuments?.([...added, ...documents])
      await reload()
    }, good.length === 1 ? 'File added.' : `${good.length} files added.`, 'The upload did not work. Please try again.')
    if (ok && problems.length) action.say(problems.join(' '), true)
  }

  const addExisting = () => {
    if (!pickDoc) return action.say('Choose a file first.', true)
    return action.run(async () => {
      await linkRecord('document', pickDoc, kind, id)
      setPickDoc('')
      await reload()
    }, 'File linked.')
  }

  const loadMail = async () => {
    if (mailChoices.length) return
    const box = await ensureMyMailbox()
    const rows = await listAllMessages(box)
    setMailChoices(rows.slice(0, 40).map((row) => ({ id: row.id, title: row.subject })))
  }

  const addMail = () => {
    if (!pickMail) return action.say('Choose a message first.', true)
    return action.run(async () => {
      await linkRecord('mail', pickMail, kind, id)
      setPickMail('')
      await reload()
    }, 'Message linked.')
  }

  const unusedDocs = documents.filter((doc) => !workspace.files.some((file) => file.id === doc.id))
  const heading = title ?? `Files and mail for this ${kindLabel(kind)}`

  return (
    <section className="bcp-record-files" aria-label={heading}>
      <h3>{heading}</h3>
      <p className="bcp-muted">Add photos or PDFs, or link a message from your mailbox.</p>
      <div className="bcp-record-files__tools">
        <label className="bcp-button bcp-button--outline bcp-filepick">
          Add files
          <input type="file" multiple accept={ACCEPTED_FILES} aria-label={`Add files to this ${kindLabel(kind)}`} disabled={action.busy} onChange={(e) => void upload(e)} />
        </label>
        {unusedDocs.length > 0 && (
          <label className="bcp-mailbox-move">
            <span className="bcp-visually-hidden">Link an existing file</span>
            <select value={pickDoc} disabled={action.busy} onChange={(e) => setPickDoc(e.target.value)}>
              <option value="">Link a saved file</option>
              {unusedDocs.map((doc) => <option key={doc.id} value={doc.id}>{doc.fileName}</option>)}
            </select>
          </label>
        )}
        {pickDoc && (
          <button type="button" className="bcp-button bcp-button--outline" disabled={action.busy} onClick={() => void addExisting()}>Link file</button>
        )}
        <label className="bcp-mailbox-move">
          <span className="bcp-visually-hidden">Link a mailbox message</span>
          <select
            value={pickMail}
            disabled={action.busy}
            onChange={(e) => setPickMail(e.target.value)}
          >
            <option value="">Link a message</option>
            {mailChoices.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
          </select>
        </label>
        {pickMail && (
          <button type="button" className="bcp-button bcp-button--outline" disabled={action.busy} onClick={() => void addMail()}>Link message</button>
        )}
      </div>
      <Status message={action.message} failed={action.failed} />
      {workspace.files.length > 0 && (
        <ul className="bcp-attach-list">
          {workspace.files.map((file) => (
            <li key={file.linkId}>
              <button type="button" className="bcp-textbutton" onClick={() => void openProfileDocument(file.id).catch((err: Error) => action.say(err.message, true))}>
                {file.fileName}
              </button>
              <span className="bcp-muted">{formatSize(file.sizeBytes)} · {formatDate(file.addedAt)}</span>
              <button type="button" className="bcp-textbutton" disabled={action.busy} onClick={() => void action.run(async () => { await unlinkRecord(file.linkId); await reload() }, 'File unlinked.')}>Unlink</button>
            </li>
          ))}
        </ul>
      )}
      {workspace.mail.length > 0 && (
        <ul className="bcp-attach-list">
          {workspace.mail.map((row) => (
            <li key={row.linkId}>
              <strong>{row.title}</strong>
              <span className="bcp-muted">{row.fromName} · {formatDate(row.sentAt)}</span>
              <button type="button" className="bcp-textbutton" disabled={action.busy} onClick={() => void action.run(async () => { await unlinkRecord(row.linkId); await reload() }, 'Message unlinked.')}>Unlink</button>
            </li>
          ))}
        </ul>
      )}
      {workspace.files.length === 0 && workspace.mail.length === 0 && (
        <p className="bcp-muted">No files or messages linked yet.</p>
      )}
      {targets && kind !== 'item' && targets.policies.length === 0 && kind === 'policy' && (
        <p className="bcp-muted">Policies appear here once cover is on file.</p>
      )}
    </section>
  )
}

interface LinkBarProps {
  sourceKind: 'document' | 'mail'
  sourceId: string
}

export function RecordLinkBar({ sourceKind, sourceId }: LinkBarProps) {
  const action = useAction()
  const [targets, setTargets] = useState<LinkTargets | null>(null)
  const [kind, setKind] = useState<RecordKind>('item')
  const [targetId, setTargetId] = useState('')
  const [links, setLinks] = useState<{ id: string; targetKind: RecordKind; targetId: string }[]>([])

  const reload = async () => {
    const [nextTargets, nextLinks] = await Promise.all([loadLinkTargets(), loadSourceLinks(sourceKind, sourceId)])
    setTargets(nextTargets)
    setLinks(Array.isArray(nextLinks) ? nextLinks : [])
  }

  useEffect(() => {
    void reload().catch(() => undefined)
    // Load current links for this file or message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKind, sourceId])

  const options = !targets ? [] : kind === 'item' ? targets.items : kind === 'quote' ? targets.quotes : targets.policies

  return (
    <div className="bcp-record-linkbar">
      <p className="bcp-muted">Link this {sourceKind === 'mail' ? 'message' : 'file'} to an item, quote or policy.</p>
      <div className="bcp-record-files__tools">
        <label className="bcp-mailbox-move">
          <span className="bcp-visually-hidden">Record type</span>
          <select value={kind} onChange={(e) => { setKind(e.target.value as RecordKind); setTargetId('') }}>
            <option value="item">Item</option>
            <option value="quote">Quote</option>
            <option value="policy">Policy</option>
          </select>
        </label>
        <label className="bcp-mailbox-move">
          <span className="bcp-visually-hidden">Record</span>
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
            <option value="">{options.length ? 'Choose one' : kind === 'policy' ? 'No policies yet' : `No ${kind}s yet`}</option>
            {options.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
        </label>
        <button
          type="button"
          className="bcp-button bcp-button--outline"
          disabled={action.busy || !targetId}
          onClick={() => void action.run(async () => {
            await linkRecord(sourceKind, sourceId, kind, targetId)
            setTargetId('')
            await reload()
          }, 'Linked.')}
        >
          Link
        </button>
      </div>
      {links.length > 0 && (
        <ul className="bcp-attach-list">
          {links.map((link) => (
            <li key={link.id}>
              <span>{kindLabel(link.targetKind)} · {targets ? (link.targetKind === 'item' ? targets.items : link.targetKind === 'quote' ? targets.quotes : targets.policies).find((row) => row.id === link.targetId)?.label ?? 'Record' : 'Record'}</span>
              <button type="button" className="bcp-textbutton" disabled={action.busy} onClick={() => void action.run(async () => { await unlinkRecord(link.id); await reload() }, 'Unlinked.')}>Unlink</button>
            </li>
          ))}
        </ul>
      )}
      <Status message={action.message} failed={action.failed} />
    </div>
  )
}
