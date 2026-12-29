import { useCallback, useState, type FormEvent, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, FileUp, Headphones, LifeBuoy, Pencil, Phone, Plus, Receipt, RefreshCw, ShieldCheck, ShieldPlus, Stethoscope, Trash2 } from 'lucide-react'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import type { ContextMenuItem, ContextMenuState } from '@/broker/shared/RowContextMenu'
import { ActionCard } from '@/fintastic-ux/ActionCard'
import { DOC_TYPES, newKey, PHOTO_TYPES, type RecordKind, type RemoveKind } from '../api'
import { petsPath, TIER_INFO } from '../content'
import { isActive, isPending, todayIso } from '../lib/format'
import { TIERS } from '../lib/quoteEngine'
import { usePets } from '../PetsSession'
import type { Pet, PetInput, Species } from '../types'
import { AssistForm } from './AssistForm'
import { blankPet, PetForm, toInput, validatePet } from './PetForm'
import { AreaField, Field, Notice, SelectField, TextField, useAction } from './ui'

export type PanelKind = 'add' | 'edit' | 'review' | 'claim' | 'upload' | 'photo' | 'assist' | 'reminder' | 'broker' | 'medical' | 'vaccination' | 'vet' | 'document' | 'cover' | 'service'
type Removal = { kind: RemoveKind | 'pet'; id: string | null; label: string }
type Panel = { kind: PanelKind; petId?: string; recordId?: string; species?: Species } | { kind: 'remove'; petId: string; removal: Removal }

const TITLES: Record<PanelKind, string> = {
  add: 'Add a pet',
  edit: 'Edit pet',
  review: 'Review cover',
  claim: 'Submit a claim',
  upload: 'Upload documents',
  photo: 'Update photo',
  assist: 'Request assistance',
  reminder: 'Set a reminder',
  broker: 'Contact broker',
  medical: 'Add medical record',
  vaccination: 'Add vaccination',
  vet: 'Add a vet',
  document: 'Edit document',
  cover: 'Existing cover',
  service: 'Edit request',
}
const EDIT_TITLES: Partial<Record<PanelKind, string>> = {
  reminder: 'Edit reminder',
  medical: 'Edit medical record',
  vaccination: 'Edit vaccination',
  vet: 'Edit vet',
}

const DOC_CATEGORIES: [string, string][] = [['supporting', 'Supporting document'], ['evidence', 'Claim evidence'], ['claim_report', 'Claim report'], ['policy_schedule', 'Policy schedule'], ['policy_wording', 'Policy wording'], ['other', 'Other']]

export const canChangeRequest = (status: string) => ['received', 'with_concierge', 'action_needed'].includes(status)
export const canWithdrawQuote = (status: string) => ['draft', 'submitted', 'with_broker', 'offers_ready'].includes(status)

export type PetAction = { id: string; label: string; icon: typeof Plus; run: () => void; disabled?: string }

