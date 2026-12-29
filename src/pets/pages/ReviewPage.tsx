import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AssistForm } from '../components/AssistForm'
import { usePetActions } from '../components/PetActions'
import { Empty, ItemActions, PageHead, PetPhoto, RequireHousehold, SelectField } from '../components/ui'
import { petsPath } from '../content'
import { isActive, petSummary, rand } from '../lib/format'
import { usePets } from '../PetsSession'

const REASONS = ['Premium increase', 'Renewal coming up', 'Claim experience', 'Want more cover', 'Just checking']

export default function ReviewPage() {
  return <RequireHousehold title="Review your pet cover"><Review /></RequireHousehold>
}

function Review() {
  const { household, products } = usePets()
  const actions = usePetActions()
  const pets = household!.pets
  const [heldId, setHeldId] = useState('')
  const [reason, setReason] = useState('')
  const pet = pets.find((p) => p.id === heldId) ?? pets.find((p) => isActive(p.policy)) ?? pets[0]
  const pol = pet && isActive(pet.policy) ? pet.policy : null

  return (
    <>
      <PageHead eyebrow="Review cover" title="Review your existing pet cover" lead="Choose a pet and tell us about their current policy. A broker will look at what you have and talk you through your options." />
      <div className="mig-wrap pets-page pets-two">
        <div className="pets-card pets-stack">
          {!pet ? (
            <Empty title="Add your pet first">
              <p>Add the pet whose cover you would like reviewed.</p>
              <button type="button" className="mig-btn mig-btn-navy" onClick={() => actions.addPet()}>Add a pet</button>
            </Empty>
          ) : (
            <>
              <h2>Which pet?</h2>
              <div className="pets-picker">
                {pets.map((p) => (
                  <button type="button" key={p.id} className={`pets-pick${pet.id === p.id ? ' is-on' : ''}`} aria-pressed={pet.id === p.id} onClick={() => setHeldId(p.id)}>
                    <PetPhoto pet={p} className="is-thumb" />
                    <span><strong>{p.name}</strong><small>{petSummary(p)}</small></span>
                  </button>
                ))}
              </div>
              {pol ? (
                <>
                  <div className="pets-row is-wrap">
                    <div className="pets-grow">
                      <strong>{pol.insurer_name}{pol.product_name ? ` · ${pol.product_name}` : ''}</strong>
                      <small>{rand(pol.monthly_premium)}/month{pol.policy_number ? ` · ${pol.policy_number}` : ''}</small>
                    </div>
                    {pol.editable && <ItemActions label="existing cover" onEdit={() => actions.open('cover', pet.id)} onRemove={() => actions.remove(pet.id, 'cover', null, 'this cover')} />}
                  </div>
                  <SelectField label="Why are you reviewing?" value={reason} onChange={setReason} placeholder="Choose a reason" options={REASONS.map((r) => [r, r])} />
                  <AssistForm
                    key={pet.id}
                    topic="Review cover"
                    petId={pet.id}
                    context={[
                      `Current insurer: ${pol.insurer_name}`,
                      pol.monthly_premium != null && `Current premium: ${rand(pol.monthly_premium)}/month`,
                      reason && `Reason for review: ${reason}`,
                    ].filter(Boolean).join('\n')}
                  />
                </>
              ) : (
                <>
                  <p className="pets-fine">{pet.name} has no cover recorded yet.</p>
                  <div className="pets-actions">
                    <button type="button" className="mig-btn mig-btn-navy" onClick={() => actions.open('cover', pet.id)}>Add existing cover</button>
                    <Link className="mig-btn mig-btn-ghost" to={petsPath(`quote?pet=${pet.id}`)}>Get a quote</Link>
                  </div>
                </>
              )}
            </>
          )}
        </div>
        <aside className="pets-stack">
          <div className="pets-card">
            <h2>What we look at</h2>
            <ul className="pets-ticks">
              <li>Your premium against the cover you receive</li>
              <li>Excess, co-payment and limits</li>
              <li>Exclusions and waiting periods</li>
              <li>Whether switching could affect cover for existing conditions</li>
            </ul>
            {products.length > 0 && <Link className="mig-btn mig-btn-ghost pets-btn-sm" to={petsPath('compare')}>Browse the comparison</Link>}
          </div>
        </aside>
      </div>
      {actions.layer}
    </>
  )
}
