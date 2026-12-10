/** Content baseline from www.bcovered.co.za — Phase 1 clone under /migration */

export const MIGRATION_BASE = '/migration'

export const brand = {
  name: 'BCovered',
  legalName: 'B-Covered (PTY) LTD',
  tagline: 'Insurance as simple as A,B,Covered.',
  email: 'support@bcovered.co.za',
  address: '2nd floor 3 Dorethea Street, Annlin Pretoria',
  officeHours: 'Mon - Fri: 08:00 - 17:00',
  instagram: 'https://www.instagram.com/bcovered_',
  metaDescription:
    'Welcome to BCovered, South Africa’s premier digital insurance marketplace. Insurance. Simplified. All in One Place.',
}

export type ProductSlug = 'car-insurance' | 'home-contents-insurance' | 'building-insurance'

export type CoverChoiceSlug =
  | ProductSlug
  | 'pets-insurance'
  | 'vehicle-tracking'

export const products: {
  slug: ProductSlug
  label: string
  shortLabel: string
  eyebrow: string
  title: string
  body: string
  href: string
}[] = [
  {
    slug: 'car-insurance',
    label: 'Car Insurance',
    shortLabel: 'Car',
    eyebrow: 'Car Insurance',
    title: 'Car Insurance Made Simple',
    body:
      'Get the protection you need, without the hassle. BCovered connects you to a range of trusted car insurance providers so you can compare options, find competitive pricing, and choose cover that fits your lifestyle and budget. Whether you want comprehensive protection or basic third-party cover, we make it easy.',
    href: `${MIGRATION_BASE}/car-insurance`,
  },
  {
    slug: 'home-contents-insurance',
    label: 'Home Contents Insurance',
    shortLabel: 'Home contents',
    eyebrow: 'Home Contents Insurance',
    title: 'Home Contents Insurance Made Simple',
    body:
      'Your home is filled with the things that matter most. From appliances and furniture to electronics and valuables, BCovered helps you secure your belongings against theft, loss, and damage. Compare top-rated home contents policies and choose the cover that suits your space and your budget.',
    href: `${MIGRATION_BASE}/home-contents-insurance`,
  },
  {
    slug: 'building-insurance',
    label: 'Building Insurance',
    shortLabel: 'Building',
    eyebrow: 'Building Insurance',
    title: 'Building Insurance Made Simple',
    body:
      'Your property is one of your most valuable assets, and it deserves strong, reliable protection. BCovered gives you access to building insurance options that cover the physical structure of your home against life’s unexpected events, from storms and floods to fire or accidental damage.',
    href: `${MIGRATION_BASE}/building-insurance`,
  },
]

/** Home “Choose Your Cover” tiles — includes quote products plus partner / coming-soon options. */
export const coverChoices: {
  slug: CoverChoiceSlug
  shortLabel: string
  href?: string
  comingSoon?: boolean
}[] = [
  ...products.map((p) => ({ slug: p.slug as CoverChoiceSlug, shortLabel: p.shortLabel, href: p.href })),
  {
    slug: 'pets-insurance',
    shortLabel: 'Pets',
    comingSoon: true,
  },
  {
    slug: 'vehicle-tracking',
    shortLabel: 'Vehicle Tracking',
    href: `${MIGRATION_BASE}/cartrack`,
  },
]

export const partners = [
  { name: 'Budget Insurance', color: '#1e4d8c' },
  { name: '1st for Women', color: '#c2185b' },
  { name: 'Dialdirect', color: '#e65100' },
  { name: 'Virseker', color: '#00897b' },
  { name: 'Auto & General', color: '#c62828' },
]

export const benefits = [
  'Save money',
  'Multiple Insurers',
  'Client centric',
  'Only receive calls from selected insurers',
  'Free independent quotes',
  'Save time',
  'No spam calls',
  'Safe, secure and encrypted forms',
]

