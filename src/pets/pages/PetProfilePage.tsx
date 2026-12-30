import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Camera, Check, FileText, Pencil, Trash2 } from 'lucide-react'
import { Wave } from '@/pages/migration/components/site'
import { canChangeRequest, canWithdrawQuote, usePetActions, type PetActions } from '../components/PetActions'
import { AvailabilityMark, Badge, Empty, ItemActions, Notice, PetPhoto, RequireHousehold, useAction } from '../components/ui'
import { BENEFITS, petsPath, TIER_INFO } from '../content'
import { coverStatus, dateLabel, excessLabel, humanise, isActive, outstandingActions, petSummary, rand } from '../lib/format'
import { sortOffers } from '../lib/quoteEngine'
import { usePets } from '../PetsSession'
import type { Pet, PetClaim, PetService } from '../types'

const TABS = [
  ['overview', 'Overview'], ['insurance', 'Insurance'], ['quotes', 'Quotes'], ['claims', 'Claims'], ['medical', 'Medical history'],
  ['vaccinations', 'Vaccinations'], ['documents', 'Documents'], ['activities', 'Activities'], ['services', 'Services'],
] as const
type Tab = (typeof TABS)[number][0]

export default function PetProfilePage() {
  return <RequireHousehold title="Pet profile"><Profile /></RequireHousehold>
}

export function ClaimCard({ claim, petName, onWithdraw }: { claim: PetClaim; petName?: string; onWithdraw?: () => void }) {
  const closed = claim.status === 'closed' || claim.status === 'completed'
  return (
    <article className="pets-card">
      <div className="pets-row is-wrap">
        <div className="pets-grow">
          <strong>{claim.reference}{petName ? ` · ${petName}` : ''}</strong>
          <small>{humanise(claim.incident_type)} · {dateLabel(claim.incident_at)}</small>
        </div>
        <Badge tone={closed ? 'success' : 'attention'}>{humanise(claim.status)}</Badge>
        {claim.withdrawable && onWithdraw && <ItemActions label={`claim ${claim.reference}`} removeLabel="Withdraw" onRemove={onWithdraw} />}
      </div>
      <p>{claim.description}</p>
      <dl className="pets-dl">
        <div><dt>Claimed</dt><dd>{rand(claim.amount_claimed)}</dd></div>
        {claim.settlement_amount != null && <div><dt>Settled</dt><dd>{rand(claim.settlement_amount)}</dd></div>}
        {claim.decision && <div><dt>Decision</dt><dd>{humanise(claim.decision)}</dd></div>}
        {claim.next_action && <div><dt>Next step</dt><dd>{claim.next_action}</dd></div>}
      </dl>
      {claim.evidence.length > 0 && (
        <ul className="pets-lines">
          {claim.evidence.map((e) => <li key={e.label}><span>{e.label}</span><span>{humanise(e.status)}</span></li>)}
        </ul>
      )}
    </article>
  )
}

export function ServiceCard({ pet, service: sv, actions }: { pet: Pet; service: PetService; actions: PetActions }) {
  return (
    <article className="pets-card">
      <div className="pets-row is-wrap">
        <div className="pets-grow"><strong>{sv.title}</strong><small>{sv.reference} · {dateLabel(sv.created_at)}</small></div>
        <Badge tone={sv.status === 'completed' ? 'success' : 'info'}>{humanise(sv.status)}</Badge>
        {canChangeRequest(sv.status) && (
          <ItemActions
            label={`${sv.title} ${sv.reference}`}
            onEdit={sv.kind === 'pet_service' ? () => actions.open('service', pet.id, sv.id) : undefined}
            onRemove={() => actions.remove(pet.id, 'service', sv.id, `${sv.title} (${sv.reference})`)}
            removeLabel="Withdraw"
          />
        )}
      </div>
      {sv.details?.provider_name && <p>Preferred provider: {sv.details.provider_name}</p>}
      {sv.details?.preferred_date && <p>Preferred date: {dateLabel(sv.details.preferred_date)}</p>}
      {sv.details?.message && <p>{sv.details.message}</p>}
      {sv.next_action && <small>Next step: {sv.next_action}</small>}
    </article>
  )
}