export function usePetActions() {
  const { household } = usePets()
  const navigate = useNavigate()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [menu, setMenu] = useState<ContextMenuState>(null)
  const open = useCallback((kind: PanelKind, petId?: string, recordId?: string) => setPanel({ kind, petId, recordId }), [])
  const addPet = useCallback((species?: Species) => setPanel({ kind: 'add', species }), [])
  const remove = useCallback((petId: string, kind: RemoveKind | 'pet', id: string | null, label: string) =>
    setPanel({ kind: 'remove', petId, removal: { kind, id, label } }), [])

  const actionsFor = (pet: Pet): PetAction[] => {
    const active = isActive(pet.policy)
    const pending = isPending(pet.policy)
    return [
      { id: 'add', label: 'Add a pet', icon: Plus, run: () => open('add') },
      { id: 'insure', label: 'Insure this pet', icon: ShieldPlus, run: () => navigate(petsPath(`quote?pet=${pet.id}`)), disabled: active ? 'Already insured' : pending ? 'Application pending' : undefined },
      { id: 'review', label: 'Review cover', icon: ShieldCheck, run: () => open('review', pet.id), disabled: active ? undefined : 'No active policy' },
      { id: 'alt', label: 'Get alternative quotes', icon: RefreshCw, run: () => navigate(petsPath(`quote?pet=${pet.id}`)) },
      { id: 'claim', label: 'Submit a claim', icon: Receipt, run: () => open('claim', pet.id), disabled: active ? undefined : 'Needs an active policy' },
      { id: 'upload', label: 'Upload documents', icon: FileUp, run: () => open('upload', pet.id) },
      { id: 'vet', label: 'Find a vet', icon: Stethoscope, run: () => navigate(petsPath(`services?trade=pet_vet&pet=${pet.id}`)) },
      { id: 'assist', label: 'Request assistance', icon: LifeBuoy, run: () => open('assist', pet.id) },
      { id: 'reminder', label: 'Set a reminder', icon: Bell, run: () => open('reminder', pet.id) },
      { id: 'broker', label: 'Contact broker', icon: Phone, run: () => open('broker', pet.id) },
    ]
  }

  const openMenu = (pet: Pet, e: MouseEvent) => {
    e.preventDefault()
    const items: ContextMenuItem[] = [
      { id: 'edit', label: 'Edit pet', icon: Pencil, onSelect: () => open('edit', pet.id) },
      ...actionsFor(pet).map((a) => ({
        id: a.id, label: a.label, icon: a.icon, disabled: Boolean(a.disabled), disabledReason: a.disabled, onSelect: a.run,
      })),
      { type: 'separator', id: 'sep' },
      { id: 'remove', label: 'Remove pet', icon: Trash2, danger: true, onSelect: () => remove(pet.id, 'pet', null, pet.name) },
    ]
    setMenu({ x: e.clientX, y: e.clientY, items })
  }
  const closeMenu = useCallback(() => setMenu(null), [])
  const close = useCallback(() => setPanel(null), [])
  const pet = household?.pets.find((p) => p.id === panel?.petId)
  const title = !panel ? '' : panel.kind === 'remove'
    ? (panel.removal.kind === 'pet' ? 'Remove pet' : 'Remove item')
    : (panel.recordId && EDIT_TITLES[panel.kind]) || TITLES[panel.kind]

  const layer = (
    <>
      <ActionCard state={menu} onClose={closeMenu} />
      <RightSlideout
        open={Boolean(panel)}
        onClose={close}
        title={title}
        subtitle={pet?.name}
        size={panel?.kind === 'add' || panel?.kind === 'edit' ? 'wide' : 'default'}
        footer={null}
      >
        {panel?.kind === 'remove'
          ? pet && <RemoveForm key={`${panel.petId}-${panel.removal.id}`} pet={pet} removal={panel.removal} onClose={close} />
          : panel && <PanelBody key={`${panel.kind}-${panel.petId}-${panel.recordId}`} kind={panel.kind} pet={pet} recordId={panel.recordId} species={panel.species} onClose={close} />}
      </RightSlideout>
    </>
  )

  return { open, addPet, remove, actionsFor, openMenu, layer }
}

export type PetActions = ReturnType<typeof usePetActions>

