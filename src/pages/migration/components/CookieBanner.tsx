import { Link } from 'react-router-dom'

export function CookieBanner({ onAccept }: { onAccept: () => void }) {
  return (
    <section className="cookie" aria-label="Cookies">
      <p>
        We use cookies to improve your experience, analyse site traffic, and serve advertising. By continuing to use this website, you consent to our{' '}
        <Link to="/terms">Terms &amp; Conditions</Link>.
      </p>
      <button className="bc-btn" type="button" onClick={onAccept}>
        Got it
      </button>
    </section>
  )
}
