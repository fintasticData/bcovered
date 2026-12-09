import { FormEvent, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import {
  growthEnquiryError,
  growthSubmitEnquiry,
  readUtm,
  type GrowthEnquiryResult,
} from '../api'

type Props = {
  growthSource: 'growth_microsite' | 'growth_landing' | 'growth_tool'
  interestDefault: string
  pagePath: string
  micrositeSlug?: string
  toolSlug?: string
  referralCode?: string | null
  heading?: string
}

export function GrowthEnquiryForm({
  growthSource,
  interestDefault,
  pagePath,
  micrositeSlug,
  toolSlug,
  referralCode,
  heading = 'Request a quotation',
}: Props) {
  const { search } = useLocation()
  const utm = useMemo(() => readUtm(search), [search])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<GrowthEnquiryResult | null>(null)

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const fd = new FormData(e.currentTarget)
    const consent = fd.get('consent') === 'on'
    if (!consent) {
      setError('Please confirm you consent to B-Covered contacting you about this enquiry.')
      return
    }
    setPending(true)
    try {
      const res = await growthSubmitEnquiry({
        first_names: String(fd.get('first_names') ?? ''),
        surname: String(fd.get('surname') ?? ''),
        phone: String(fd.get('phone') ?? ''),
        email: String(fd.get('email') ?? ''),
        interest: String(fd.get('interest') || interestDefault),
        message: String(fd.get('message') ?? ''),
        consent,
        category: 'sample',
        growth_source: growthSource,
        page_path: pagePath,
        microsite_slug: micrositeSlug,
        tool_slug: toolSlug,
        referral_code: referralCode ?? undefined,
        campaign: utm.utm_campaign,
        keyword: utm.utm_term,
        utm,
      })
      setResult(res)
    } catch (err) {
      setError(growthEnquiryError(err))
    } finally {
      setPending(false)
    }
  }

  if (result?.ok) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h3 className="mt-3 text-xl font-semibold text-navy-900">Thank you</h3>
        <p className="mt-2 text-sm text-navy-700">
          {result.referrer_name} at {result.brokerage} has your enquiry. Reference{' '}
          <span className="font-mono font-semibold">{result.reference}</span>.
        </p>
        <p className="mt-2 text-xs text-amber-800">Sample enquiry for demonstration — not a live policy.</p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm" noValidate>
      <h3 className="text-lg font-semibold text-navy-900">{heading}</h3>
      <p className="flex items-start gap-2 text-xs text-navy-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        POPIA: we only use your details to respond to this enquiry. Marketing consent is not implied.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="field-label">First name</span>
          <input name="first_names" className="field" required autoComplete="given-name" />
        </label>
        <label className="block text-sm">
          <span className="field-label">Surname</span>
          <input name="surname" className="field" required autoComplete="family-name" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="field-label">Phone</span>
          <input name="phone" className="field" type="tel" autoComplete="tel" />
        </label>
        <label className="block text-sm">
          <span className="field-label">Email</span>
          <input name="email" className="field" type="email" autoComplete="email" />
        </label>
      </div>
      <label className="block text-sm">
        <span className="field-label">Interest</span>
        <input name="interest" className="field" defaultValue={interestDefault} />
      </label>
      <label className="block text-sm">
        <span className="field-label">Message (optional)</span>
        <textarea name="message" className="field min-h-[72px]" rows={3} />
      </label>
      <label className="flex items-start gap-2 text-sm text-navy-800">
        <input type="checkbox" name="consent" className="mt-1" required />
        <span>I consent to B-Covered contacting me about this insurance enquiry.</span>
      </label>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <button type="submit" className="btn-brand w-full sm:w-auto" disabled={pending}>
        {pending ? <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> : null}
        Send enquiry
      </button>
    </form>
  )
}
