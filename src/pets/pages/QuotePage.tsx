import { useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from 'lucide-react'
import { newKey, type QuoteRequest } from '../api'
import { blankPet, PetForm, validatePet } from '../components/PetForm'
import { Badge, Notice, PageHead, PetPhoto, RequireHousehold, useAction } from '../components/ui'
import { BENEFITS, isSpecies, petsPath, SPECIES, speciesInfo, TIER_INFO } from '../content'
import { excessLabel, petSummary, rand } from '../lib/format'
import { sortOffers, TIERS } from '../lib/quoteEngine'
import { usePets } from '../PetsSession'
import type { PetInput, Species, Tier } from '../types'

const STEPS = ['Your pets', 'Cover', 'Request sent'] as const
type Draft = { key: string; input: PetInput }

export default function QuotePage() {
  return <RequireHousehold title="Get a pet insurance quote"><Quote /></RequireHousehold>
}

function Quote() {
  const { api, household, refresh, products } = usePets()
  const [params] = useSearchParams()
  const pets = household!.pets
  const speciesParam = params.get('species')
  const petParam = pets.find((p) => p.id === params.get('pet'))?.id

  const [step, setStep] = useState(petParam ? 1 : 0)
  const [chosen, setChosen] = useState<string[]>(petParam ? [petParam] : [])
  const [drafts, setDrafts] = useState<Draft[]>(() => (isSpecies(speciesParam) ? [{ key: newKey(), input: blankPet(speciesParam) }] : []))
  const [editing, setEditing] = useState<string | null>(drafts[0]?.key ?? null)
  const [tier, setTier] = useState<Tier | ''>(() => TIERS.find((t) => t === params.get('tier')) ?? '')
  const [addons, setAddons] = useState<string[]>([])
  const [key, setKey] = useState(newKey)
  const [request, setRequest] = useState<QuoteRequest | null>(null)
  const action = useAction()
  const top = useRef<HTMLDivElement>(null)

  const selected = pets.filter((p) => chosen.includes(p.id))
  const names = selected.map((p) => p.name).join(', ')
  const addonOptions = BENEFITS.filter((b) =>
    products.some((p) => (!tier || p.tier === tier) && p.benefits.some((x) => x.key === b.key && x.availability === 'optional')),
  )

  const go = (s: number) => {
    action.setError(null)
    setStep(s)
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const addDraft = (species: Species) => {
    const k = newKey()
    setDrafts((d) => [...d, { key: k, input: blankPet(species) }])
    setEditing(k)
  }

  const toCover = (e: FormEvent) => {
    e.preventDefault()
    if (!selected.length && !drafts.length) return action.setError('Add at least one pet to continue.')
    for (const d of drafts) {
      const err = validatePet(d.input)
      if (err) {
        setEditing(d.key)
        return action.setError(err)
      }
    }
    void action.run(async () => {
      try {
        for (const d of drafts) {
          const saved = await api!.save(d.input)
          setChosen((c) => [...c, saved.id])
          setDrafts((all) => all.filter((x) => x.key !== d.key))
        }
      } finally {
        if (drafts.length) await refresh()
      }
      go(1)
    })
  }

  const send = () =>
    void action.run(async () => {
      const r = await api!.requestQuotes(selected.map((p) => p.id), tier || null, addons, key)
      setRequest(r)
      await refresh()
      go(2)
    })

  const restart = () => {
    setChosen([])
    setTier('')
    setAddons([])
    setRequest(null)
    setKey(newKey())
    go(0)
  }

  const offers = sortOffers(request?.comparison.offers ?? [])

  return (
    <>
      <PageHead eyebrow="Pet insurance" title="Get quotes for your pets" lead="Tell us about your pets and the cover you want. A B-Covered broker will prepare your quotes." />
      <div className="mig-wrap pets-page" ref={top}>
        <ol className="pets-journey" aria-label="Progress">
          {STEPS.map((label, i) => (
            <li key={label} className={i < step ? 'is-done' : i === step ? 'is-on' : ''} aria-current={i === step ? 'step' : undefined}>
              <span className="pets-node">{i < step ? <Check size={14} /> : i + 1}</span>
              <small>{label}</small>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <form className="pets-card pets-stack" onSubmit={toCover} noValidate>
            <h2>Who would you like to insure?</h2>
            {pets.length > 0 && (
              <div>
                <p className="pets-fine">Choose from your pets.</p>
                <div className="pets-picker">
                  {pets.map((p) => {
                    const on = chosen.includes(p.id)
                    return (
                      <button type="button" key={p.id} className={`pets-pick${on ? ' is-on' : ''}`} aria-pressed={on}
                        onClick={() => setChosen(on ? chosen.filter((x) => x !== p.id) : [...chosen, p.id])}>
                        <PetPhoto pet={p} className="is-thumb" />
                        <span><strong>{p.name}</strong><small>{petSummary(p)}</small></span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {drafts.map((d) => (
              <div key={d.key} className="pets-draft">
                <div className="pets-row">
                  <img className="pets-photo is-thumb" src={speciesInfo(d.input.species).image} alt="" />
                  <button type="button" className="pets-draft-title" onClick={() => setEditing(editing === d.key ? null : d.key)} aria-expanded={editing === d.key}>
                    <strong>{d.input.name || `New ${speciesInfo(d.input.species).singular}`}</strong>
                    <small>{speciesInfo(d.input.species).label}{d.input.breed ? ` · ${d.input.breed}` : ''}</small>
                  </button>
                  <button type="button" className="pets-iconbtn" aria-label={`Remove ${d.input.name || 'pet'}`} onClick={() => setDrafts(drafts.filter((x) => x.key !== d.key))}>
                    <Trash2 size={16} />
                  </button>
                </div>
                {editing === d.key && (
                  <PetForm value={d.input} onChange={(input) => setDrafts(drafts.map((x) => (x.key === d.key ? { ...x, input } : x)))} />
                )}
              </div>
            ))}

            <div>
              <p className="pets-label">{drafts.length || pets.length ? 'Add another pet' : 'Choose your pet'}</p>
              <div className="pets-chips">
                {SPECIES.map((sp) => (
                  <button type="button" key={sp.key} onClick={() => addDraft(sp.key)}><Plus size={14} aria-hidden /> {sp.label}</button>
                ))}
              </div>
            </div>
            {drafts.length > 0 && <p className="pets-fine">New pets are saved to My Pets when you continue.</p>}
            {action.error && <Notice tone="error">{action.error}</Notice>}
            <div className="pets-nav">
              <span />
              <button className="mig-btn mig-btn-navy" disabled={action.busy}>{action.busy ? 'Saving…' : 'Continue'} <ArrowRight size={16} aria-hidden /></button>
            </div>
          </form>
        )}

        {step === 1 && (
          <div className="pets-card pets-stack">
            <h2>What level of cover?</h2>
            <p className="pets-fine">Quoting for {names || 'your pets'}.</p>
            <div className="pets-tiers">
              <button type="button" className={!tier ? 'is-on' : ''} aria-pressed={!tier} onClick={() => setTier('')}>
                <strong>Show me all</strong><small>See every level of cover.</small>
              </button>
              {TIERS.map((t) => (
                <button type="button" key={t} className={tier === t ? 'is-on' : ''} aria-pressed={tier === t} onClick={() => { setTier(t); setAddons([]) }}>
                  <strong>{TIER_INFO[t].label}</strong><small>{TIER_INFO[t].blurb}</small>
                </button>
              ))}
            </div>
            {addonOptions.length > 0 && (
              <fieldset className="pets-fieldset">
                <legend>Optional extras</legend>
                {addonOptions.map((b) => (
                  <label key={b.key} className="pets-check">
                    <input type="checkbox" checked={addons.includes(b.key)}
                      onChange={(e) => setAddons(e.target.checked ? [...addons, b.key] : addons.filter((a) => a !== b.key))} />
                    {b.label}
                  </label>
                ))}
              </fieldset>
            )}
            {action.error && <Notice tone="error">{action.error}</Notice>}
            <div className="pets-nav">
              <button type="button" className="mig-btn mig-btn-ghost" onClick={() => go(0)}><ArrowLeft size={16} aria-hidden /> Back</button>
              <button type="button" className="mig-btn mig-btn-navy" disabled={action.busy || !selected.length} onClick={send}>
                {action.busy ? 'Sending…' : 'Request my quotes'} <ArrowRight size={16} aria-hidden />
              </button>
            </div>
          </div>
        )}

        {step === 2 && request && (
          <div className="pets-stack">
            <div className="pets-card pets-stack pets-done">
              <span className="pets-done-icon"><Check size={28} /></span>
              <h2>Your quote request is with a broker</h2>
              <p>Reference {request.reference}. A B-Covered broker will contact you about cover for {names}.</p>
              <div className="pets-actions">
                <Link className="mig-btn mig-btn-navy" to={selected[0] ? petsPath(`my/${selected[0].id}?tab=quotes`) : petsPath('my')}>View my request</Link>
                <button type="button" className="mig-btn mig-btn-ghost" onClick={restart}>Start a new quote</button>
              </div>
            </div>
            {offers.length > 0 && (
              <div className="pets-offers">
                {offers.map((o) => {
                  const p = products.find((x) => x.id === o.product_rule_id)
                  return (
                    <article key={o.product_rule_id} className="pets-card pets-offer">
                      <div className="pets-row">
                        <span className="pets-tier">{TIER_INFO[o.tier].label}</span>
                        {o.eligible_count < o.pets.length && <Badge tone="attention">{o.eligible_count} of {o.pets.length} pets</Badge>}
                      </div>
                      <h3>{o.product_name}</h3>
                      <small>{o.insurer_name}</small>
                      <p className="pets-price">{rand(o.monthly)}<span>/month</span></p>
                      {p && (
                        <dl className="pets-dl">
                          <div><dt>Annual limit</dt><dd>{rand(p.annual_limit)}</dd></div>
                          <div><dt>Excess</dt><dd>{excessLabel(p.excess_rule)}</dd></div>
                          <div><dt>Reimburses</dt><dd>{p.reimbursement_pct}%</dd></div>
                        </dl>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}
