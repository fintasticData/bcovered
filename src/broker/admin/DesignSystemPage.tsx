import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BCOVERED_BRAND } from '@/themes/bcovered/brand.config'
import { SURFACE_PALETTES, BCOVERED_BRAND_PALETTES } from '@/ava/surface/themes/palettes'
import { Button } from '@/components/ui/button'
import Logo from '@/components/Logo'
import { JourneyDots, RouteStops } from '@/trix'
import type { TrixWorkItem } from '@/trix/types'

const SECTIONS = [
  { id: 'colours', label: 'Brand colours' },
  { id: 'type', label: 'Typography' },
  { id: 'assets', label: 'Brand assets' },
  { id: 'components', label: 'Components' },
  { id: 'layouts', label: 'Layouts' },
  { id: 'ava', label: 'Ava' },
  { id: 'trix', label: 'Trix' },
  { id: 'documents', label: 'Documents' },
  { id: 'viz', label: 'Visualisations' },
  { id: 'a11y', label: 'Accessibility' },
  { id: 'extensions', label: 'Extensions' },
] as const

const SAMPLE_TRIX: TrixWorkItem = {
  id: 'ci-demo',
  type: 'opportunity',
  title: 'Opportunity journey',
  customerLabel: 'Demo customer',
  ownerId: 'demo',
  ownerLabel: 'Demo',
  branch: 'CI',
  stages: [
    { id: 'lead', label: 'Lead' },
    { id: 'contact', label: 'Contact' },
    { id: 'qualified', label: 'Qualified' },
    { id: 'quoting', label: 'Quoting' },
    { id: 'offer', label: 'Offer' },
    { id: 'live', label: 'Live' },
  ],
  currentStop: 3,
  sourceRef: {},
  nextAction: 'Complete quote pack',
}

type Density = 'compact' | 'comfortable'
type ThemePreview = 'bcovered' | 'bcovered_navy'

