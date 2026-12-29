import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Plus } from 'lucide-react'
import { ComparisonTable } from '../components/ComparisonTable'
import { Empty, Loading, Notice, PageHead } from '../components/ui'
import { isSpecies, petsPath, SPECIES, TIER_INFO } from '../content'
import { fromPremium } from '../lib/comparison'
import { rand } from '../lib/format'
import { TIERS } from '../lib/quoteEngine'
import { usePets } from '../PetsSession'

const MAX = 4

export default function ComparePage() {
  const { products, productsLoading, productsError } = usePets()
  const [params, setParams] = useSearchParams()
  const tier = params.get('tier') ?? ''
  const speciesParam = params.get('species')
  const species = isSpecies(speciesParam) ? speciesParam : ''
  const idsParam = params.get('ids')

  const ids = useMemo(() => {
    if (idsParam !== null) return idsParam.split(',').filter((id) => products.some((p) => p.id === id)).slice(0, MAX)
    return TIERS.map((t) => products.find((p) => p.tier === t)?.id).filter((id): id is string => Boolean(id))
  }, [idsParam, products])

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v || k === 'ids') next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }
  const toggle = (id: string) => update({ ids: (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]).slice(0, MAX).join(',') })

  const visible = products.filter((p) => (!tier || p.tier === tier) && (!species || p.species.includes(species)))
  const cols = ids.map((id) => ({ product: products.find((p) => p.id === id)! }))

  return (
    <>
      <PageHead eyebrow="Compare cover" title="Compare pet insurance" lead={`Choose up to ${MAX} products to see them side by side. Get a quote for premiums based on your own pet.`}>
        <Link className="mig-btn mig-btn-mint" to={petsPath('quote')}>Get my quotes</Link>
      </PageHead>
      <div className="mig-wrap pets-page">
        {productsLoading ? <Loading label="Loading products…" /> : productsError ? <Notice tone="error">{productsError}</Notice> : products.length === 0 ? (
          <Empty title="Your broker will compare options for you">
            <p>Request a quote and a B-Covered broker will put together the options for your pet.</p>
            <Link className="mig-btn mig-btn-navy pets-btn-sm" to={petsPath('quote')}>Request a quote</Link>
          </Empty>
        ) : (
          <>
            <div className="pets-filters">
              <div className="pets-chips" role="group" aria-label="Cover level">
                <button type="button" className={!tier ? 'is-on' : ''} aria-pressed={!tier} onClick={() => update({ tier: '' })}>All levels</button>
                {TIERS.map((t) => (
                  <button type="button" key={t} className={tier === t ? 'is-on' : ''} aria-pressed={tier === t} onClick={() => update({ tier: t })}>{TIER_INFO[t].label}</button>
                ))}
              </div>
              <label className="pets-inline">
                Pet
                <select className="pets-select" value={species} onChange={(e) => update({ species: e.target.value })}>
                  <option value="">Any</option>
                  {SPECIES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </label>
            </div>
            {visible.length === 0 ? (
              <Empty title="No products match these filters">
                <p>Try another filter, or ask a broker to look for cover.</p>
                <Link className="mig-btn mig-btn-navy pets-btn-sm" to={`${petsPath()}#callback`}>Request a callback</Link>
              </Empty>
            ) : (
              <div className="pets-picker">
                {visible.map((p) => {
                  const on = ids.includes(p.id)
                  return (
                    <button type="button" key={p.id} className={`pets-pick${on ? ' is-on' : ''}`} aria-pressed={on} disabled={!on && ids.length >= MAX} onClick={() => toggle(p.id)}>
                      <span className="pets-pick-icon">{on ? <Check size={14} /> : <Plus size={14} />}</span>
                      <span>
                        <strong>{p.product_name}</strong>
                        <small>{p.insurer_name}</small>
                        <small>{TIER_INFO[p.tier].label} · from {rand(species ? p.base_monthly_premium[species] : fromPremium(p))}/m</small>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
            {ids.length >= MAX && <p className="pets-fine">You are comparing {MAX} products. Remove one to add another.</p>}
            {cols.length ? (
              <ComparisonTable cols={cols} onRemove={toggle} />
            ) : (
              <Empty title="Select products to compare" />
            )}
          </>
        )}
      </div>
    </>
  )
}
