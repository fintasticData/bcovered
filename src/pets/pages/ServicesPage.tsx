import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Clock, MapPin, Phone } from 'lucide-react'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import { errorText } from '../api'
import { usePetActions } from '../components/PetActions'
import { AreaField, Badge, Empty, Loading, Notice, PageHead, RequireHousehold, SelectField, TextField, useAction } from '../components/ui'
import { petsPath, SERVICES } from '../content'
import { todayIso } from '../lib/format'
import { usePets } from '../PetsSession'
import type { ServiceProvider } from '../types'
import { ServiceCard } from './PetProfilePage'

export default function ServicesPage() {
  return <RequireHousehold title="Pet services"><Services /></RequireHousehold>
}

function Services() {
  const { api, household } = usePets()
  const actions = usePetActions()
  const [params, setParams] = useSearchParams()
  const tradeParam = params.get('trade') ?? ''
  const trade = SERVICES.some((s) => s.code === tradeParam) ? tradeParam : ''
  const [areaInput, setAreaInput] = useState('')
  const [area, setArea] = useState('')
  const [booking, setBooking] = useState<{ trade: string; provider?: ServiceProvider } | null>(null)

  const all = useQuery({
    queryKey: ['pets', 'providers', household!.tenant_id],
    queryFn: () => api!.providers(null, null),
  })
  const filtered = useQuery({
    queryKey: ['pets', 'providers', household!.tenant_id, trade, area],
    enabled: Boolean(all.data?.length),
    queryFn: () => api!.providers(trade || null, area || null),
  })
  const setTrade = (t: string) => {
    const next = new URLSearchParams(params)
    if (t) next.set('trade', t)
    else next.delete('trade')
    setParams(next, { replace: true })
  }
  const requests = household!.pets
    .flatMap((pet) => pet.services.filter((s) => s.kind === 'pet_service').map((service) => ({ pet, service })))
    .sort((a, b) => b.service.created_at.localeCompare(a.service.created_at))
  const current = SERVICES.find((s) => s.code === trade)
  const hasProviders = Boolean(all.data?.length)

  return (
    <>
      <PageHead eyebrow="Pet concierge" title="Pet services" lead={hasProviders ? 'Find a provider or ask our concierge to arrange it for you.' : 'Choose a service and our concierge will arrange it for you.'} />
      <div className="mig-wrap pets-page">
        {household!.pets.length === 0 && (
          <Notice>
            Add a pet before requesting a service. <button type="button" className="pets-link" onClick={() => actions.addPet()}>Add a pet</button>
          </Notice>
        )}
        <section className="pets-stack">
          <h2>Your requests</h2>
          {requests.length === 0 && <p className="pets-fine">You have not requested any services yet.</p>}
          {requests.map(({ pet, service }) => <ServiceCard key={service.id} pet={pet} service={service} actions={actions} />)}
        </section>

        {all.isLoading ? <Loading label="Loading services…" /> : all.error ? <Notice tone="error">{errorText(all.error)}</Notice> : !hasProviders ? (
          <section className="pets-stack">
            <h2>Request a service</h2>
            {trade === 'pet_emergency_vet' && <Notice tone="error">If your pet is in danger, phone the nearest emergency vet straight away.</Notice>}
            <div className="pets-services">
              {[...SERVICES].sort((a, b) => Number(b.code === trade) - Number(a.code === trade)).map((s) => (
                <button type="button" key={s.code} className="pets-card pets-service" onClick={() => setBooking({ trade: s.code })}>
                  <strong>{s.label}</strong>
                  <small>{s.blurb}</small>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            <div className="pets-chips" role="group" aria-label="Service">
              <button type="button" className={!trade ? 'is-on' : ''} aria-pressed={!trade} onClick={() => setTrade('')}>All</button>
              {SERVICES.map((s) => (
                <button type="button" key={s.code} className={trade === s.code ? 'is-on' : ''} aria-pressed={trade === s.code} onClick={() => setTrade(s.code)}>{s.label}</button>
              ))}
            </div>
            {trade === 'pet_emergency_vet' && <Notice tone="error">If your pet is in danger, phone the nearest emergency vet straight away.</Notice>}
            <form className="pets-toolbar" onSubmit={(e) => { e.preventDefault(); setArea(areaInput.trim()) }}>
              <input className="pets-select" aria-label="Suburb or city" placeholder="Suburb or city" value={areaInput} onChange={(e) => setAreaInput(e.target.value)} />
              <button className="mig-btn mig-btn-ghost pets-btn-sm">Search</button>
              <span className="pets-spacer" />
              <button type="button" className="mig-btn mig-btn-navy pets-btn-sm" onClick={() => setBooking({ trade: trade || 'pet_vet' })}>
                Ask concierge{current ? ` for ${current.label.toLowerCase()}` : ''}
              </button>
            </form>
            {filtered.isLoading ? <Loading label="Finding providers…" /> : filtered.error ? <Notice tone="error">{errorText(filtered.error)}</Notice> : !filtered.data?.length ? (
              <Empty title="No listed providers here yet"><p>Our concierge can still arrange this for you.</p></Empty>
            ) : (
              <div className="pets-products">
                {filtered.data.map((p) => (
                  <article key={p.id} className="pets-card pets-product">
                    <h3>{p.name}</h3>
                    {p.after_hours && <Badge tone="success">After hours</Badge>}
                    <p className="pets-inline"><MapPin size={15} aria-hidden /> {p.address ?? [p.suburb, p.city].filter(Boolean).join(', ')}</p>
                    {p.hours?.summary && <p className="pets-inline"><Clock size={15} aria-hidden /> {p.hours.summary}</p>}
                    {p.phone && <a className="pets-inline pets-link" href={`tel:${p.phone}`}><Phone size={15} aria-hidden /> {p.phone}</a>}
                    <button type="button" className="mig-btn mig-btn-ghost pets-btn-sm" onClick={() => setBooking({ trade: trade || p.trades?.find((t) => t.startsWith('pet_')) || 'pet_vet', provider: p })}>Request</button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <RightSlideout open={Boolean(booking)} onClose={() => setBooking(null)} title="Request a service" subtitle={booking?.provider?.name} footer={null}>
        {booking && <BookingForm trade={booking.trade} provider={booking.provider} petId={params.get('pet')} />}
      </RightSlideout>
      {actions.layer}
    </>
  )
}

function BookingForm({ trade, provider, petId }: { trade: string; provider?: ServiceProvider; petId: string | null }) {
  const { api, household, refresh } = usePets()
  const pets = household!.pets
  const [f, setF] = useState({
    pet: pets.find((p) => p.id === petId)?.id ?? pets[0]?.id ?? '',
    trade,
    address: household!.customer.region ?? '',
    preferred_date: '',
    message: '',
  })
  const [ref, setRef] = useState<string | null>(null)
  const action = useAction()
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }))
  if (!pets.length) return <Notice>Add a pet first in <Link className="pets-link" to={petsPath('my?add=')}>My Pets</Link>.</Notice>
  if (ref) return <Notice tone="success">Request {ref} has been sent to the concierge.</Notice>
  return (
    <form className="mig-form" onSubmit={(e) => {
      e.preventDefault()
      void action.run(async () => {
        const r = await api!.requestService(f.pet, { trade: f.trade, address: f.address, preferred_date: f.preferred_date, message: f.message, provider_id: provider?.id ?? null })
        setRef(r.reference)
        await refresh()
      })
    }}>
      {f.trade === 'pet_emergency_vet' && <Notice tone="error">If your pet is in danger, phone the nearest emergency vet straight away.</Notice>}
      <SelectField label="Pet" value={f.pet} onChange={set('pet')} options={pets.map((p) => [p.id, p.name])} />
      {!provider && <SelectField label="Service" value={f.trade} onChange={set('trade')} options={SERVICES.map((s) => [s.code, s.label])} />}
      <TextField label="Address or area" value={f.address} onChange={set('address')} />
      <TextField label="Preferred date" type="date" min={todayIso()} value={f.preferred_date} onChange={set('preferred_date')} />
      <AreaField label="Details" value={f.message} onChange={set('message')} />
      {action.error && <Notice tone="error">{action.error}</Notice>}
      <div><button className="mig-btn mig-btn-navy" disabled={action.busy}>{action.busy ? 'Sending…' : 'Send request'}</button></div>
    </form>
  )
}
