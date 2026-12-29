import { Link } from 'react-router-dom'
import { usePetActions } from '../components/PetActions'
import { Empty, PageHead, PetPhoto, RequireHousehold } from '../components/ui'
import { petsPath } from '../content'
import { isActive } from '../lib/format'
import { usePets } from '../PetsSession'
import { ClaimCard } from './PetProfilePage'

export default function ClaimsPage() {
  return <RequireHousehold title="Pet claims"><Claims /></RequireHousehold>
}

function Claims() {
  const { household } = usePets()
  const actions = usePetActions()
  const pets = household!.pets
  const insured = pets.filter((p) => isActive(p.policy))
  const claims = pets.flatMap((p) => p.claims.map((c) => ({ c, p }))).sort((a, b) => b.c.incident_at.localeCompare(a.c.incident_at))
  return (
    <>
      <PageHead eyebrow="B-Covered Pets" title="Pet claims" lead="Report a claim and follow its progress." />
      <div className="mig-wrap pets-page pets-two">
        <div className="pets-stack">
          {claims.length === 0 && <Empty title="No claims yet" />}
          {claims.map(({ c, p }) => <ClaimCard key={c.id} claim={c} petName={p.name} onWithdraw={() => actions.remove(p.id, 'claim', c.id, `claim ${c.reference}`)} />)}
        </div>
        <aside className="pets-card">
          <h2>Submit a claim</h2>
          {pets.length === 0 ? (
            <>
              <p className="pets-fine">Add your pet and their cover to submit a claim.</p>
              <button type="button" className="mig-btn mig-btn-navy pets-btn-sm" onClick={() => actions.addPet()}>Add a pet</button>
            </>
          ) : insured.length === 0 ? (
            <>
              <p className="pets-fine">Record your pet’s cover to submit a claim.</p>
              <div className="pets-list">
                {pets.map((p) => (
                  <button type="button" key={p.id} className="pets-row pets-rowbtn" onClick={() => actions.open('cover', p.id)}>
                    <PetPhoto pet={p} className="is-thumb" />
                    <span className="pets-grow"><strong>{p.name}</strong><small>Add existing cover</small></span>
                  </button>
                ))}
              </div>
              <Link className="mig-btn mig-btn-ghost pets-btn-sm" to={petsPath('quote')}>Get pet insurance</Link>
            </>
          ) : (
            <div className="pets-list">
              {insured.map((p) => (
                <button type="button" key={p.id} className="pets-row pets-rowbtn" onClick={() => actions.open('claim', p.id)}>
                  <PetPhoto pet={p} className="is-thumb" />
                  <span className="pets-grow"><strong>{p.name}</strong><small>{p.policy!.product_name ?? p.policy!.insurer_name}</small></span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
      {actions.layer}
    </>
  )
}
