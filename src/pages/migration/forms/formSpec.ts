/**
 * Website form definitions from the approved BCovered redesign.
 * The server copy lives in supabase/migrations/20261229_0150_website_intake.sql (app.website_form_spec).
 */

export type FormType = 'car' | 'home_contents' | 'building' | 'contact'

export type FieldKind = 'text' | 'email' | 'tel' | 'date' | 'textarea' | 'select' | 'radio' | 'checks' | 'catalogue'

export type Field = {
  name: string
  label: string
  kind: FieldKind
  required?: boolean
  full?: boolean
  options?: string[]
  placeholder?: string
  hint?: string
  autoComplete?: string
  inputMode?: 'numeric' | 'email' | 'tel' | 'text'
  maxLength?: number
  check?: 'said' | 'post' | 'money'
  catalogue?: 'make' | 'model' | 'variant' | 'suburb'
  groups?: { label: string; options: string[] }[]
}

export type Stage = { step?: string; title: string; intro: string; fields: Field[] }

export type FormSpec = {
  type: FormType
  prefix: string
  interest: string
  stages: Stage[]
  consent: string
  marketing: string
  done: { title: string; body: string }
}

const opt = (s: string) => s.split('|')
const years = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => `${from + i} year${from + i > 1 ? 's' : ''}`)

const text = (name: string, label: string, extra: Partial<Field> = {}): Field => ({
  name, label, kind: 'text', required: true, maxLength: 200, ...extra,
})
const select = (name: string, label: string, placeholder: string, options: string[], full = false): Field => ({
  name, label, kind: 'select', required: true, placeholder, options, full,
})
const radio = (name: string, label: string, options: string[], required = true): Field => ({
  name, label, kind: 'radio', required, options, full: true,
})
const checks = (name: string, label: string, options: string[]): Field => ({
  name, label, kind: 'checks', required: false, options, full: true,
})

const person = (p: string, phone = 'Phone'): Field[] => [
  text(`${p}Name`, 'Name', { autoComplete: 'given-name', maxLength: 80 }),
  text(`${p}Surname`, 'Surname', { autoComplete: 'family-name', maxLength: 80 }),
  text(`${p}Email`, 'Email', { kind: 'email', autoComplete: 'email', inputMode: 'email', maxLength: 160 }),
  text(`${p}Phone`, phone, { kind: 'tel', autoComplete: 'tel', maxLength: 20 }),
]
const said = (name: string, extra: Partial<Field> = {}): Field =>
  text(name, 'ID number', { inputMode: 'numeric', maxLength: 13, check: 'said', autoComplete: 'off', ...extra })

const WALL = opt('Asbestos|Brick And Plaster|Canvas|Clay|Concrete|Corrugated Iron|Metal|Steel|Timber')
const ROOF = opt('Asbestos|Canvas|Concrete|Glass|Harvey Tiles|IBR|Iron/Aluminium|Malthoid|No Roof|Plastic|Rubberoid|Slate|Thatch|Tiles|Timber|Treated Thatch')
const OCC = ['Domestic Worker', 'Insured', 'Member Of Household', 'Tenant', 'Not Occupied', 'Staff member/s']
const SEC: { label: string; options: string[] }[] = [
  { label: 'Alarm and armed response', options: ['Alarm only', 'Alarm with armed response (dual link)', 'Alarm with armed response (radio link)', 'Alarm with armed response (telephone)', 'Infrared beams all round (alarm only)', 'Infrared beams all round (linked)'] },
  { label: 'Windows, doors and gates', options: ['Burglar bars (all non opening windows)', 'Burglar bars (all opening windows)', 'Intruder proof glass (all non opening windows)', 'Intruder proof glass (all opening windows)', 'Security gates on all external and sliding', 'Electrically operated gate'] },
  { label: 'Fences, cameras and lights', options: ['Electric fencing all round', 'Electric fencing all round (linked)', 'CCTV cameras (indoors)', 'CCTV cameras (outdoors)', 'External lighting (all round)'] },
  { label: 'Access, patrols and dogs', options: ['Access control (24 hours)', 'Access control (day time only)', 'Access control (night time only)', 'Patrols (24 hours)', 'Patrols (day time only)', 'Patrols (night time only)', 'Neighbourhood watch', 'Dogs (above 10kgs)', 'Dogs (below 10kgs)'] },
]
const NOT_BUILDING = new Set(['Burglar bars (all opening windows)', 'Security gates on all external and sliding', 'Patrols (24 hours)', 'Patrols (day time only)', 'Patrols (night time only)', 'Neighbourhood watch'])

