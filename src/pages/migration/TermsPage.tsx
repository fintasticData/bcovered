import { Fragment, type ReactNode } from 'react'
import { Hero } from './components/site'
import { websiteDoc } from './content/assets'
import { TERMS } from './content/terms'

function lines(items: string[]) {
  const out: ReactNode[] = []
  let bullets: string[] = []
  const flush = () => {
    if (!bullets.length) return
    out.push(
      <ul key={out.length} className="dots">
        {bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>,
    )
    bullets = []
  }
  for (const l of items) {
    if (l.startsWith('- ')) bullets.push(l.slice(2))
    else {
      flush()
      out.push(<p key={out.length}>{l}</p>)
    }
  }
  flush()
  return out
}

export default function MigrationTermsPage() {
  return (
    <>
      <Hero title="Terms & Conditions" />
      <section className="band tight">
        <div className="wrap">
          <div className="prose">
            <ul className="links">
              <li>
                <a href={websiteDoc('bcovered-r500-voucher-compare-incentive-terms.pdf')}>BCovered R500 Voucher Compare Incentive Terms and Conditions</a>
              </li>
              <li>
                <a href={websiteDoc('bcovered-r1000-november-competition-terms.pdf')}>BCovered R1000 November Competition Terms and Conditions</a>
              </li>
            </ul>
            {TERMS.map((s) => (
              <Fragment key={s.title}>
                <h2>{s.title}</h2>
                {lines(s.lines)}
              </Fragment>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
