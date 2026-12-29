import { Link } from 'react-router-dom'
import { Benefits, CompareCta, CoverCards, Faqs, FinalCta, HowItWorks, Img, Partners, Post, Wave } from './components/site'
import { FAQS, REVIEWS } from './content/website'
import { useNews } from './lib/websiteApi'

export default function MigrationHomePage() {
  const news = useNews(0, 6)
  const items = news.data?.items ?? []
  return (
    <>
      <section className="hero home dark">
        <div className="wrap">
          <h1 tabIndex={-1}>
            Insurance as simple as{' '}
            <span className="blocks">
              <i>
                <span className="a">A</span>
                <span className="vh">, </span>
                <span className="b">B</span>
                <span className="vh">, </span>
              </i>
              <span className="c">
                <span className="w">
                  Covered<b>.</b>
                </span>
              </span>
            </span>
          </h1>
          <div>
            <p className="say">Compare free car, home contents and building insurance quotes in one place.</p>
            <CompareCta />
          </div>
        </div>
        <Wave />
      </section>
      <section className="band tight">
        <div className="wrap">
          <h2>Choose your cover</h2>
          <p className="lead">What type of insurance do you want to compare?</p>
          <CoverCards />
        </div>
      </section>
      <Partners />
      <HowItWorks />
      <section className="band">
        <div className="wrap why">
          <div>
            <h2>Why South Africans trust BCovered</h2>
            <p className="lead">
              We're not just another comparison site. BCovered is your digital partner in simplifying insurance. Our easy-to-use solution puts you in control, with trusted providers and transparent pricing.
            </p>
          </div>
          <Benefits />
        </div>
      </section>
      <section className="band mist">
        <div className="wrap">
          <h2>Read our latest reviews</h2>
          <div className="greviews">
            <Img file="google-reviews.webp" alt="Google Reviews" w={500} h={202} />
          </div>
          <div className="scroller" tabIndex={0} role="region" aria-label="Customer reviews">
            {REVIEWS.map((r) => (
              <figure key={r.name} className="review">
                <div className="stars" role="img" aria-label="5 out of 5 stars">
                  ★★★★★
                </div>
                <blockquote>{r.quote}</blockquote>
                <figcaption>{r.name}</figcaption>
              </figure>
            ))}
          </div>
          <p className="note">Reviews are customers’ own opinions and are not financial advice.</p>
        </div>
      </section>
      <section className="band">
        <div className="wrap split">
          <div>
            <h2>The cover you need, when you need it</h2>
            <p className="lead">
              Whether you're looking to protect your car, home contents, or building and you just don’t have the time, our platform helps you compare all your insurance needs in one seamless experience. We’re here to simplify the complex insurance process and put you first. Get covered today. Insurance as simple as A, B, Covered.
            </p>
            <div className="more">
              <Link to="/about-us" className="bc-btn line">
                About BCovered
              </Link>
            </div>
          </div>
          <div>
            <h2>Got questions?</h2>
            <Faqs items={FAQS} />
          </div>
        </div>
      </section>
      <section className="band mist">
        <div className="wrap">
          <h2>Read our latest news &amp; blog</h2>
          <p className="lead">Keep up to date with our latest news &amp; blog articles.</p>
          {items.length > 0 && (
            <div className="scroller" tabIndex={0} role="region" aria-label="Latest articles">
              {items.map((a) => (
                <Post key={a.id} a={a} />
              ))}
            </div>
          )}
          <div className="more">
            <Link to="/news" className="bc-btn line">
              View all articles
            </Link>
          </div>
        </div>
      </section>
      <FinalCta />
    </>
  )
}