export default function DesignSystemPage() {
  const [theme, setTheme] = useState<ThemePreview>('bcovered')
  const [density, setDensity] = useState<Density>('compact')
  const [width, setWidth] = useState<'full' | 'tablet' | 'mobile'>('full')
  const palette = SURFACE_PALETTES[theme]

  const swatches = useMemo(
    () => [
      { name: 'Cello Blue', hex: BCOVERED_BRAND.colors.primary, role: 'Primary' },
      { name: 'Vista Blue', hex: BCOVERED_BRAND.colors.accent, role: 'Accent' },
      { name: 'White', hex: BCOVERED_BRAND.colors.white, role: 'Surface' },
      { name: 'Black', hex: BCOVERED_BRAND.colors.black, role: 'Contrast' },
      { name: 'Success', hex: BCOVERED_BRAND.status.success, role: 'Functional' },
      { name: 'Info', hex: BCOVERED_BRAND.status.info, role: 'Functional' },
      { name: 'Attention', hex: BCOVERED_BRAND.status.attention, role: 'Functional' },
      { name: 'Error', hex: BCOVERED_BRAND.status.error, role: 'Functional' },
      { name: 'Inactive', hex: BCOVERED_BRAND.status.inactive, role: 'Functional' },
    ],
    [],
  )

  const previewMax =
    width === 'mobile' ? 'max-w-sm' : width === 'tablet' ? 'max-w-2xl' : 'max-w-5xl'

  return (
    <div className="scroll-area desk-x h-full py-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Brand Guidelines · Version {BCOVERED_BRAND.version}</p>
          <h1 className="font-display text-2xl font-bold text-brand-500">B Covered Design System</h1>
          <p className="mt-1 max-w-2xl text-sm text-navy-600">
            Inspect official colours, type, logos, components, Ava presentation and Trix states without walking the full
            application. Fintastic owns interaction; B Covered owns identity.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={theme === 'bcovered' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('bcovered')}
          >
            Light
          </Button>
          <Button
            variant={theme === 'bcovered_navy' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('bcovered_navy')}
          >
            Navy
          </Button>
          <Button
            variant={density === 'compact' ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setDensity('compact')}
          >
            Compact
          </Button>
          <Button
            variant={density === 'comfortable' ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setDensity('comfortable')}
          >
            Comfortable
          </Button>
          {(['full', 'tablet', 'mobile'] as const).map((w) => (
            <Button key={w} variant={width === w ? 'outline' : 'ghost'} size="sm" onClick={() => setWidth(w)}>
              {w}
            </Button>
          ))}
        </div>
      </div>

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Design system sections">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded-md border border-navy-800/10 bg-white px-3 py-1.5 text-xs font-semibold text-navy-700 hover:border-accent-500"
          >
            {s.label}
          </a>
        ))}
      </nav>

      <div className={`mx-auto space-y-8 ${previewMax} ${density === 'comfortable' ? 'text-base' : 'text-sm'}`}>
        <section id="colours" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Brand colours</h2>
          <p className="mt-1 text-navy-600">Approved palette and tokens from brand.config.ts</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {swatches.map((s) => (
              <div key={s.name} className="overflow-hidden rounded-md border border-navy-800/10">
                <div className="h-16" style={{ background: s.hex }} />
                <div className="bg-white px-3 py-2">
                  <div className="font-semibold text-navy-900">{s.name}</div>
                  <div className="font-mono text-xs text-navy-500">{s.hex}</div>
                  <div className="text-[11px] text-navy-400">{s.role}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="type" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Typography</h2>
          <p className="mt-1 text-navy-600">Arial body · Arial Narrow headings</p>
          <div className="mt-4 space-y-3">
            <p className="font-display text-3xl font-bold text-brand-500">Insurance made simple.</p>
            <p className="font-display text-xl font-bold text-brand-500">Your insurance portfolio</p>
            <p className="text-ink">Manage your policies, compare your cover and protect the things that matter.</p>
            <p className="font-display text-2xl font-bold tabular-nums text-brand-500">R 1,245,800.00</p>
          </div>
        </section>

        <section id="assets" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Brand assets</h2>
          <p className="mt-1 text-navy-600">Approved artwork paths — interim PNG until SVGs arrive</p>
          <div className="mt-4 flex flex-wrap items-end gap-6 rounded-md bg-mist p-4">
            <Logo variant="landscape" />
            <Logo variant="stacked" />
            <Logo variant="symbol" />
            <div className="rounded-md bg-brand-500 p-3">
              <Logo light variant="landscape" />
            </div>
          </div>
        </section>

        <section id="components" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Components</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button>Primary</Button>
            <Button variant="accent">Accent</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <button type="button" className="btn-primary">
              Utility primary
            </button>
            <button type="button" className="btn-ghost">
              Utility ghost
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Sample field</span>
              <input className="field" placeholder="Customer name" />
            </label>
            <div className="card p-4">
              <h3 className="text-sm font-bold text-brand-500">Card / panel</h3>
              <p className="mt-1 text-xs text-navy-600">Thin border, restrained radius.</p>
            </div>
          </div>
        </section>

        <section id="layouts" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Layouts</h2>
          <p className="mt-1 text-navy-600">
            Workspace templates stay Fintastic-driven. Active preview theme:{' '}
            <strong>{palette.label}</strong> (approved: {BCOVERED_BRAND_PALETTES.join(', ')})
          </p>
          <div
            className="mt-4 grid gap-3 rounded-md border border-navy-800/10 p-4 sm:grid-cols-3"
            style={{ background: palette.tokens.bg, color: palette.tokens.text }}
          >
            <div className="rounded-md p-3" style={{ background: palette.tokens.navBg, color: palette.tokens.navText }}>
              Sidebar
            </div>
            <div className="rounded-md p-3 sm:col-span-2" style={{ background: palette.tokens.bgElevated }}>
              Working surface · density {density}
            </div>
          </div>
        </section>

        <section id="ava" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Ava</h2>
          <p className="mt-1 text-navy-600">Dynamic response styling must use registered components and CI tokens.</p>
          <div className="mt-4 space-y-2">
            <div className="max-w-md rounded-md bg-brand-500 px-3 py-2 text-white">What would you like to accomplish today?</div>
            <div className="max-w-md rounded-md border border-navy-800/10 bg-white px-3 py-2 text-navy-800">
              Show me renewals due this week…
            </div>
            <div className="inline-flex gap-2">
              <span className="rounded-md bg-accent-100 px-2 py-1 text-xs font-semibold text-brand-500">Suggested action</span>
              <span className="rounded-md bg-gold-100 px-2 py-1 text-xs font-semibold text-gold-900">Needs attention</span>
            </div>
          </div>
          <Link to="/ava/surface" className="mt-3 inline-block text-sm font-semibold text-brand-500 hover:underline">
            Open Ava Surface →
          </Link>
        </section>

        <section id="trix" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Trix</h2>
          <p className="mt-1 text-navy-600">Completed = Cello · Current = Attention · Upcoming = white</p>
          <div className="mt-4 rounded-md border border-navy-800/10 bg-black px-4 py-6">
            <RouteStops item={SAMPLE_TRIX} showLabels />
          </div>
          <div className="mt-3">
            <JourneyDots done={3} total={6} current={3} />
          </div>
          <Link to="/broker/admin" className="mt-3 inline-block text-sm font-semibold text-brand-500 hover:underline">
            Open Admin Trix →
          </Link>
        </section>

        <section id="documents" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Documents</h2>
          <p className="mt-1 text-navy-600">
            Generated PDFs use Cello/Vista headers and logo at <code className="text-xs">{BCOVERED_BRAND.logos.landscape}</code>.
            Helvetica remains until an embedded Arial is licensed. Insurer-issued attachments are never rebranded.
          </p>
        </section>

        <section id="viz" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Visualisations</h2>
          <p className="mt-1 text-navy-600">Chart palettes pending brand approval — provisional series uses brand + functional set.</p>
          <div className="mt-4 flex h-24 items-end gap-2">
            {[72, 48, 90, 36, 60].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-md"
                style={{
                  height: `${h}%`,
                  background: [BCOVERED_BRAND.colors.primary, BCOVERED_BRAND.colors.accent, BCOVERED_BRAND.status.info, BCOVERED_BRAND.status.attention, BCOVERED_BRAND.status.success][i],
                }}
              />
            ))}
          </div>
        </section>

        <section id="a11y" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Accessibility</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-navy-700">
            <li>Do not use white text on mint for ordinary buttons or small labels — use navy/black on mint.</li>
            <li>Status uses text and icons as well as colour (Trix blocked glyph).</li>
            <li>Focus ring uses Vista accent (`:focus-visible`).</li>
            <li>Segment accents (personal/business) must not override immutable brand tokens.</li>
          </ul>
        </section>

        <section id="extensions" className="panel p-5">
          <h2 className="font-display text-lg font-bold text-brand-500">Extension register</h2>
          <p className="mt-1 text-navy-600">
            See{' '}
            <code className="text-xs">docs/brand/brand-extension-register.md</code> for functional colours, Narrow webfont
            gap, chart palette, and dark theme status.
          </p>
        </section>
      </div>
    </div>
  )
}
