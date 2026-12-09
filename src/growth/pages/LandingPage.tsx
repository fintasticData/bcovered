import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { growthGetLanding } from '../api'
import { GrowthEnquiryForm } from '../components/GrowthEnquiryForm'
import { GrowthMeta } from '../components/GrowthMeta'

type Section = { heading?: string; body?: string }
type Faq = { q?: string; a?: string }

export default function LandingPage() {
  const { slug = '' } = useParams()
  const q = useQuery({
    queryKey: ['growth-landing', slug],
    queryFn: () => growthGetLanding(slug, 'sample'),
    enabled: Boolean(slug),
  })

  if (q.isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  const page = q.data
  if (!page) {
    return (
      <div className="rounded-2xl border border-navy-100 bg-white p-8 text-center">
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <Link to="/growth/b/naledi" className="btn-brand mt-4 inline-flex">
          Meet a broker
        </Link>
      </div>
    )
  }

  const body = (page.body ?? {}) as { sections?: Section[]; faqs?: Faq[] }
  const path = String(page.canonical_path ?? `/growth/cover/${slug}`)
  const title = String(page.meta_title)
  const description = String(page.meta_description)

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: path,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: (body.faqs ?? []).map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ]

  return (
    <>
      <GrowthMeta title={title} description={description} canonicalPath={path} jsonLd={jsonLd} />
      <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <article>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Insurance guide</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{String(page.title)}</h1>
          <div className="mt-8 space-y-6">
            {(body.sections ?? []).map((s, i) => (
              <section key={i}>
                <h2 className="text-xl font-semibold text-navy-900">{s.heading}</h2>
                <p className="mt-2 text-navy-700">{s.body}</p>
              </section>
            ))}
          </div>
          {(body.faqs?.length ?? 0) > 0 && (
            <div className="mt-10 space-y-4">
              <h2 className="text-xl font-semibold">Questions</h2>
              {body.faqs!.map((f, i) => (
                <div key={i} className="rounded-xl border border-navy-100 bg-white/80 p-4">
                  <p className="font-medium text-navy-900">{f.q}</p>
                  <p className="mt-1 text-sm text-navy-700">{f.a}</p>
                </div>
              ))}
            </div>
          )}
          <p className="mt-8 text-sm text-navy-600">
            Try the{' '}
            <Link to="/growth/tools/excess-compare" className="font-semibold text-brand-800 underline-offset-2 hover:underline">
              excess comparison tool
            </Link>{' '}
            or speak to{' '}
            <Link to="/growth/b/naledi" className="font-semibold text-brand-800 underline-offset-2 hover:underline">
              Naledi
            </Link>
            .
          </p>
        </article>
        <GrowthEnquiryForm
          growthSource="growth_landing"
          interestDefault={String(page.title)}
          pagePath={path}
          referralCode={page.referral_code ? String(page.referral_code) : undefined}
        />
      </div>
    </>
  )
}