export const howItWorks = [
  {
    step: 1,
    title: 'Complete the form',
    body: 'Accurate details in, means successful quotes out.',
  },
  {
    step: 2,
    title: 'Receive multiple quotes in one email',
    body: 'Your details are sent securely to insurers to generate quotes.',
  },
  {
    step: 3,
    title: 'Select "Pick Me" for your preferred quote',
    body: 'Compare freely, with zero pressure.',
  },
  {
    step: 4,
    title: 'Receive a call from your selected insurer',
    body: 'The insurer will call you to finalise your insurance.',
  },
]

export const faqs = [
  {
    q: 'Why us?',
    a: 'We have streamlined the insurance quoting process by using safe, secure and encrypted forms, and by offering trusted insurers on our panel, making the quoting process easier.',
  },
  {
    q: 'How long does it take to get a quote?',
    a: 'It takes under 3 minutes to fill in the form. You will receive an email in your inbox, junk or spam folder in less than 5 minutes.',
  },
  {
    q: 'Why did I not receive my quote?',
    a: 'Ensure your information is completed correctly. Your comparison email is legitimate, but it may go to your spam or junk folder the first time.',
  },
  {
    q: 'Will I get spam calls?',
    a: 'No! Only the insurers you pick will call you back.',
  },
  {
    q: 'Do you issue insurance policies?',
    a: 'No, we do not offer advice; we are an insurance comparison site only. The policy will be issued and administered by your selected insurer.',
  },
  {
    q: 'Why should I not go directly to the insurer?',
    a: 'Each phone call takes approximately 30–45 minutes. Imagine doing this with every insurer just to compare quotes.',
  },
  {
    q: 'Are my quotes accurate?',
    a: 'Your quotes are indicative. Your final quote will be confirmed with your selected insurer based on your risk profile.',
  },
  {
    q: 'What happens after I click "Pick Me"?',
    a: 'Your information is sent through to the insurer you selected. You will receive a call back to complete the final underwriting process.',
  },
]

export const reviews = [
  {
    name: 'Lameez Kourie',
    quote: 'Quick and easy to get a quote. No unnecessary spam calls.',
  },
  {
    name: 'Adnan Bhamjee',
    quote: 'Had the best experience with Bcovered simple and easy to use',
  },
  {
    name: 'Mavela Madhlala',
    quote: 'Less effort , less hassle , very convenient.',
  },
]

export const newsItems = [
  {
    id: 'el-nino',
    title: 'How a Potential El Niño Could Affect Your Insurance and Your Pocket',
    date: '04 Sep 2026',
    excerpt: 'What changing weather patterns can mean for short-term cover in South Africa.',
  },
  {
    id: 'digital-ai',
    title: 'How Digital Insurance and Artificial Intelligence Are Transforming Cover',
    date: '04 Sep 2026',
    excerpt: 'A look at how digital marketplaces and AI are reshaping how South Africans compare insurance.',
  },
  {
    id: 'claims-rejected',
    title: "Car Insurance Claims Rejected? Here's What to Do (And How to Avoid It)",
    date: '04 Sep 2026',
    excerpt: 'Practical steps if a claim is declined, and how to prepare before you need to claim.',
  },
  {
    id: 'premiums-rising',
    title: 'Why Are Short-Term Insurance Premiums Rising in South Africa?',
    date: '04 Sep 2026',
    excerpt: 'Context on premium pressure and what comparison shopping can still unlock.',
  },
  {
    id: 'biztrends-2025',
    title: '#BizTrends2025: Data-led insurance product development – the next wave',
    date: '04 Feb 2025',
    excerpt: 'Industry trends around data-led products and customer experience.',
  },
  {
    id: 'higher-premiums',
    title: 'Higher insurance premiums on the cards for South Africa',
    date: '30 Jan 2025',
    excerpt: 'What rising costs mean for personal lines customers.',
  },
]

