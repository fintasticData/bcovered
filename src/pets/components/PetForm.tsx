import { useId } from 'react'
import { SPECIES } from '../content'
import { todayIso } from '../lib/format'
import { usePets } from '../PetsSession'
import type { Pet, PetInput, Species } from '../types'
import { Field, SelectField, TextField } from './ui'

export function blankPet(species: Species = 'dog'): PetInput {
  return { name: '', species, gender: 'unknown', working_animal: false }
}

export function toInput(p: Pet): PetInput {
  const vet = p.vets[0]
  return {
    id: p.id,
    version: p.version,
    name: p.name,
    species: p.species,
    species_detail: p.species_detail ?? '',
    breed: p.breed ?? '',
    gender: p.gender,
    sterilised: p.sterilised == null ? '' : String(p.sterilised),
    date_of_birth: p.date_of_birth ?? '',
    colour: p.colour ?? '',
    weight_kg: p.weight_kg == null ? '' : String(p.weight_kg),
    acquisition_date: p.acquisition_date ?? '',
    household: p.household ?? '',
    microchip_number: p.microchip_number ?? '',
    registration_number: p.registration_number ?? '',
    lifestyle: p.lifestyle ?? '',
    working_animal: p.working_animal,
    activity_level: p.activity_level ?? '',
    vet_practice: vet?.practice_name ?? '',
    vet_name: vet?.vet_name ?? '',
    vet_phone: vet?.phone ?? '',
  }
}

export function validatePet(p: PetInput, requireDob = true): string | null {
  if (!p.name.trim()) return 'Give your pet a name.'
  if (requireDob && !p.date_of_birth) return `Add ${p.name}’s date of birth. An estimate is fine.`
  if (p.date_of_birth && p.date_of_birth > todayIso()) return 'Date of birth cannot be in the future.'
  if (p.weight_kg && !(Number(p.weight_kg) > 0)) return 'Enter a weight above zero.'
  return null
}

export function PetForm({ value, onChange, requireDob = true, showSpecies = true }: { value: PetInput; onChange: (v: PetInput) => void; requireDob?: boolean; showSpecies?: boolean }) {
  const { breeds } = usePets()
  const listId = useId()
  const set = <K extends keyof PetInput>(k: K) => (v: PetInput[K]) => onChange({ ...value, [k]: v })
  const text = (k: keyof PetInput, label: string, extra: Partial<Parameters<typeof TextField>[0]> = {}) => (
    <TextField label={label} value={(value[k] as string | undefined) ?? ''} onChange={(v) => onChange({ ...value, [k]: v })} {...extra} />
  )
  const options = breeds.filter((b) => b.species === value.species)

  return (
    <div className="pets-stack">
      <div className="pets-grid2">
        {showSpecies && (
          <SelectField
            label="Type of pet"
            value={value.species}
            onChange={(v) => onChange({ ...value, species: v as Species, breed: '' })}
            options={SPECIES.map((s) => [s.key, s.label])}
          />
        )}
        {text('name', 'Pet’s name', { required: true, maxLength: 80 })}
        {text('date_of_birth', 'Date of birth', { type: 'date', required: requireDob, max: todayIso(), hint: 'An estimate is fine.' })}
        {(value.species === 'other' || value.species === 'reptile' || value.species === 'bird') && text('species_detail', 'What kind of animal?')}
        <Field label="Breed">
          {(id) => (
            <>
              <input id={id} list={listId} value={value.breed ?? ''} placeholder="Start typing or choose" onChange={(e) => set('breed')(e.target.value)} />
              <datalist id={listId}>{options.map((b) => <option key={b.name} value={b.name} />)}</datalist>
            </>
          )}
        </Field>
        <SelectField label="Gender" value={value.gender ?? 'unknown'} onChange={set('gender')} options={[['unknown', 'Not sure'], ['female', 'Female'], ['male', 'Male']]} />
        <SelectField label="Sterilised" value={value.sterilised ?? ''} onChange={set('sterilised')} placeholder="Not sure" options={[['true', 'Yes'], ['false', 'No']]} />
        {!value.id && text('existing_conditions', 'Existing health conditions', { wide: true, placeholder: 'Leave blank if none', hint: 'Insurers usually ask about these.' })}
      </div>

      <details className="pets-more" open={Boolean(value.id)}>
        <summary>More details (optional)</summary>
        <h4>About your pet</h4>
        <div className="pets-grid2">
          {text('colour', 'Colour')}
          {text('weight_kg', 'Weight (kg)', { type: 'number', min: 0, step: '0.1' })}
          {text('acquisition_date', 'Date you got your pet', { type: 'date', max: todayIso() })}
          {text('household', 'Household')}
        </div>
        <h4>Identification</h4>
        <div className="pets-grid2">
          {text('microchip_number', 'Microchip number')}
          {text('registration_number', 'Registration number')}
        </div>
        <h4>Lifestyle</h4>
        <div className="pets-grid2">
          <SelectField label="Where they live" value={value.lifestyle ?? ''} onChange={set('lifestyle')} placeholder="Choose" options={[['indoor', 'Indoors'], ['outdoor', 'Outdoors'], ['indoor_outdoor', 'Indoors and outdoors']]} />
          <SelectField label="Activity level" value={value.activity_level ?? ''} onChange={set('activity_level')} placeholder="Choose" options={[['low', 'Low'], ['moderate', 'Moderate'], ['high', 'High']]} />
          <label className="pets-check is-wide"><input type="checkbox" checked={Boolean(value.working_animal)} onChange={(e) => set('working_animal')(e.target.checked)} /> This is a working animal</label>
        </div>
        <h4>Vet</h4>
        <div className="pets-grid2">
          {text('vet_practice', 'Veterinary practice', { wide: true })}
          {text('vet_name', 'Vet’s name')}
          {text('vet_phone', 'Vet’s phone', { type: 'tel' })}
        </div>
      </details>
    </div>
  )
}