function security(p: string, building: boolean): Field {
  const groups = SEC.map((g) => ({ label: g.label, options: g.options.filter((o) => !building || !NOT_BUILDING.has(o)) }))
  return { ...checks(`${p}security`, 'Security', groups.flatMap((g) => g.options)), groups }
}

function house(type: 'home_contents' | 'building', p: string, interest: string): FormSpec {
  const b = type === 'building'
  const property: Field[] = [text(`${p}address`, 'Building address', { autoComplete: 'street-address', full: true })]
  if (b) {
    property.push(
      text(`${p}value`, 'Building value', { inputMode: 'numeric', placeholder: 'R', check: 'money', maxLength: 20 }),
      text(`${p}sum`, 'Sum insured', { inputMode: 'numeric', placeholder: 'R', check: 'money', maxLength: 20, required: false }),
    )
  }
  property.push(
    radio(`${p}use`, 'Use', ['Business', 'Private']),
    radio(`${p}own`, 'Ownership', ['Owner', 'Rent']),
    select(`${p}occ`, 'Occupancy', 'Select occupancy', ['Always Occupied', 'Occupied During Day', 'Occupied During Night', 'Not Occupied']),
    select(`${p}by`, 'Occupied by', 'Select who lives there', OCC),
  )
  if (!b) {
    property.push(
      select(`${p}area`, 'Area type', 'Select area type', ['CBD', 'Office Park', 'Commercial/Business Park', 'Farm', 'Plot', 'Residential Suburb', 'Security Village - Full Title', 'Security Village - Sectional Title', 'Closed Suburb']),
      select(`${p}near`, 'Neighbours', 'Select what is next door', ['All Round', 'Vacant Stand', 'Golf Course', 'Park', 'Open Field', 'River', 'Informal Settlement']),
      radio(`${p}type`, 'Building type', ['House', 'Town House(s)', 'Flat(s)', 'Garden Cottage', 'Wendy House', 'Outbuilding(s)'], false),
      radio(`${p}beds`, 'Number of bedrooms', ['1', '2', '3', '4', '5', '6']),
    )
  }
  const built: Field[] = [
    checks(`${p}wall`, 'Building construction', WALL),
    checks(`${p}roof`, 'Roof construction', ROOF),
    radio(`${p}pitch`, 'Roof pitch', ['Flat', 'Pitched And Flat', 'Rubberoid', 'Saw Tooth'], false),
    ...(b ? [radio(`${p}pool`, 'Swimming pool', ['No', 'Yes'], false)] : []),
    radio(`${p}lapa`, 'Lapa/Thatch', ['No', 'Yes'], !b),
  ]
  return {
    type, prefix: p, interest, consent: `${p}consent`, marketing: `${p}marketing`,
    stages: [
      { step: 'Property', title: 'Building information', intro: 'Tell us about the property and who lives there.', fields: property },
      { step: 'Structure', title: 'How it is built', intro: 'Choose everything that applies to the walls and roof.', fields: built },
      { step: 'Security', title: 'Security', intro: 'Open each group and choose what you have. Skip anything that does not apply.', fields: [security(p, b)] },
      { step: 'Personal', title: 'Personal details', intro: 'Tell us where to reach you.', fields: [...person(p), said(`${p}id`, { full: true })] },
    ],
    done: { title: 'Thank you', body: 'We have your details and will be in touch.' },
  }
}

const thisYear = new Date().getFullYear()
const vehicleYears = Array.from({ length: thisYear - 1956 }, (_, i) => String(thisYear - i))