export const about = {
  eyebrow: 'About Us',
  title: 'The Cover You Need, When You Need It',
  body:
    "Whether you're looking to protect your car, home contents, or building and you just don’t have the time, our platform helps you compare all your insurance needs in one seamless experience. We’re here to simplify the complex insurance process and put you first. Get covered today. Insurance as simple as A,B,Covered.",
  pageTitle: 'We Are Specialized In Digital Insurance',
  pageBody:
    'BCovered was created to put people back at the centre of the insurance experience. We’ve built client-first solutions that bring insurance of all kinds into one easy-to-use space. From streamlined comparisons to centralised management, we’re here to remove the guesswork and give you back control. Our brand is built on trust, accessibility, and modern simplicity, so you can feel empowered, protected, and informed at every step.',
  trustTitle: 'Why South Africans Trust BCovered',
  trustBody:
    "We're not just another comparison site. BCovered is your digital partner in simplifying insurance. Our easy-to-use solution puts you in control, with trusted providers, transparent pricing.",
  solutionsBody:
    "Whether you're looking to protect your car, home contents, or building, our platform helps you compare all your insurance needs in one seamless experience. We’re here to simplify the complex, speak clearly, and put people first. Get covered today.",
}

/** Educational copy for the car-insurance Tracking Device area — not advice or insurer-specific terms. */
export const carTrackingDevice = {
  eyebrow: 'Tracking Device',
  title: 'Tracking devices and your car cover',
  lead:
    'Many South African motor insurers make theft and hijack cover conditional on a working tracking device with vehicle recovery. Exact rules depend on the insurer, your vehicle and risk profile — your selected insurer confirms the final terms.',
  points: [
    'A recovery-linked tracker is often required — location-only GPS apps may not meet policy conditions.',
    'Devices are usually professionally installed, kept in working order and linked to an active subscription.',
    'You may need to install and activate within a short period after cover starts; ask your insurer about any grace period.',
    'Requirements can differ by vehicle type, value and area. Always check what your quote schedule asks for.',
  ],
  askAbout: [
    'Whether a tracker is required for theft and hijack cover on your vehicle',
    'How many devices (if any) and whether recovery monitoring is mandatory',
    'Install timelines and what happens if the device is inactive at the time of loss',
  ],
  cta: 'Ask about tracking in your quote',
  partnerCta: 'Explore Cartrack options',
  partnerHref: `${MIGRATION_BASE}/cartrack`,
}

