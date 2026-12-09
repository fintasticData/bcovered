import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Loader2, MapPin, MessageCircle, Shield } from 'lucide-react'
import { growthGetMicrosite } from '../api'
import { GrowthEnquiryForm } from '../components/GrowthEnquiryForm'
import { GrowthMeta } from '../components/GrowthMeta'

export default function BrokerMicrositePage() {
  const { slug = '' } = useParams()
  const q = useQuery({
    queryKey: ['growth-microsite', slug],
    queryFn: () => growthGetMicrosite(slug, 'sample'),
    enabled: Boolean(slug),
  })

  if (q.isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  const m = q.data
  if (!m) {
    return (
      <div className="rounded-2xl border border-navy-100 bg-white p-8 text-center">
        <h1 className="text-2xl font-semibold">Broker page not found</h1>
        <p className="mt-2 text-navy-600">This microsite is not published.</p>
        <Link to="/growth/cover/car-insurance" className="btn-brand mt-4 inline-flex">
          Browse car insurance
        </Link>
      </div>
    )
  }

  const content = (m.content ?? {}) as { headline?: string; intro?: string; ava_prompt?: string }
  const contact = (m.contact ?? {}) as { email?: string; phone?: string }
  const specialisations = (m.specialisations as string[]) ?? []
  const areas = (m.service_areas as string[]) ?? []
  const path = String(m.canonical_path ?? `/growth/b/${slug}`)
  const title = String(m.meta_title ?? `${m.display_name} | B-Covered`)
  const description = String(m.meta_description ?? content.intro ?? '')

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'InsuranceAgency',
    name: String(m.brokerage ?? 'B-Covered'),
    employee: {
      '@type': 'Person',
      name: String(m.display_name),
      jobTitle: 'Insurance broker',
      email: contact.email,
      telephone: contact.phone,
    },
    areaServed: areas,
    url: path,
  }

  return (
    <>
      <GrowthMeta title={title} description={description} canonicalPath={path} jsonLd={jsonLd} />
      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Broker microsite</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-navy-950">{String(m.display_name)}</h1>
          <p className="mt-2 text-navy-600">{String(m.brokerage)}</p>
          <p className="mt-6 text-lg text-navy-800">{content.headline}</p>
          <p className="mt-3 text-navy-700">{content.intro}</p>

          <div className="mt-6 flex flex-wrap gap-2">
            {specialisations.map((s) => (
              <span key={s} className="rounded-full bg-teal-100/80 px-3 py-1 text-xs font-medium text-teal-900">
                {s}
              </span>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-2 text-sm text-navy-700">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Service areas: {areas.join(', ') || 'South Africa'}</span>
          </div>

          <div className="mt-8 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <MessageCircle className="h-4 w-4" /> Ask Ava
            </p>
            <p className="mt-2 text-sm text-navy-700">{content.ava_prompt}</p>
            <p className="mt-3 text-xs text-navy-600">
              Ava helps you prepare questions. Your enquiry is attributed to {String(m.display_name)} and does not create
              an account.
            </p>
          </div>

          <div className="mt-8 flex items-start gap-2 rounded-xl border border-navy-100 bg-white/80 p-4 text-xs text-navy-600">
            <Shield className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{String(m.regulatory_disclosure)}</p>
          </div>
        </div>

        <GrowthEnquiryForm
          growthSource="growth_microsite"
          interestDefault="Personal insurance quotation"
          pagePath={path}
          micrositeSlug={String(m.slug)}
          referralCode={m.referral_code ? String(m.referral_code) : undefined}
          heading={`Contact ${String(m.display_name).split(' ')[0]}`}
        />
      </div>
    </>
  )
}