export const FORMS: Record<FormType, FormSpec> = {
  car: {
    type: 'car', prefix: '', interest: 'Car Insurance', consent: 'Permission', marketing: 'car-marketing',
    stages: [
      {
        step: 'Vehicle',
        title: 'Let’s get started, takes about 3 minutes.',
        intro: 'Tell us about the vehicle you’d like to insure. To generate your quotes, we’ll run an ITC credit check. We’ll ask for your consent on the last step.',
        fields: [
          select('VehicleYear', 'Vehicle year', 'Select year', vehicleYears),
          text('Make', 'Vehicle make', { kind: 'catalogue', catalogue: 'make', placeholder: 'Select make', maxLength: 80 }),
          text('Model', 'Vehicle model', { kind: 'catalogue', catalogue: 'model', placeholder: 'Select model', maxLength: 80 }),
          text('Variant', 'Vehicle variant', { kind: 'catalogue', catalogue: 'variant', placeholder: 'Select variant', maxLength: 120 }),
          select('ClaimHistory', 'How many years have you had insurance?', 'Select years insured', ['No history', 'Less than 1 year', ...years(1, 20), '20+ years'], true),
          select('NCBHistory', 'How long have you been claim free?', 'Select claim history', ['Never claimed', 'Less than 1 year', '1 year no claim', ...Array.from({ length: 7 }, (_, i) => `${i + 2} years no claim`), '9+ years no claim'], true),
        ],
      },
      {
        step: 'Licence',
        title: 'You’re halfway there.',
        intro: 'Tell us about where you live and about your licence.',
        fields: [
          text('Address', 'Street address', { autoComplete: 'street-address', full: true }),
          text('PostalCode', 'Postal code', { inputMode: 'numeric', maxLength: 4, check: 'post', autoComplete: 'postal-code' }),
          text('Suburb', 'Suburb', { kind: 'catalogue', catalogue: 'suburb', placeholder: 'Enter postal code first', maxLength: 80 }),
          text('LicenseDate', 'Licence date of first issue', { kind: 'date', maxLength: 10 }),
          text('LicenseExpiry', 'Licence expiry', { kind: 'date', maxLength: 10 }),
          select('LicenseCode', 'Licence code', 'Select licence code', ['Code A', 'Code A1', 'Code B', 'Code EB', 'Code C1', 'Code C', 'Code EC1', 'Code EC'], true),
        ],
      },
      {
        step: 'Personal',
        title: 'Last step',
        intro: 'Tell us a little about you.',
        fields: [
          ...person(''),
          said('SAID', { hint: 'Verifies your identity for your quote. Safe and secure.' }),
          select('Gender', 'Gender', 'Select gender', ['Male', 'Female']),
        ],
      },
    ],
    done: { title: 'Thank you', body: 'We have your details and will be in touch.' },
  },
  home_contents: house('home_contents', 'hc-', 'Home Contents Insurance'),
  building: house('building', 'bi-', 'Building Insurance'),
  contact: {
    type: 'contact', prefix: 'cu-', interest: 'Contact form', consent: 'cu-consent', marketing: 'cu-marketing',
    stages: [
      {
        title: 'Send us a message',
        intro: 'We reply during office hours.',
        fields: [
          ...person('cu-', 'Phone number'),
          select('cu-cover', 'Cover', 'Select cover', ['Car Insurance', 'Home Contents Insurance', 'Building Insurance'], true),
          text('cu-comments', 'Comments', { kind: 'textarea', required: false, full: true, maxLength: 2000 }),
        ],
      },
    ],
    done: { title: 'Thank you', body: 'We have your message and will be in touch.' },
  },
}

export const formFields = (spec: FormSpec) => spec.stages.flatMap((s) => s.fields)

/** Compact rules mirrored by app.website_form_spec in the database. */
export function serverSpec(spec: FormSpec) {
  return formFields(spec).map((f) => ({
    n: f.name,
    l: f.label,
    k: f.kind,
    r: Boolean(f.required),
    ...(f.name === 'VehicleYear' ? { c: 'year' } : f.options ? { o: f.options } : {}),
    ...(f.check ? { c: f.check } : {}),
    ...(f.maxLength && !f.options ? { m: f.maxLength } : {}),
  }))
}
