import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Faqs, Hero, HowItWorks, Icon, Partners, Pic } from './components/site'
import { BENEFITS, PRODUCTS } from './content/website'
import { FORMS } from './forms/formSpec'
import { SteppedForm } from './forms/SteppedForm'

const FACTS = [BENEFITS[4], BENEFITS[6], BENEFITS[7]]

export default function MigrationProductPage() {
  const { pathname, hash } = useLocation()
  const p = PRODUCTS.find((x) => pathname.replace(/\/+$/, '') === `/${x.slug}`) ?? PRODUCTS[0]

  useEffect(() => {
    if (hash === '#quote') document.getElementById('quote-form')?.scrollIntoView({ block: 'start' })
  }, [hash, pathname])

  return (
    <>
      <Hero
        title={p.title}
        lead={p.lead}
        art={p.art}
        action={
          <Link
            to={`/${p.slug}#quote-form`}
            className="bc-btn go"
            onClick={() => {
              if (hash === '#quote-form') document.getElementById('quote-form')?.scrollIntoView({ block: 'start' })
            }}
          >
            Start your quote <Icon name="arrow" />
          </Link>
        }
      />
      <section className="band tight">
        <div className="wrap quote">
          <div className="aside">
            <h2>{p.heading}</h2>
            <p className="lead">{p.intro}</p>
            <ul className="facts">
              {FACTS.map((f) => (
                <li key={f.file}>
                  <Pic {...f} />
                  {f.label}
                </li>
              ))}
            </ul>
          </div>
          <SteppedForm key={p.form} spec={FORMS[p.form]} />
        </div>
      </section>
      <Partners />
      <HowItWorks />
      <section className="band dark">
        <div className="wrap split">
          <h2>Got questions?</h2>
          <Faqs items={p.faqs} />
        </div>
      </section>
    </>
  )
}
