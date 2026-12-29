import { Link } from 'react-router-dom'
import { CoverCards, Hero } from './components/site'

export default function MigrationNotFoundPage() {
  return (
    <>
      <Hero title="We can’t find that page" lead="The link may be old or mistyped. Try one of these instead." />
      <section className="band tight">
        <div className="wrap">
          <h2>Choose your cover</h2>
          <CoverCards />
          <div className="more">
            <Link to="/" className="bc-btn line">
              Go to the homepage
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
