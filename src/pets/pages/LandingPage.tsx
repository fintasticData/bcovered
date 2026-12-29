import { Link } from 'react-router-dom'
import { ArrowRight, MessageCircle, Phone, ShieldCheck } from 'lucide-react'
import { Calculator } from '../components/Calculator'
import { EnquiryForm } from '../components/EnquiryForm'
import { avaPetsHref, AvailabilityMark, Loading, LoginActions, Notice, SectionHead } from '../components/ui'
import { BENEFITS, HOW_IT_WORKS, PET_FAQS, petsPath, SERVICES, SPECIES, speciesInfo, TIER_INFO } from '../content'
import { fromPremium, fromSpecies } from '../lib/comparison'
import { excessLabel, rand } from '../lib/format'
import { TIERS } from '../lib/quoteEngine'
import { usePets } from '../PetsSession'
import type { Availability, PetProduct, Tier } from '../types'

const RANK: Availability[] = ['included', 'limited', 'optional', 'excluded']
function tierAvailability(products: PetProduct[], tier: Tier, key: string): Availability | null {
  const vals = products.filter((p) => p.tier === tier).map((p) => p.benefits.find((b) => b.key === key)?.availability).filter(Boolean) as Availability[]
  if (!vals.length) return null
  return RANK.find((a) => vals.includes(a)) ?? null
}