function PanelBody({ kind, pet, recordId, species, onClose }: { kind: PanelKind; pet?: Pet; recordId?: string; species?: Species; onClose: () => void }) {
  const { household } = usePets()
  if (kind === 'add') return <SavePetForm species={species} onClose={onClose} />
  if (!pet) return null
  switch (kind) {
    case 'edit': return <SavePetForm pet={pet} onClose={onClose} />
    case 'review': return <AssistForm topic="Review cover" petId={pet.id} context={pet.policy ? `Review ${pet.policy.product_name ?? 'policy'} with ${pet.policy.insurer_name} (${pet.policy.policy_number ?? pet.policy.reference})` : undefined} />
    case 'assist': return <AssistForm topic="Pet assistance" petId={pet.id} />
    case 'broker':
      return (
        <div className="pets-stack">
          {household?.broker ? (
            <div className="pets-card">
              <p className="pets-inline"><Headphones size={18} aria-hidden /> <strong>{household.broker.name}</strong></p>
              <dl className="pets-dl">
                {household.broker.phone && <div><dt>Phone</dt><dd><a className="pets-link" href={`tel:${household.broker.phone}`}>{household.broker.phone}</a></dd></div>}
                {household.broker.email && <div><dt>Email</dt><dd><a className="pets-link" href={`mailto:${household.broker.email}`}>{household.broker.email}</a></dd></div>}
              </dl>
            </div>
          ) : <p className="pets-fine">A B-Covered broker will pick up your message.</p>}
          <AssistForm topic="Contact broker" petId={pet.id} />
        </div>
      )
    case 'claim': return <ClaimForm pet={pet} />
    case 'upload': return <UploadForm pet={pet} purpose="document" onClose={onClose} />
    case 'photo': return <UploadForm pet={pet} purpose="photo" onClose={onClose} />
    case 'cover': return <CoverForm pet={pet} onClose={onClose} />
    case 'vet': return <VetForm pet={pet} id={recordId} onClose={onClose} />
    case 'document': return <DocumentForm pet={pet} id={recordId!} onClose={onClose} />
    case 'service': return <ServiceForm pet={pet} id={recordId!} onClose={onClose} />
    default: return <RecordForm pet={pet} kind={kind} id={recordId} onClose={onClose} />
  }
}

function RemoveForm({ pet, removal, onClose }: { pet: Pet; removal: Removal; onClose: () => void }) {
  const { api, refresh } = usePets()
  const navigate = useNavigate()
  const action = useAction()
  const withdraw = removal.kind === 'quote' || removal.kind === 'service' || removal.kind === 'claim'
  const confirm = () =>
    void action.run(async () => {
      if (removal.kind === 'pet') {
        await api!.remove(pet.id)
        onClose()
        navigate(petsPath('my'))
        await refresh()
        return
      }
      await api!.removeRecord(pet.id, removal.kind, removal.id)
      await refresh()
      onClose()
    })
  return (
    <div className="pets-stack">
      <p>
        {removal.kind === 'pet'
          ? `Remove ${pet.name} from My Pets? Any open quote or service requests for ${pet.name} will be withdrawn.`
          : `${withdraw ? 'Withdraw' : 'Remove'} ${removal.label}?`}
      </p>
      {action.error && <Notice tone="error">{action.error}</Notice>}
      <div className="pets-actions">
        <button type="button" className="mig-btn pets-btn-danger" disabled={action.busy} onClick={confirm}>
          {action.busy ? 'Removing…' : withdraw ? 'Withdraw' : 'Remove'}
        </button>
        <button type="button" className="mig-btn mig-btn-ghost" onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}

function SavePetForm({ pet, species, onClose }: { pet?: Pet; species?: Species; onClose: () => void }) {
  const { api, refresh } = usePets()
  const navigate = useNavigate()
  const [value, setValue] = useState<PetInput>(() => (pet ? toInput(pet) : blankPet(species)))
  const action = useAction()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void action.run(async () => {
      const err = validatePet(value, false)
      if (err) throw new Error(err)
      const saved = await api!.save(value)
      await refresh()
      onClose()
      if (!pet) navigate(petsPath(`my/${saved.id}`))
    })
  }
  return (
    <form className="mig-form" onSubmit={submit}>
      <PetForm value={value} onChange={setValue} requireDob={false} />
      {action.error && <Notice tone="error">{action.error}</Notice>}
      <div><button className="mig-btn mig-btn-navy" disabled={action.busy}>{action.busy ? 'Saving…' : pet ? 'Save changes' : 'Add pet'}</button></div>
    </form>
  )
}

