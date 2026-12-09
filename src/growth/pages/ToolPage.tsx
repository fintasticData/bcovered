import { FormEvent, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { growthGetTool, growthSaveToolRun } from '../api'
import { GrowthEnquiryForm } from '../components/GrowthEnquiryForm'
import { GrowthMeta } from '../components/GrowthMeta'
import {
  commercialRiskAssessment,
  compareExcess,
  homeContentsAssessment,
  insuranceHealthCheck,
  policyScheduleReview,
  vehicleValueReview,
  type ExcessConfig,
} from '../tools/calculators'

const TENANT = 'a0000000-0000-4000-8000-000000000001'

export default function ToolPage() {
  const { slug = '' } = useParams()
  const sessionKey = useMemo(() => `tool:${slug}:${crypto.randomUUID()}`, [slug])
  const q = useQuery({
    queryKey: ['growth-tool', slug],
    queryFn: () => growthGetTool(slug, 'sample'),
    enabled: Boolean(slug),
  })
  const [output, setOutput] = useState<Record<string, unknown> | null>(null)

  if (q.isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    )
  }

  // Allow known Phase B tools even before DB seed for that slug (fallback metadata).
  const fallbacks: Record<string, { title: string; description: string; disclaimer: string }> = {
    'vehicle-value': {
      title: 'Vehicle insurance value review',
      description: 'Illustrative sum-insured band from purchase price and year.',
      disclaimer: 'Not a quotation or valuation certificate.',
    },
    'health-check': {
      title: 'Insurance health check',
      description: 'Quick completeness score for personal covers.',
      disclaimer: 'Not financial advice.',
    },
    'home-contents': {
      title: 'Home contents assessment',
      description: 'Room-based contents illustration.',
      disclaimer: 'Itemise high-value items with your broker.',
    },
    'commercial-risk': {
      title: 'Commercial risk assessment',
      description: 'Theme checklist for business exposures.',
      disclaimer: 'Not a Risk Twin or advice.',
    },
    'policy-schedule': {
      title: 'Policy schedule review',
      description: 'Structural checklist against pasted schedule text.',
      disclaimer: 'Does not interpret cover.',
    },
    'quote-request': {
      title: 'Quotation request',
      description: 'Send a structured quotation request to a B-Covered broker.',
      disclaimer: 'Starts an enquiry only.',
    },
  }

  const tool = q.data
  const meta = tool
    ? {
        title: String(tool.title),
        description: String(tool.description),
        disclaimer: String(tool.disclaimer),
        path: String(tool.canonical_path ?? `/growth/tools/${slug}`),
        meta_title: String(tool.meta_title ?? tool.title),
        meta_description: String(tool.meta_description ?? tool.description),
        referral_code: tool.referral_code ? String(tool.referral_code) : undefined,
        id: tool.id ? String(tool.id) : undefined,
        config: (tool.calculator_config ?? {}) as ExcessConfig,
      }
    : fallbacks[slug]
      ? {
          title: fallbacks[slug]!.title,
          description: fallbacks[slug]!.description,
          disclaimer: fallbacks[slug]!.disclaimer,
          path: `/growth/tools/${slug}`,
          meta_title: `${fallbacks[slug]!.title} | B-Covered`,
          meta_description: fallbacks[slug]!.description,
          referral_code: 'NALEDI-MZRL',
          id: undefined,
          config: {
            base_premium: 950,
            excess_options: [2500, 5000, 7500, 10000],
            premium_delta_per_1000_excess: -18,
            min_premium: 620,
            max_premium: 1400,
          },
        }
      : null

  if (!meta) {
    return (
      <div className="rounded-2xl border border-navy-100 bg-white p-8 text-center">
        <h1 className="text-2xl font-semibold">Tool not found</h1>
        <Link to="/growth/tools/excess-compare" className="btn-brand mt-4 inline-flex">
          Excess comparison
        </Link>
      </div>
    )
  }

  const persist = async (inputs: Record<string, unknown>, outputs: Record<string, unknown>) => {
    setOutput(outputs)
    if (meta.id) {
      await growthSaveToolRun({
        tenant_id: TENANT,
        tool_id: meta.id,
        session_key: sessionKey,
        inputs,
        outputs,
      })
    }
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: meta.title,
    description: meta.description,
    applicationCategory: 'FinanceApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'ZAR' },
  }

  return (
    <>
      <GrowthMeta
        title={meta.meta_title}
        description={meta.meta_description}
        canonicalPath={meta.path}
        jsonLd={jsonLd}
      />
      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Public tool</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">{meta.title}</h1>
          <p className="mt-3 text-navy-700">{meta.description}</p>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{meta.disclaimer}</p>
          </div>

          <div className="mt-8 rounded-2xl border border-navy-100 bg-white p-5">
            {slug === 'excess-compare' && (
              <ExcessForm
                config={meta.config}
                onRun={(inputs, outputs) => void persist(inputs, outputs)}
              />
            )}
            {slug === 'vehicle-value' && <VehicleForm onRun={(i, o) => void persist(i, o)} />}
            {slug === 'health-check' && <HealthForm onRun={(i, o) => void persist(i, o)} />}
            {slug === 'home-contents' && <ContentsForm onRun={(i, o) => void persist(i, o)} />}
            {slug === 'commercial-risk' && <CommercialForm onRun={(i, o) => void persist(i, o)} />}
            {slug === 'policy-schedule' && <ScheduleForm onRun={(i, o) => void persist(i, o)} />}
            {slug === 'quote-request' && (
              <p className="text-sm text-navy-700">Use the form on the right to request a quotation.</p>
            )}

            {output && (
              <pre className="mt-4 overflow-x-auto rounded-xl bg-navy-950 p-4 text-xs text-teal-100">
                {JSON.stringify(output, null, 2)}
              </pre>
            )}
          </div>

          <ul className="mt-6 flex flex-wrap gap-2 text-xs">
            {[
              'excess-compare',
              'vehicle-value',
              'health-check',
              'home-contents',
              'commercial-risk',
              'policy-schedule',
              'quote-request',
            ].map((s) => (
              <li key={s}>
                <Link
                  to={`/growth/tools/${s}`}
                  className={`rounded-full px-3 py-1 ${s === slug ? 'bg-brand-600 text-white' : 'bg-white text-navy-700 ring-1 ring-navy-100'}`}
                >
                  {s}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <GrowthEnquiryForm
          growthSource="growth_tool"
          interestDefault={meta.title}
          pagePath={meta.path}
          toolSlug={slug}
          referralCode={meta.referral_code}
          heading="Talk to a broker about these results"
        />
      </div>
    </>
  )
}

function ExcessForm({
  config,
  onRun,
}: {
  config: ExcessConfig
  onRun: (inputs: Record<string, unknown>, outputs: Record<string, unknown>) => void
}) {
  const options = config.excess_options?.length ? config.excess_options : [2500, 5000, 7500, 10000]
  return (
    <form
      className="space-y-3"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const excess = Number(fd.get('excess'))
        onRun({ excess }, compareExcess(config, excess))
      }}
    >
      <label className="block text-sm">
        <span className="field-label">Chosen excess (ZAR)</span>
        <select name="excess" className="field" defaultValue={options[1] ?? options[0]}>
          {options.map((o) => (
            <option key={o} value={o}>
              R{o.toLocaleString('en-ZA')}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn-brand">
        Compare
      </button>
    </form>
  )
}

function VehicleForm({ onRun }: { onRun: (i: Record<string, unknown>, o: Record<string, unknown>) => void }) {
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const inputs = {
          purchase_price: Number(fd.get('purchase_price')),
          year: Number(fd.get('year')),
        }
        onRun(inputs, vehicleValueReview(inputs))
      }}
    >
      <label className="block text-sm">
        <span className="field-label">Purchase price (ZAR)</span>
        <input name="purchase_price" type="number" className="field" defaultValue={280000} min={10000} max={5000000} required />
      </label>
      <label className="block text-sm">
        <span className="field-label">Model year</span>
        <input name="year" type="number" className="field" defaultValue={2020} min={1990} max={new Date().getFullYear()} required />
      </label>
      <button type="submit" className="btn-brand">
        Review value
      </button>
    </form>
  )
}

function HealthForm({ onRun }: { onRun: (i: Record<string, unknown>, o: Record<string, unknown>) => void }) {
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const inputs = {
          has_motor: fd.get('has_motor') === 'on',
          has_home: fd.get('has_home') === 'on',
          has_contents: fd.get('has_contents') === 'on',
          last_reviewed_months: Number(fd.get('last_reviewed_months') || 18),
        }
        onRun(inputs, insuranceHealthCheck(inputs))
      }}
    >
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="has_motor" defaultChecked /> Motor
      </label>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="has_home" /> Buildings
      </label>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="has_contents" defaultChecked /> Contents
      </label>
      <label className="block text-sm">
        <span className="field-label">Months since last review</span>
        <input name="last_reviewed_months" type="number" className="field" defaultValue={18} min={0} max={120} />
      </label>
      <button type="submit" className="btn-brand">
        Run health check
      </button>
    </form>
  )
}