export default function LandingPage() {
  const { products, productsLoading, productsError, household } = usePets()
  const featured = TIERS.map((t) => products.find((p) => p.tier === t)).filter((p): p is PetProduct => Boolean(p))
  const maxDiscount = Math.max(0, ...products.map((p) => p.multi_pet_discount_pct))

  return (
    <>
      <section className="pets-hero">
        <div className="mig-wrap pets-hero-inner">
          <div className="pets-hero-copy pets-rise">
            <span className="mig-eyebrow">B-Covered Pets</span>
            <h1>Big love. Smaller vet bills.</h1>
            <p>Protect the four-legged members of your family.</p>
            <div className="pets-actions">
              <Link className="mig-btn mig-btn-mint" to={petsPath('quote')}>Get pet insurance <ArrowRight size={18} aria-hidden /></Link>
              {products.length > 0
                ? <Link className="mig-btn pets-btn-light" to={petsPath('compare')}>Compare cover</Link>
                : <Link className="mig-btn pets-btn-light" to={petsPath('my')}>My Pets</Link>}
            </div>
            <div className="pets-hero-links">
              <Link to={petsPath('review')}><ShieldCheck size={16} aria-hidden /> Review my existing cover</Link>
              <Link to={avaPetsHref()}><MessageCircle size={16} aria-hidden /> Talk to Ava</Link>
            </div>
          </div>
          <div className="pets-hero-art pets-rise">
            <img src="/pets/hero.jpg" alt="A happy dog and cat together" />
          </div>
        </div>
      </section>

      <section className="mig-section" id="select-pet">
        <div className="mig-wrap">
          <SectionHead eyebrow="Select your pet" title="Who are we looking after?" lead="Choose your pet to get started. Insurers decide which pets they cover." />
          <div className="pets-species">
            {SPECIES.map((s) => {
              const count = products.filter((p) => p.species.includes(s.key)).length
              return (
                <Link key={s.key} className="pets-species-card" to={petsPath(`my?add=${s.key}`)}>
                  <img src={s.image} alt="" loading="lazy" />
                  <span className="pets-species-body">
                    <strong>{s.label}</strong>
                    <small>{s.blurb}</small>
                    {products.length > 0 && (
                      <em className={count ? '' : 'is-none'}>{count ? `${count} ${count === 1 ? 'product' : 'products'}` : 'Ask a broker'}</em>
                    )}
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap">
          <SectionHead eyebrow="How it works" title="Pet insurance, made simple" />
          <ol className="pets-steps">
            {HOW_IT_WORKS.map((s, i) => (
              <li key={s.title} className="pets-card">
                <span className="pets-node">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mig-section" id="products">
        <div className="mig-wrap">
          <SectionHead eyebrow={products.length ? 'Compare products' : 'Cover levels'} title="Find the level of cover that suits you" lead="Four levels of cover, from accident-only to premium." />
          {productsLoading ? <Loading label="Loading products…" /> : productsError ? <Notice tone="error">{productsError}</Notice> : products.length === 0 ? (
            <div className="pets-products">
              {TIERS.map((t) => (
                <article key={t} className="pets-card pets-product">
                  <span className="pets-tier">{TIER_INFO[t].label}</span>
                  <p>{TIER_INFO[t].blurb}</p>
                  <Link className="mig-btn mig-btn-ghost pets-btn-sm" to={petsPath(`quote?tier=${t}`)}>Ask for a quote</Link>
                </article>
              ))}
            </div>
          ) : (
            <>
              <div className="pets-products">
                {featured.map((p) => (
                  <article key={p.id} className="pets-card pets-product">
                    <span className="pets-tier">{TIER_INFO[p.tier].label}</span>
                    <h3>{p.product_name}</h3>
                    <small>{p.insurer_name}</small>
                    <p className="pets-price"><span>from</span> {rand(fromPremium(p))}<span>/month{fromSpecies(p) ? ` for a ${speciesInfo(fromSpecies(p)!).singular}` : ''}</span></p>
                    <dl className="pets-dl">
                      <div><dt>Annual limit</dt><dd>{rand(p.annual_limit)}</dd></div>
                      <div><dt>Excess</dt><dd>{excessLabel(p.excess_rule)}</dd></div>
                      <div><dt>Reimburses</dt><dd>{p.reimbursement_pct}%</dd></div>
                    </dl>
                    <Link className="mig-btn mig-btn-ghost pets-btn-sm" to={petsPath(`compare?ids=${p.id}`)}>Compare</Link>
                  </article>
                ))}
              </div>
              <div className="pets-center"><Link className="mig-btn mig-btn-navy" to={petsPath('compare')}>See all {products.length} products</Link></div>
            </>
          )}
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap">
          <SectionHead eyebrow="What is covered" title="Benefits at a glance" lead={products.length ? 'A guide to what each level of cover may include. Check the individual product for exact terms.' : 'The kinds of benefits pet insurance can include. Your broker will confirm what each policy covers.'} />
          {products.length === 0 && (
            <div className="pets-benefits">
              {BENEFITS.map((b) => <div key={b.key} className="pets-card"><strong>{b.label}</strong><small>{b.blurb}</small></div>)}
            </div>
          )}
          {products.length > 0 && (
            <div className="pets-tablewrap" tabIndex={0} aria-label="Benefits by cover level">
              <table className="pets-table pets-matrix">
                <thead>
                  <tr><th scope="col">Benefit</th>{TIERS.map((t) => <th scope="col" key={t}>{TIER_INFO[t].label}</th>)}</tr>
                </thead>
                <tbody>
                  {BENEFITS.map((b) => (
                    <tr key={b.key}>
                      <th scope="row">{b.label}<small>{b.blurb}</small></th>
                      {TIERS.map((t) => {
                        const a = tierAvailability(products, t, b.key)
                        return <td key={t}>{a ? <AvailabilityMark value={a} /> : '—'}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="mig-section" id="calculator">
        <div className="mig-wrap">
          <SectionHead eyebrow="Vet bill calculator" title="See how a claim could be shared" lead="Adjust the bill and the policy rules to see what the insurer and you might pay." />
          <Calculator />
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap pets-feature">
          <img src="/pets/family.webp" alt="Two dogs and a cat relaxing together" loading="lazy" />
          <div>
            <SectionHead left eyebrow="Multiple pets" title="One household, every pet" lead={`Add all your pets in one go and manage them together.${maxDiscount ? ` Some insurers offer up to ${maxDiscount}% off when you insure more than one pet.` : ''}`} />
            <div className="pets-actions">
              {household ? (
                <>
                  <Link className="mig-btn mig-btn-navy" to={petsPath('my?add=')}>Add a pet</Link>
                  <Link className="mig-btn mig-btn-ghost" to={petsPath('my')}>Open My Pets</Link>
                </>
              ) : (
                <LoginActions next={petsPath('my')} />
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mig-section">
        <div className="mig-wrap">
          <SectionHead eyebrow="Pet concierge" title="More than insurance" lead="Ask the B-Covered concierge to help arrange everyday care for your pet." />
          <div className="pets-services">
            {SERVICES.map((s) => (
              <Link key={s.code} className="pets-card pets-service" to={petsPath(`services?trade=${s.code}`)}>
                <strong>{s.label}</strong>
                <small>{s.blurb}</small>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section mig-section-mist">
        <div className="mig-wrap">
          <SectionHead eyebrow="FAQ" title="Questions pet owners ask" />
          <div className="mig-faq">
            {PET_FAQS.map((f) => (
              <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
            ))}
          </div>
        </div>
      </section>

      <section className="mig-section" id="callback">
        <div className="mig-wrap pets-callback">
          <div>
            <SectionHead left eyebrow="Talk to us" title="Prefer a friendly voice?" lead="Leave your details and a B-Covered broker will call you back about cover for your pet." />
            <p className="pets-inline"><Phone size={18} aria-hidden /> No obligation. We only use your details to respond.</p>
          </div>
          <div className="pets-card">
            <EnquiryForm interest="Pet insurance" />
          </div>
        </div>
      </section>
    </>
  )
}
