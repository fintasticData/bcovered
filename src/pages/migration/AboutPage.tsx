import { Benefits, CoverCards, Hero, HowItWorks, Partners } from './components/site'
import { ART } from './content/website'

export default function MigrationAboutPage() {
  return (
    <>
      <Hero title="About us" lead="We are specialised in digital insurance." art={ART.contents} />
      <section className="band tight">
        <div className="wrap split">
          <h2>People back at the centre of insurance</h2>
          <div>
            <p>
              BCovered was created to put people back at the centre of the insurance experience. We’ve built client-first solutions that bring car, home contents and building insurance into one easy-to-use space. From streamlined comparisons to centralised management, we’re here to remove the guesswork and give you back control.
            </p>
            <p style={{ marginTop: 16 }}>
              Our brand is built on trust, accessibility, and modern simplicity, so you can feel empowered, protected, and informed at every step.
            </p>
          </div>
        </div>
      </section>
      <Partners />
      <HowItWorks />
      <section className="band">
        <div className="wrap why">
          <h2>What you get</h2>
          <Benefits />
        </div>
      </section>
      <section className="band mist">
        <div className="wrap">
          <h2>Choose your cover</h2>
          <CoverCards />
        </div>
      </section>
    </>
  )
}