function ContentsForm({ onRun }: { onRun: (i: Record<string, unknown>, o: Record<string, unknown>) => void }) {
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const inputs = {
          rooms: Number(fd.get('rooms')),
          quality: String(fd.get('quality') || 'standard') as 'basic' | 'standard' | 'premium',
        }
        onRun(inputs, homeContentsAssessment(inputs))
      }}
    >
      <label className="block text-sm">
        <span className="field-label">Furnished rooms</span>
        <input name="rooms" type="number" className="field" defaultValue={4} min={1} max={20} />
      </label>
      <label className="block text-sm">
        <span className="field-label">Fit-out level</span>
        <select name="quality" className="field" defaultValue="standard">
          <option value="basic">Basic</option>
          <option value="standard">Standard</option>
          <option value="premium">Premium</option>
        </select>
      </label>
      <button type="submit" className="btn-brand">
        Assess contents
      </button>
    </form>
  )
}

function CommercialForm({ onRun }: { onRun: (i: Record<string, unknown>, o: Record<string, unknown>) => void }) {
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const inputs = {
          employees: Number(fd.get('employees')),
          sites: Number(fd.get('sites')),
          has_stock: fd.get('has_stock') === 'on',
          has_vehicles: fd.get('has_vehicles') === 'on',
        }
        onRun(inputs, commercialRiskAssessment(inputs))
      }}
    >
      <label className="block text-sm">
        <span className="field-label">Employees</span>
        <input name="employees" type="number" className="field" defaultValue={12} min={0} />
      </label>
      <label className="block text-sm">
        <span className="field-label">Sites</span>
        <input name="sites" type="number" className="field" defaultValue={2} min={1} />
      </label>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="has_stock" defaultChecked /> Holds stock
      </label>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="has_vehicles" /> Commercial vehicles
      </label>
      <button type="submit" className="btn-brand">
        Assess themes
      </button>
    </form>
  )
}

function ScheduleForm({ onRun }: { onRun: (i: Record<string, unknown>, o: Record<string, unknown>) => void }) {
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const text = String(fd.get('schedule') ?? '')
        onRun({ text }, policyScheduleReview(text))
      }}
    >
      <label className="block text-sm">
        <span className="field-label">Paste schedule text</span>
        <textarea name="schedule" className="field min-h-[120px]" required placeholder="Named insured, period, excess…" />
      </label>
      <button type="submit" className="btn-brand">
        Check structure
      </button>
    </form>
  )
}