function Profile() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const { household, api, refresh, products } = usePets()
  const actions = usePetActions()
  const action = useAction()
  const pet = household!.pets.find((p) => p.id === id)
  const raw = params.get('tab')
  const tab: Tab = TABS.some(([k]) => k === raw) ? (raw as Tab) : 'overview'
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })

  if (!pet)
    return (
      <div className="wrap pets-page">
        <Empty title="We could not find that pet"><Link className="mig-btn mig-btn-navy" to={petsPath('my')}>Back to My Pets</Link></Empty>
      </div>
    )

  const status = coverStatus(pet)
  const pol = pet.policy
  const product = products.find((p) => p.id === pol?.product_rule_id)
  const openDoc = (path: string, bucket: string) =>
    void action.run(async () => {
      const win = window.open('', '_blank')
      try {
        const url = await api!.signedUrl(path, bucket)
        if (win) {
          win.opener = null
          win.location.href = url
        } else window.location.assign(url)
      } catch (e) {
        win?.close()
        throw e
      }
    })

  const add = (label: string, kind: Parameters<typeof actions.open>[0]) => (
    <button type="button" className="mig-btn mig-btn-navy pets-btn-sm" onClick={() => actions.open(kind, pet.id)}>{label}</button>
  )
  const item = (kind: 'medical' | 'vaccination' | 'document', rid: string, label: string) => (
    <ItemActions label={label} onEdit={() => actions.open(kind, pet.id, rid)} onRemove={() => actions.remove(pet.id, kind, rid, label)} />
  )

  return (
    <>
      <header className="hero inner dark pets-profilehead" onContextMenu={(e) => actions.openMenu(pet, e)}>
        <div className="wrap">
          <div className="solo">
            <nav className="crumb" aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <span aria-hidden="true">/</span>
              <Link to={petsPath()}>Pets</Link>
              <span aria-hidden="true">/</span>
              <span>{pet.name}</span>
            </nav>
            <Link className="pets-back" to={petsPath('my')}><ArrowLeft size={16} aria-hidden /> My Pets</Link>
            <div className="pets-profile">
              <div className="pets-avatar">
                <PetPhoto pet={pet} />
                <button type="button" aria-label="Update photo" onClick={() => actions.open('photo', pet.id)}><Camera size={16} /></button>
              </div>
              <div className="pets-grow">
                <h1 tabIndex={-1}>{pet.name}</h1>
                <p>{petSummary(pet)}</p>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <div className="hero-acts">
                <button type="button" className="bc-btn line pets-btn-sm" onClick={() => actions.open('edit', pet.id)}><Pencil size={14} aria-hidden /> Edit</button>
                <button type="button" className="bc-btn line pets-btn-sm" onClick={() => actions.remove(pet.id, 'pet', null, pet.name)}><Trash2 size={14} aria-hidden /> Remove</button>
              </div>
            </div>
          </div>
        </div>
        <Wave />
      </header>

      <div className="wrap pets-page">
        <div className="pets-quick" role="toolbar" aria-label={`Actions for ${pet.name}`}>
          {actions.actionsFor(pet).map(({ id: k, label, icon: Icon, run, disabled }) => (
            <button type="button" key={k} onClick={run} disabled={Boolean(disabled)} title={disabled}>
              <Icon size={18} aria-hidden /><span>{label}</span>
            </button>
          ))}
        </div>

        <div className="pets-tabs" role="tablist" aria-label="Pet profile">
          {TABS.map(([k, label]) => (
            <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>
        {action.error && <Notice tone="error">{action.error}</Notice>}

        <div role="tabpanel" className="pets-stack">
          {tab === 'overview' && <Overview pet={pet} actions={actions} onTab={setTab} onDone={(rid) => void action.run(async () => { await api!.saveRecord(pet.id, 'reminder_done', { id: rid }); await refresh() })} />}

          {tab === 'insurance' && (pol ? (
            <div className="pets-two">
              <div className="pets-card">
                <div className="pets-row is-wrap">
                  <h2 className="pets-grow">{pol.product_name ?? 'Pet policy'}</h2>
                  <Badge tone={status.tone}>{status.label}</Badge>
                  {pol.editable && <ItemActions label="existing cover" onEdit={() => actions.open('cover', pet.id)} onRemove={() => actions.remove(pet.id, 'cover', null, 'this cover')} />}
                </div>
                <small>{pol.insurer_name}{pol.tier ? ` · ${TIER_INFO[pol.tier].label}` : ''}{pol.editable ? ' · Added by you' : ''}</small>
                <dl className="pets-dl">
                  <div><dt>Policy number</dt><dd>{pol.policy_number ?? (pol.editable ? '—' : pol.reference)}</dd></div>
                  <div><dt>Monthly premium</dt><dd>{rand(pol.monthly_premium)}</dd></div>
                  <div><dt>Annual cover</dt><dd>{rand(pol.annual_limit)}</dd></div>
                  <div><dt>Per-incident limit</dt><dd>{rand(pol.per_incident_limit)}</dd></div>
                  <div><dt>Excess</dt><dd>{excessLabel(pol.excess_rule)}</dd></div>
                  <div><dt>Reimburses</dt><dd>{pol.reimbursement_pct != null ? `${pol.reimbursement_pct}%` : '—'}</dd></div>
                  {!pol.editable && <div><dt>Benefits used</dt><dd>{rand(pol.benefits_used)}</dd></div>}
                  {!pol.editable && <div><dt>Remaining benefits</dt><dd>{pol.remaining_benefits != null ? rand(pol.remaining_benefits) : 'Not verified'}</dd></div>}
                  <div><dt>Start date</dt><dd>{dateLabel(pol.inception_date)}</dd></div>
                  <div><dt>Renewal date</dt><dd>{dateLabel(pol.renewal_date)}</dd></div>
                </dl>
                {pol.remaining_benefits != null && pol.annual_limit ? (
                  <div className="pets-split is-thin" role="img" aria-label="Remaining benefits"><span style={{ width: `${(pol.remaining_benefits / pol.annual_limit) * 100}%` }} /></div>
                ) : null}
              </div>
              {product && (
                <div className="pets-card">
                  <h2>Benefits</h2>
                  <ul className="pets-lines">
                    {BENEFITS.map((b) => {
                      const x = product.benefits.find((y) => y.key === b.key)
                      return x ? <li key={b.key}><span>{b.label}</span><AvailabilityMark value={x.availability} /></li> : null
                    })}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <Empty title={`${pet.name} has no cover recorded`}>
              <div className="pets-actions">
                <Link className="mig-btn mig-btn-navy" to={petsPath(`quote?pet=${pet.id}`)}>Get a quote for {pet.name}</Link>
                <button type="button" className="mig-btn mig-btn-ghost" onClick={() => actions.open('cover', pet.id)}>Add existing cover</button>
              </div>
            </Empty>
          ))}

          {tab === 'quotes' && (
            <>
              <div className="pets-tabhead"><h2>Quotes</h2><Link className="mig-btn mig-btn-navy pets-btn-sm" to={petsPath(`quote?pet=${pet.id}`)}>New quote</Link></div>
              {pet.quotes.length === 0 && <Empty title="No quotes yet" />}
              {pet.quotes.map((q) => (
                <article key={q.id} className="pets-card">
                  <div className="pets-row is-wrap">
                    <div className="pets-grow"><strong>{q.reference}</strong><small>{q.cover_requested} · {dateLabel(q.created_at)}</small></div>
                    <Badge tone={q.status === 'accepted' ? 'success' : 'info'}>{humanise(q.status)}</Badge>
                    {canWithdrawQuote(q.status) && <ItemActions label={`quote ${q.reference}`} removeLabel="Withdraw" onRemove={() => actions.remove(pet.id, 'quote', q.id, `quote request ${q.reference}`)} />}
                  </div>
                  {q.notes && <p>{q.notes}</p>}
                  {(q.comparison?.offers?.length ?? 0) > 0 && (
                    <ul className="pets-lines">
                      {sortOffers(q.comparison?.offers ?? []).map((o) => (
                        <li key={o.product_rule_id}><span>{o.product_name} · {o.insurer_name}</span><span>{rand(o.monthly)}/m</span></li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </>
          )}

          {tab === 'claims' && (
            <>
              <div className="pets-tabhead"><h2>Claims</h2>{isActive(pol) && add('Submit a claim', 'claim')}</div>
              {pet.claims.length === 0 && <Empty title="No claims">{!isActive(pol) && <p>Claims can be submitted once {pet.name} has cover recorded.</p>}</Empty>}
              {pet.claims.map((c) => <ClaimCard key={c.id} claim={c} onWithdraw={() => actions.remove(pet.id, 'claim', c.id, `claim ${c.reference}`)} />)}
            </>
          )}

          {tab === 'medical' && (
            <>
              <div className="pets-tabhead"><h2>Medical history</h2>{add('Add record', 'medical')}</div>
              {pet.medical.length === 0 && <Empty title="No medical records" />}
              {pet.medical.map((m) => (
                <article key={m.id} className="pets-card pets-row is-wrap">
                  <div className="pets-grow"><strong>{m.title}</strong><small>{humanise(m.kind)} · {dateLabel(m.occurred_on)}</small>{m.details && <p>{m.details}</p>}</div>
                  {m.ongoing && <Badge tone="attention">Ongoing</Badge>}
                  {item('medical', m.id, m.title)}
                </article>
              ))}
            </>
          )}

          {tab === 'vaccinations' && (
            <>
              <div className="pets-tabhead"><h2>Vaccinations</h2>{add('Add vaccination', 'vaccination')}</div>
              {pet.vaccinations.length === 0 && <Empty title="No vaccinations recorded" />}
              {pet.vaccinations.map((v) => (
                <article key={v.id} className="pets-card pets-row is-wrap">
                  <div className="pets-grow"><strong>{v.vaccine}</strong><small>Given {dateLabel(v.administered_on)}</small>{v.notes && <p>{v.notes}</p>}</div>
                  <span>Next due <strong>{dateLabel(v.next_due_on)}</strong></span>
                  {item('vaccination', v.id, v.vaccine)}
                </article>
              ))}
            </>
          )}

          {tab === 'documents' && (
            <>
              <div className="pets-tabhead"><h2>Documents</h2>{add('Upload document', 'upload')}</div>
              {pet.tasks.filter((t) => t.audience === 'customer').map((t) => (
                <Notice key={t.id}><strong>{t.title}</strong>{t.detail ? ` · ${t.detail}` : ''}</Notice>
              ))}
              {pet.documents.length === 0 && <Empty title="No documents yet" />}
              {pet.documents.map((d) => (
                <article key={d.id} className="pets-card pets-row">
                  <button type="button" className="pets-doclink" onClick={() => openDoc(d.storage_path, d.bucket)}>
                    <FileText size={20} aria-hidden />
                    <span className="pets-grow"><strong>{d.title}</strong><small>{humanise(d.category)} · {dateLabel(d.created_at)}</small></span>
                  </button>
                  {item('document', d.id, d.title)}
                </article>
              ))}
            </>
          )}

          {tab === 'activities' && (
            <>
              <div className="pets-tabhead"><h2>Activities</h2></div>
              {pet.activity.length === 0 && <Empty title="No activity yet" />}
              <ol className="pets-timeline">
                {pet.activity.map((a) => <li key={a.id}><span>{a.body}</span><small>{dateLabel(a.at)}</small></li>)}
              </ol>
            </>
          )}

          {tab === 'services' && (
            <>
              <div className="pets-tabhead"><h2>Services</h2><Link className="mig-btn mig-btn-navy pets-btn-sm" to={petsPath(`services?pet=${pet.id}`)}>Request a service</Link></div>
              {pet.services.length === 0 && <Empty title="No service requests" />}
              {pet.services.map((sv) => <ServiceCard key={sv.id} pet={pet} service={sv} actions={actions} />)}
            </>
          )}
        </div>
      </div>
      {actions.layer}
    </>
  )
}

function Overview({ pet, actions, onTab, onDone }: { pet: Pet; actions: PetActions; onTab: (t: Tab) => void; onDone: (id: string) => void }) {
  const todo = outstandingActions(pet)
  const reminders = pet.reminders.filter((r) => r.status === 'scheduled')
  const facts: [string, string | null | undefined][] = [
    ['Species', pet.species_detail || humanise(pet.species)],
    ['Breed', pet.breed],
    ['Gender', humanise(pet.gender)],
    ['Sterilised', pet.sterilised == null ? null : pet.sterilised ? 'Yes' : 'No'],
    ['Date of birth', pet.date_of_birth && dateLabel(pet.date_of_birth)],
    ['Colour', pet.colour],
    ['Weight', pet.weight_kg != null ? `${pet.weight_kg} kg` : null],
    ['With you since', pet.acquisition_date && dateLabel(pet.acquisition_date)],
    ['Household', pet.household],
    ['Owner', pet.owners.map((o) => o.name).join(', ')],
    ['Microchip', pet.microchip_number],
    ['Registration', pet.registration_number],
    ['Lifestyle', pet.lifestyle && humanise(pet.lifestyle)],
    ['Activity', pet.activity_level && humanise(pet.activity_level)],
    ['Working animal', pet.working_animal ? 'Yes' : 'No'],
  ]
  return (
    <div className="pets-two">
      <div className="pets-card">
        <h2>About {pet.name}</h2>
        <dl className="pets-facts">
          {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}
        </dl>
      </div>
      <div className="pets-stack">
        <div className="pets-card">
          <h2>Needs attention</h2>
          {todo.length === 0 ? <p className="pets-fine">Nothing outstanding.</p> : (
            <ul className="pets-todo">{todo.map((t) => <li key={t.id}><button type="button" className="pets-link" onClick={() => onTab(t.tab as Tab)}>{t.label}</button></li>)}</ul>
          )}
        </div>
        <div className="pets-card">
          <div className="pets-row"><h2 className="pets-grow">Reminders</h2><button type="button" className="pets-link" onClick={() => actions.open('reminder', pet.id)}>Add</button></div>
          {reminders.length === 0 ? <p className="pets-fine">No reminders set.</p> : (
            <ul className="pets-lines">
              {reminders.map((r) => (
                <li key={r.id}>
                  <span>{r.title}<small>{dateLabel(r.due_on)}</small></span>
                  <span className="pets-itemactions">
                    <button type="button" className="pets-iconbtn" aria-label={`Mark ${r.title} done`} title="Mark done" onClick={() => onDone(r.id)}><Check size={16} /></button>
                    <ItemActions label={r.title} onEdit={() => actions.open('reminder', pet.id, r.id)} onRemove={() => actions.remove(pet.id, 'reminder', r.id, r.title)} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="pets-card">
          <div className="pets-row"><h2 className="pets-grow">Vet</h2><button type="button" className="pets-link" onClick={() => actions.open('vet', pet.id)}>Add</button></div>
          {pet.vets.length === 0 && <p className="pets-fine">No vet recorded. <Link className="pets-link" to={petsPath(`services?trade=pet_vet&pet=${pet.id}`)}>Find a vet</Link></p>}
          {pet.vets.map((vet) => (
            <div key={vet.id} className="pets-vet">
              <div className="pets-row">
                <strong className="pets-grow">{vet.practice_name}</strong>
                <ItemActions label={vet.practice_name} onEdit={() => actions.open('vet', pet.id, vet.id)} onRemove={() => actions.remove(pet.id, 'vet', vet.id, vet.practice_name)} />
              </div>
              <dl className="pets-dl">
                {vet.vet_name && <div><dt>Vet</dt><dd>{vet.vet_name}</dd></div>}
                {vet.phone && <div><dt>Phone</dt><dd><a className="pets-link" href={`tel:${vet.phone}`}>{vet.phone}</a></dd></div>}
                {vet.email && <div><dt>Email</dt><dd><a className="pets-link" href={`mailto:${vet.email}`}>{vet.email}</a></dd></div>}
                {vet.address && <div><dt>Address</dt><dd>{vet.address}</dd></div>}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