/** Cartrack partner brochure content for /migration/cartrack — prices Incl. VAT; T&Cs apply. */
export const cartrack = {
  href: `${MIGRATION_BASE}/cartrack`,
  brochurePdf: '/migration/docs/BCovered_Cartrack_Brochure.pdf',
  partner: {
    name: 'Cartrack',
    phone: '011 250 3000',
    phoneHref: 'tel:+27112503000',
    website: 'https://www.cartrack.co.za',
    address: '13 Keyes Ave, Rosebank, Johannesburg',
  },
  hero: {
    eyebrow: 'Cartrack partner',
    title: 'World-class technology that puts you in control',
    lead:
      'All your vehicles’ information in one place. The Cartrack app and next-level dashcams protect you, your drivers, and vehicles with tracking, alerts, and clear video evidence.',
  },
  trust: {
    recoveries: '100,000+',
    recoveriesLabel: 'successful vehicle recoveries',
    subscribers: '3,000,000+',
    subscribersLabel: 'subscribers worldwide',
    body:
      'Cartrack is a global leader and South Africa’s most trusted technology company. Rely on a strong track record of experience, innovation and success for peace of mind.',
  },
  appAccess: [
    {
      title: 'Live location, trip history and driver insights',
      body:
        'Know where your vehicle is at any time, share live locations with loved ones or drivers, and review past trips. Gain driving behaviour reports to improve safety and efficiency, helping lower fuel and maintenance costs. Stay informed with a detailed activity feed showing your average speed and any recent alerts.',
    },
    {
      title: 'Prove your innocence in an accident',
      body:
        'Easily download video footage via the Cartrack App, based on date and time, to back up your case and exonerate yourself in the event of an accident.',
    },
    {
      title: 'Fight insurance scams and speed up claims',
      body:
        'Ensure you have the evidence you need. Dashcam footage eliminates long-winded insurance investigations, proving your innocence and speeding up the claims process.',
    },
    {
      title: 'Gain unmatched visibility with live streaming',
      body:
        'Keep an eye on the people you care about. Livestream video and audio in real time through the Cartrack App, offering peace of mind wherever they are.',
    },
    {
      title: 'Capture life’s priceless on-the-road moments',
      body:
        'Record your most memorable drives. Whether it’s scenic routes or unforgettable moments, your dashcam will ensure you never miss a beat of your journey.',
    },
  ],
  capabilities: [
    {
      title: 'TAG Wireless device',
      body:
        'A wireless asset tag with anti-jamming technology for enhanced visibility in low or no-network areas. Discreetly installed on assets of any size for an extra layer of protection.',
    },
    {
      title: 'Vehicle Recovery',
      body:
        'More than 100,000 stolen vehicles recovered in the past decade — a proven legacy of trust, innovation, and relentless success.',
    },
    {
      title: 'Crash Detection',
      body:
        'If your car is in an accident, Cartrack can immediately dispatch emergency response services and inform your emergency contacts.',
    },
    {
      title: 'CarWatch',
      body:
        'An early warning system that alerts Cartrack when your vehicle moves or is tampered with without your knowledge — so they can contact you and proactively improve recovery chances.',
    },
    {
      title: 'Protector',
      body:
        'Top-class medical and roadside assistance at the touch of a button in the Cartrack App — ambulance or fuel assistance when you need help.',
    },
    {
      title: 'Vision Dashcams',
      body:
        'Road and cabin facing, cloud-powered dashcams for unmatched safety and protection for you, your family, and your vehicles.',
    },
    {
      title: 'Logbook',
      body:
        'Manage SARS paperwork with ease. Distinguish professional and personal trips and automate monthly reports.',
    },
  ],
  dashcamPlans: [
    {
      name: 'Quick Silver Vision 1',
      monthly: 'R299',
      data: '500 MB',
      highlights: ['Front facing camera', 'Stolen vehicle recovery', 'Mobile app', 'Logbook'],
    },
    {
      name: 'Quick Silver Vision 1 + Panic',
      monthly: 'R320',
      data: '500 MB',
      highlights: ['Front facing camera', 'Event button', 'Recovery', 'Mobile app'],
    },
    {
      name: 'Quick Silver Vision 2',
      monthly: 'R399',
      data: '2 GB',
      highlights: ['Front + driver camera', 'Live stream with audio', 'Platform download'],
    },
    {
      name: 'Quick Silver Vision 2 + Panic',
      monthly: 'R420',
      data: '2 GB',
      highlights: ['Dual cameras', 'Panic / event button', 'Live stream', 'Platform download'],
    },
    {
      name: 'Quick Gold Vision 1',
      monthly: 'R309',
      data: '500 MB',
      highlights: ['Front facing camera', 'Recovery', 'Mobile app', 'Logbook'],
    },
    {
      name: 'Quick Gold Vision 1 + Panic',
      monthly: 'R330',
      data: '500 MB',
      highlights: ['Front facing camera', 'Event button', 'Recovery', 'Mobile app'],
    },
    {
      name: 'Quick Gold Vision 2',
      monthly: 'R409',
      data: '2 GB',
      highlights: ['Front + driver camera', 'Live stream with audio', 'Platform download'],
    },
    {
      name: 'Quick Gold Vision 2 + Panic',
      monthly: 'R430',
      data: '2 GB',
      highlights: ['Dual cameras', 'Panic / event button', 'Live stream', 'Platform download'],
    },
    {
      name: 'Road Vision Dual · Vision 1 + TAG',
      monthly: 'R229',
      data: '500 MB',
      cash: { upfront: 'R1 699', monthly: 'R199' },
      highlights: ['Front facing camera', 'TAG wireless unit', 'Recovery', 'Mobile app'],
    },
    {
      name: 'Quick Management Vision 1 + TAG + Panic',
      monthly: 'R359',
      data: '2 GB',
      cash: { upfront: 'R2 999', monthly: 'R279' },
      highlights: ['Front camera', 'TAG', 'Event button', 'Live stream'],
    },
    {
      name: 'Quick Management Vision 2 + TAG',
      monthly: 'R389',
      data: '500 MB',
      cash: { upfront: 'R3 199', monthly: 'R259' },
      highlights: ['Dual cameras', 'TAG wireless unit', 'Platform download'],
    },
    {
      name: 'Quick Management Vision 2 + TAG + Panic',
      monthly: 'R410',
      data: '500 MB',
      highlights: ['Dual cameras', 'TAG', 'Event button', 'Platform download'],
    },
    {
      name: 'Quick Management Vision 2 + TAG (higher data)',
      monthly: 'R499',
      data: '2 GB',
      cash: { upfront: 'R3 499', monthly: 'R329' },
      highlights: ['Dual cameras', 'TAG', 'Live stream', '2 GB data'],
    },
    {
      name: 'Quick Management Vision 2 + TAG + Panic (higher data)',
      monthly: 'R520',
      data: '2 GB',
      highlights: ['Dual cameras', 'TAG', 'Event button', '2 GB data'],
    },
  ],
  trackingPlans: [
    {
      name: 'TAG',
      monthly: 'R89',
      cash: { hardware: 'R799', monthly: 'R79' },
      highlights: ['Wireless anti-jamming', 'Stolen vehicle recovery', 'Call-centre location'],
    },
    {
      name: 'Quick Silver',
      monthly: 'R179',
      cash: { hardware: 'R1 699', monthly: 'R149' },
      highlights: ['Live GPS', 'Telematics', 'Crash detection', 'Mobile app', 'Logbook'],
    },
    {
      name: 'Quick Silver + TAG',
      monthly: 'R229',
      cash: { hardware: 'R2 199', monthly: 'R219' },
      highlights: ['Quick Silver features', 'TAG wireless unit', 'Anti-jamming'],
    },
    {
      name: 'Quick Silver + Panic Button',
      monthly: 'R200',
      highlights: ['Quick Silver features', 'Panic / event support'],
    },
    {
      name: 'Quick Gold',
      monthly: 'R189',
      cash: { hardware: 'R1 999', monthly: 'R179' },
      highlights: ['Live GPS', 'Telematics', 'Crash detection', 'Mobile app', 'Logbook'],
    },
    {
      name: 'Quick Gold + TAG',
      monthly: 'R239',
      cash: { hardware: 'R2 399', monthly: 'R229' },
      highlights: ['Quick Gold features', 'TAG wireless unit', 'Anti-jamming'],
    },
    {
      name: 'Quick Gold + Panic Button',
      monthly: 'R210',
      highlights: ['Quick Gold features', 'Panic / event support'],
    },
  ],
  valueAdds: {
    dashcam: [
      { name: 'Lifetime Maintenance Warranty', price: 'R60' },
      { name: 'Top-Up Data (500MB)', price: 'R30' },
      { name: 'CarWatch', price: 'Value-add' },
      { name: 'Protector (Roadside Assistance and Legal)', price: 'Value-add' },
    ],
    tracking: [
      { name: 'Protector (Roadside Assistance and Legal)', price: 'R75' },
      { name: 'Lifetime Maintenance Warranty', price: 'R30' },
      { name: 'CarWatch', price: 'Value-add' },
    ],
  },
  pricingNote:
    'Monthly service and rental fees are for a minimum of 36 months where shown. Terms & Conditions apply. All prices quoted include VAT at 15%.',
  sharedFeatures: [
    'Stolen vehicle recovery',
    'Vehicle location through call centre',
    'Power event notification',
    'Mobile app',
    'Logbook',
  ],
}

export type NavLinkItem = { label: string; to: string; children?: undefined }
export type NavGroupItem = { label: string; children: { label: string; to: string }[]; to?: undefined }
export type NavItem = NavLinkItem | NavGroupItem

export const nav: NavItem[] = [
  { label: 'Home', to: MIGRATION_BASE },
  { label: 'Ava', to: `${MIGRATION_BASE}/ava` },
  { label: 'About Us', to: `${MIGRATION_BASE}/about-us` },
  {
    label: 'Our Solutions',
    children: [
      ...products.map((p) => ({ label: p.label, to: p.href })),
      { label: 'Cartrack', to: `${MIGRATION_BASE}/cartrack` },
    ],
  },
  { label: 'News', to: `${MIGRATION_BASE}/news` },
  { label: 'Contact Us', to: `${MIGRATION_BASE}/contact-us` },
]