export function ClaimForm({ pet }: { pet: Pet }) {
  const { api, refresh } = usePets()
  const [key] = useState(newKey)
  const [f, setF] = useState({ incident_on: todayIso(), incident_type: 'accident', amount: '', description: '' })
  const [ref, setRef] = useState<string | null>(null)
  const action = useAction()
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }))
  if (ref)
    return <Notice tone="success">Claim {ref} has been reported. Upload the vet invoice and treatment notes from {pet.name}’s documents.</Notice>
  return (
    <form className="mig-form" onSubmit={(e) => {
      e.preventDefault()
      void action.run(async () => {
        const r = await api!.reportClaim(pet.id, f, key)
        setRef(r.reference)
        await refresh()
      })
    }}>
      <TextField label="When did it happen?" type="date" max={todayIso()} required value={f.incident_on} onChange={set('incident_on')} />
      <SelectField label="Type of claim" value={f.incident_type} onChange={set('incident_type')} options={[['accident', 'Accident'], ['illness', 'Illness'], ['routine', 'Routine care']]} />
      <TextField label="Amount claimed (R)" type="number" min={0} step="0.01" value={f.amount} onChange={set('amount')} />
      <AreaField label="What happened?" required value={f.description} onChange={set('description')} />
      {action.error && <Notice tone="error">{action.error}</Notice>}
      <div><button className="mig-btn mig-btn-navy" disabled={action.busy}>{action.busy ? 'Submitting…' : 'Submit claim'}</button></div>
    </form>
  )
}

function UploadForm({ pet, purpose, onClose }: { pet: Pet; purpose: 'photo' | 'document'; onClose: () => void }) {
  const { api, household, refresh } = usePets()
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('supporting')
  const action = useAction()
  return (
    <form className="mig-form" onSubmit={(e) => {
      e.preventDefault()
      void action.run(async () => {
        if (!file) throw new Error('Choose a file to upload.')
        await api!.upload(household!.tenant_id, pet.id, file, purpose, purpose === 'document' ? { title, category } : {})
        await refresh()
        onClose()
      })
    }}>
      <Field label={purpose === 'photo' ? 'Photo' : 'File'} hint={purpose === 'photo' ? 'JPG or PNG, up to 25 MB.' : 'PDF, Word, text, JPG or PNG, up to 25 MB.'}>
        {(id) => <input id={id} type="file" required accept={(purpose === 'photo' ? PHOTO_TYPES : DOC_TYPES).join(',')} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}
      </Field>
      {purpose === 'document' && (
        <>
          <TextField label="Title" value={title} onChange={setTitle} placeholder={file?.name ?? 'e.g. Vaccination card'} />
          <SelectField label="Document type" value={category} onChange={setCategory} options={DOC_CATEGORIES} />
        </>
      )}
      <p className="pets-fine">Files are stored privately and only shared with you and your broker.</p>
      {action.error && <Notice tone="error">{action.error}</Notice>}
      <div className="pets-actions">
        <button className="mig-btn mig-btn-navy" disabled={action.busy}>{action.busy ? 'Saving…' : 'Upload'}</button>
        {purpose === 'photo' && pet.photo_storage_path && (
          <button type="button" className="mig-btn mig-btn-ghost" disabled={action.busy} onClick={() => void action.run(async () => {
            await api!.removeRecord(pet.id, 'photo')
            await refresh()
            onClose()
          })}>Remove photo</button>
        )}
      </div>
    </form>
  )
}

function useRecordForm<T extends Record<string, string>>(pet: Pet, kind: RecordKind, initial: () => T, onClose: () => void, extra: () => Record<string, unknown> = () => ({})) {
  const { api, refresh } = usePets()
  const [f, setF] = useState(initial)
  const action = useAction()
  const set = (k: keyof T) => (v: string) => setF((p) => ({ ...p, [k]: v }))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void action.run(async () => {
      await api!.saveRecord(pet.id, kind, { ...f, ...extra() })
      await refresh()
      onClose()
    })
  }
  const footer = (
    <>
      {action.error && <Notice tone="error">{action.error}</Notice>}
      <div><button className="mig-btn mig-btn-navy" disabled={action.busy}>{action.busy ? 'Saving…' : 'Save'}</button></div>
    </>
  )
  return { f, set, submit, footer }
}

