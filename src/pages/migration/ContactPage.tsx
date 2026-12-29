import { Hero, Icon } from './components/site'
import { SUPPORT_EMAIL, WHATSAPP } from './content/website'
import { FORMS } from './forms/formSpec'
import { SteppedForm } from './forms/SteppedForm'

export default function MigrationContactPage() {
  return (
    <>
      <Hero title="Contact us" lead="Have a question or need help choosing the right cover? Our friendly support team is here to assist you every step of the way." />
      <section className="band tight">
        <div className="wrap quote">
          <div className="aside">
            <h2>Talk to us</h2>
            <ul className="facts">
              <li>
                <Icon name="mail" />
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </li>
              <li>
                <Icon name="chat" />
                <a href={WHATSAPP}>Chat with us on WhatsApp</a>
              </li>
              <li>
                <Icon name="clock" />
                Mon - Fri: 08:00 - 17:00
              </li>
            </ul>
          </div>
          <SteppedForm spec={FORMS.contact} />
        </div>
      </section>
    </>
  )
}
