import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MoreHorizontal, Plus } from 'lucide-react'
import { usePetActions } from '../components/PetActions'
import { Badge, Empty, ItemActions, PageHead, PetPhoto, RequireHousehold } from '../components/ui'
import { isSpecies, petsPath } from '../content'
import { coverStatus, dateLabel, isActive, nextVaccination, outstandingActions, petSummary, rand } from '../lib/format'
import { usePets } from '../PetsSession'

export default function MyPetsPage() {
  return <RequireHousehold title="My Pets"><Dashboard /></RequireHousehold>
}

function Dashboard() {
  const { household } = usePets()
  const actions = usePetActions()
  const [params, setParams] = useSearchParams()
  const addParam = params.get('add')
  const { addPet } = actions
  useEffect(() => {
    if (addParam === null) return
    addPet(isSpecies(addParam) ? addParam : undefined)
    setParams({}, { replace: true })
  }, [addParam, addPet, setParams])

  const pets = household!.pets
  const insured = pets.filter((p) => isActive(p.policy))
  const premium = insured.reduce((s, p) => s + Number(p.policy!.monthly_premium ?? 0), 0)
  const todo = pets.reduce((s, p) => s + outstandingActions(p).length, 0)

  return (
    <>
      <PageHead eyebrow={household!.customer.full_name} title="My Pets" lead="Your pets, their cover and what needs attention.">
        <button type="button" className="mig-btn mig-btn-mint" onClick={() => addPet()}><Plus size={18} aria-hidden /> Add a pet</button>
        <Link className="mig-btn pets-btn-light" to={petsPath('quote')}>Get quotes</Link>
      </PageHead>
      <div className="mig-wrap pets-page">
        {pets.length === 0 ? (
          <Empty title="No pets yet">
            <p>Add your first pet to start managing their cover and care.</p>
            <button type="button" className="mig-btn mig-btn-navy" onClick={() => addPet()}>Add a pet</button>
          </Empty>
        ) : (
          <>
            <div className="pets-stats">
              <div><strong>{pets.length}</strong><span>Pets</span></div>
              <div><strong>{insured.length}</strong><span>Insured</span></div>
              <div><strong>{rand(premium)}</strong><span>Monthly premiums</span></div>
              <div><strong>{todo}</strong><span>Outstanding actions</span></div>
            </div>
            <div className="pets-cards">
              {pets.map((pet) => {
                const status = coverStatus(pet)
                const vax = nextVaccination(pet)
                const items = outstandingActions(pet)
                const pol = pet.policy
                return (
                  <article key={pet.id} className="pets-card pets-petcard" onContextMenu={(e) => actions.openMenu(pet, e)}>
                    <Link to={petsPath(`my/${pet.id}`)} className="pets-petcard-photo" tabIndex={-1} aria-hidden>
                      <PetPhoto pet={pet} />
                    </Link>
                    <div className="pets-petcard-body">
                      <div className="pets-row">
                        <div className="pets-grow">
                          <h2><Link to={petsPath(`my/${pet.id}`)}>{pet.name}</Link></h2>
                          <small>{petSummary(pet)}</small>
                        </div>
                        <button type="button" className="pets-iconbtn" aria-label={`Actions for ${pet.name}`} onClick={(e) => actions.openMenu(pet, e)}>
                          <MoreHorizontal size={18} />
                        </button>
                      </div>
                      <Badge tone={status.tone}>{status.label}</Badge>
                      <dl className="pets-dl">
                        <div><dt>Monthly premium</dt><dd>{pol ? rand(pol.monthly_premium) : '—'}</dd></div>
                        <div><dt>Annual cover</dt><dd>{pol ? rand(pol.annual_limit) : '—'}</dd></div>
                        <div><dt>Remaining benefits</dt><dd>{pol?.remaining_benefits != null ? rand(pol.remaining_benefits) : 'Not verified'}</dd></div>
                        <div><dt>Next vaccination</dt><dd>{vax ? `${vax.vaccine}, ${dateLabel(vax.next_due_on)}` : 'None recorded'}</dd></div>
                      </dl>
                      {items.length > 0 && (
                        <ul className="pets-todo">
                          {items.slice(0, 3).map((i) => <li key={i.id}><Link to={petsPath(`my/${pet.id}?tab=${i.tab}`)}>{i.label}</Link></li>)}
                        </ul>
                      )}
                      <div className="pets-petcard-foot">
                        <Link className="mig-btn mig-btn-navy pets-btn-sm" to={petsPath(`my/${pet.id}`)}>View profile</Link>
                        {!pol && <Link className="mig-btn mig-btn-ghost pets-btn-sm" to={petsPath(`quote?pet=${pet.id}`)}>Insure</Link>}
                        <span className="pets-spacer" />
                        <ItemActions label={pet.name} onEdit={() => actions.open('edit', pet.id)} onRemove={() => actions.remove(pet.id, 'pet', null, pet.name)} />
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
            <p className="pets-fine">Right-click a pet or use the ••• button for quick actions.</p>
          </>
        )}
      </div>
      {actions.layer}
    </>
  )
}