const str = (v: string | number | null | undefined) => (v == null ? '' : String(v))

function RecordForm({ pet, kind, id, onClose }: { pet: Pet; kind: 'reminder' | 'medical' | 'vaccination'; id?: string; onClose: () => void }) {
  const m = kind === 'medical' ? pet.medical.find((x) => x.id === id) : undefined
  const v = kind === 'vaccination' ? pet.vaccinations.find((x) => x.id === id) : undefined
  const r = kind === 'reminder' ? pet.reminders.find((x) => x.id === id) : undefined
  const [ongoing, setOngoing] = useState(m?.ongoing ?? false)
  const { f, set, submit, footer } = useRecordForm(pet, kind, () => ({
    title: m?.title ?? v?.vaccine ?? r?.title ?? '',
    date: m ? str(m.occurred_on) : v ? str(v.administered_on) : todayIso(),
    due_on: v ? str(v.next_due_on) : r ? r.due_on : kind === 'vaccination' ? todayIso(365) : todayIso(7),
    kind: m?.kind ?? r?.kind ?? (kind === 'medical' ? 'condition' : 'other'),
    details: str(m?.details ?? v?.notes),
  }), onClose, () => ({ id, ongoing }))
  return (
    <form className="mig-form" onSubmit={submit}>
      {kind === 'reminder' && (
        <>
          <SelectField label="Reminder type" value={f.kind} onChange={set('kind')} options={[['other', 'Other'], ['vaccination', 'Vaccination'], ['checkup', 'Check-up'], ['medication', 'Medication'], ['renewal', 'Renewal']]} />
          <TextField label="Reminder" required value={f.title} onChange={set('title')} />
          <TextField label="Date" type="date" required min={id ? undefined : todayIso()} value={f.due_on} onChange={set('due_on')} />
        </>
      )}
      {kind === 'medical' && (
        <>
          <SelectField label="Record type" value={f.kind} onChange={set('kind')} options={[['condition', 'Condition'], ['allergy', 'Allergy'], ['surgery', 'Surgery'], ['medication', 'Medication'], ['visit', 'Vet visit'], ['other', 'Other']]} />
          <TextField label="Description" required value={f.title} onChange={set('title')} />
          <TextField label="Date" type="date" max={todayIso()} value={f.date} onChange={set('date')} />
          <AreaField label="Notes" value={f.details} onChange={set('details')} />
          <label className="pets-check"><input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} /> Ongoing</label>
        </>
      )}
      {kind === 'vaccination' && (
        <>
          <TextField label="Vaccine" required value={f.title} onChange={set('title')} placeholder="e.g. Rabies" />
          <TextField label="Date given" type="date" max={todayIso()} value={f.date} onChange={set('date')} />
          <TextField label="Next due" type="date" value={f.due_on} onChange={set('due_on')} hint="We will add a reminder for this date." />
          <AreaField label="Notes" value={f.details} onChange={set('details')} />
        </>
      )}
      {footer}
    </form>
  )
}

function VetForm({ pet, id, onClose }: { pet: Pet; id?: string; onClose: () => void }) {
  const v = pet.vets.find((x) => x.id === id)
  const { f, set, submit, footer } = useRecordForm(pet, 'vet', () => ({
    title: str(v?.practice_name), vet_name: str(v?.vet_name), phone: str(v?.phone), email: str(v?.email), address: str(v?.address),
  }), onClose, () => ({ id }))
  return (
    <form className="mig-form" onSubmit={submit}>
      <TextField label="Veterinary practice" required value={f.title} onChange={set('title')} />
      <TextField label="Vet’s name" value={f.vet_name} onChange={set('vet_name')} />
      <TextField label="Phone" type="tel" value={f.phone} onChange={set('phone')} />
      <TextField label="Email" type="email" value={f.email} onChange={set('email')} />
      <TextField label="Address" value={f.address} onChange={set('address')} />
      {footer}
    </form>
  )
}

function DocumentForm({ pet, id, onClose }: { pet: Pet; id: string; onClose: () => void }) {
  const d = pet.documents.find((x) => x.id === id)
  const { f, set, submit, footer } = useRecordForm(pet, 'document', () => ({ title: str(d?.title), kind: d?.category ?? 'supporting' }), onClose, () => ({ id }))
  return (
    <form className="mig-form" onSubmit={submit}>
      <TextField label="Title" required value={f.title} onChange={set('title')} />
      <SelectField label="Document type" value={f.kind} onChange={set('kind')} options={DOC_CATEGORIES} />
      {footer}
    </form>
  )
}

function ServiceForm({ pet, id, onClose }: { pet: Pet; id: string; onClose: () => void }) {
  const s = pet.services.find((x) => x.id === id)
  const { f, set, submit, footer } = useRecordForm(pet, 'service', () => ({
    address: s?.details?.address === 'To be confirmed' ? '' : str(s?.details?.address),
    due_on: str(s?.details?.preferred_date),
    details: str(s?.details?.message),
  }), onClose, () => ({ id }))
  return (
    <form className="mig-form" onSubmit={submit}>
      <p><strong>{s?.title}</strong></p>
      <TextField label="Address or area" value={f.address} onChange={set('address')} />
      <TextField label="Preferred date" type="date" value={f.due_on} onChange={set('due_on')} />
      <AreaField label="Details" value={f.details} onChange={set('details')} />
      {footer}
    </form>
  )
}

function CoverForm({ pet, onClose }: { pet: Pet; onClose: () => void }) {
  const c = pet.policy?.editable ? pet.policy : null
  const { f, set, submit, footer } = useRecordForm(pet, 'cover', () => ({
    insurer_name: str(c?.insurer_name),
    product_name: str(c?.product_name),
    policy_number: str(c?.policy_number),
    tier: str(c?.tier),
    monthly_premium: str(c?.monthly_premium),
    annual_limit: str(c?.annual_limit),
    per_incident_limit: str(c?.per_incident_limit),
    excess: c?.excess_rule?.kind === 'fixed' ? str(c.excess_rule.amount) : '',
    reimbursement_pct: str(c?.reimbursement_pct),
    inception_date: str(c?.inception_date),
    renewal_date: str(c?.renewal_date),
  }), onClose)
  const money = (k: keyof typeof f, label: string) => <TextField label={label} type="number" min={0} step="0.01" value={f[k]} onChange={set(k)} />
  return (
    <form className="mig-form" onSubmit={submit}>
      <p className="pets-fine">Record the cover {pet.name} already has.</p>
      <TextField label="Insurer" required value={f.insurer_name} onChange={set('insurer_name')} />
      <div className="pets-grid2">
        <TextField label="Plan name" value={f.product_name} onChange={set('product_name')} />
        <TextField label="Policy number" value={f.policy_number} onChange={set('policy_number')} />
        <SelectField label="Cover level" value={f.tier} onChange={set('tier')} placeholder="Not sure" options={TIERS.map((t) => [t, TIER_INFO[t].label])} />
        {money('monthly_premium', 'Monthly premium (R)')}
        {money('annual_limit', 'Annual cover (R)')}
        {money('per_incident_limit', 'Per-incident limit (R)')}
        {money('excess', 'Excess (R)')}
        <TextField label="Reimburses (%)" type="number" min={0} max={100} value={f.reimbursement_pct} onChange={set('reimbursement_pct')} />
        <TextField label="Start date" type="date" value={f.inception_date} onChange={set('inception_date')} />
        <TextField label="Renewal date" type="date" value={f.renewal_date} onChange={set('renewal_date')} />
      </div>
      {footer}
    </form>
  )
}
