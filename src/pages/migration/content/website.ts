/** Content of the approved BCovered public website redesign. */

export const SITE_ORIGIN = 'https://www.bcovered.co.za'
export const QUOTE_LINK = '/car-insurance#quote-form'
export const SUPPORT_EMAIL = 'support@bcovered.co.za'
export const WHATSAPP =
  'https://api.whatsapp.com/send?phone=27739852073&text=Hi!%20Thank%20you%20for%20contacting%20BCovered!%20Please%20let%20us%20know%20how%20we%20can%20help%20you.%20Compare%20insurance%20quotes%20in%20one%20place.%0A%0AReply%20with%20the%20number%20of%20your%20choice:%0A1.%20Get%20free%20quote%0A2.%20Chat%20with%20us'

export const SOCIAL = [
  { icon: 'insta', label: 'BCovered on Instagram', href: 'https://www.instagram.com/bcovered_' },
  { icon: 'fb', label: 'BCovered on Facebook', href: 'https://www.facebook.com/profile.php?id=61572062861377' },
  { icon: 'x', label: 'BCovered on X', href: 'https://x.com/BCovered_' },
] as const

export const NAV = [
  { to: '/', label: 'Home', full: 'Home' },
  { to: '/about-us', label: 'About us', full: 'About Us' },
  { to: '/car-insurance', label: 'Car', full: 'Car Insurance' },
  { to: '/home-contents-insurance', label: 'Home contents', full: 'Home Contents Insurance' },
  { to: '/building-insurance', label: 'Building', full: 'Building Insurance' },
  { to: '/news', label: 'News', full: 'News' },
  { to: '/other', label: 'Other', full: 'Other' },
  { to: '/contact-us', label: 'Contact us', full: 'Contact Us' },
]

export type Art = { file: string; w: number; h: number }
export const ART = {
  car: { file: 'art-car.webp', w: 640, h: 334 },
  contents: { file: 'art-contents.webp', w: 560, h: 388 },
  building: { file: 'art-home.webp', w: 480, h: 454 },
} satisfies Record<string, Art>

export const COVERS = [
  { to: '/car-insurance', label: 'Car', full: 'Car Insurance', art: ART.car },
  { to: '/home-contents-insurance', label: 'Home contents', full: 'Home Contents Insurance', art: ART.contents },
  { to: '/building-insurance', label: 'Building', full: 'Building Insurance', art: ART.building },
]

/** Extra homepage cover choices, using the earlier cover artwork. */
export const PET_COVER = { to: '/pets', label: 'Pets', full: 'Pet Insurance', src: '/migration/images/art-pets.png', w: 406, h: 385 }
export const ADD_ONS = [{ to: '/cartrack', label: 'Trackers', full: 'Trackers', src: '/migration/images/art-trackers.png', w: 448, h: 479 }]

export const PARTNERS = [
  { file: 'budget.webp', name: 'Budget Insurance', w: 292, h: 84 },
  { file: '1st-for-women.webp', name: '1st for Women', w: 289, h: 147 },
  { file: 'dialdirect.webp', name: 'Dialdirect', w: 286, h: 98 },
  { file: 'virseker.webp', name: 'Virseker', w: 330, h: 109 },
  { file: 'auto-general.webp', name: 'Auto & General', w: 450, h: 63 },
]

export const BENEFITS = [
  { file: 'ben-rand.webp', w: 220, h: 203, label: 'Save money' },
  { file: 'ben-shield.webp', w: 240, h: 219, label: 'Multiple Insurers' },
  { file: 'ben-client.webp', w: 195, h: 220, label: 'Client centric' },
  { file: 'ben-phone.webp', w: 122, h: 220, label: 'Only receive calls from selected insurers' },
  { file: 'ben-compare.webp', w: 240, h: 218, label: 'Free quotes, no obligation' },
  { file: 'ben-clock.webp', w: 192, h: 220, label: 'Save time' },
  { file: 'ben-headset.webp', w: 207, h: 220, label: 'No spam calls' },
  { file: 'ben-contract.webp', w: 220, h: 204, label: 'Safe, secure and encrypted forms' },
]

export const STEPS = [
  { art: 'doc', title: 'Complete the form', body: 'Accurate details mean better quotes.' },
  { art: 'mail', title: 'Receive multiple quotes in one email', body: 'Your details are sent securely to insurers to generate quotes.' },
  { art: 'pick', title: 'Select "Pick Me" for your preferred quote', body: 'Compare freely, with zero pressure.' },
  { art: 'phone', title: 'Receive a call from your selected insurer', body: 'The insurer will call you to finalise your insurance.' },
] as const

export const REVIEWS = [
  { quote: 'Quick and easy to get a quote. No unnecessary spam calls.', name: 'Lameez Kourie' },
  { quote: 'Had the best experience with Bcovered simple and easy to use', name: 'Adnan Bhamjee' },
  { quote: 'Less effort , less hassle , very convenient.', name: 'Mavela Madhlala' },
]

export type Faq = { q: string; a: string }
export const FAQS: Faq[] = [
  { q: 'Why us?', a: 'We have streamlined the insurance quoting process by using safe, secure and encrypted forms, and by offering trusted insurers on our panel, making the quoting process easier.' },
  { q: 'How long does it take to get a quote?', a: 'It takes under 3 minutes to fill in the form. You will receive an email in your inbox, junk or spam folder in less than 5 minutes.' },
  { q: 'Why did I not receive my quote?', a: 'Ensure your information is completed correctly. Your comparison email is legitimate, but it may go to your spam or junk folder the first time.' },
  { q: 'Will I get spam calls?', a: 'No! Only the insurers you pick will call you back.' },
  { q: 'Do you issue insurance policies?', a: 'No, we do not offer advice; we are an insurance comparison site only. The policy will be issued and administered by your selected insurer.' },
  { q: 'Why should I not go directly to the insurer?', a: 'Each phone call takes approximately 30–45 minutes. Imagine doing this with every insurer just to compare quotes.' },
  { q: 'Are my quotes accurate?', a: 'Your quotes are indicative. Your final quote will be confirmed with your selected insurer based on your risk profile.' },
  { q: 'What happens after I click "Pick Me"?', a: 'Your information is sent through to the insurer you selected. You will receive a call back to complete the final underwriting process.' },
]

export type ProductPageContent = {
  slug: 'car-insurance' | 'home-contents-insurance' | 'building-insurance'
  form: 'car' | 'home_contents' | 'building'
  title: string
  description: string
  lead: string
  art: Art
  heading: string
  intro: string
  faqs: Faq[]
}

export const PRODUCTS: ProductPageContent[] = [
  {
    slug: 'car-insurance', form: 'car', title: 'Car Insurance', art: ART.car,
    description: 'Get the protection you need, without the hassle. BCovered connects you to a range of trusted car insurance providers.',
    lead: 'Get the protection you need, without the hassle. Compare options, find competitive pricing, and choose cover that fits your lifestyle and budget. Whether you want comprehensive protection or basic third-party cover, we make it easy.',
    heading: 'Quick vehicle insurance quotes',
    intro: 'Compare multiple free, no-obligation vehicle insurance quotes, sent straight to your inbox. Quotes are indicative - we make a few standard assumptions to keep this form short. When one catches your eye, select "Pick Me" for that insurer to receive a call. They\'ll confirm your details, adjust the quote if needed, and activate your policy.',
    faqs: [1, 2, 3, 6, 7].map((i) => FAQS[i]),
  },
  {
    slug: 'home-contents-insurance', form: 'home_contents', title: 'Home Contents Insurance', art: ART.contents,
    description: 'BCovered helps you secure your belongings against theft, loss, and damage. Compare home contents policies.',
    lead: 'Your home is filled with the things that matter most. From appliances and furniture to electronics and valuables, BCovered helps you secure your belongings against theft, loss, and damage.',
    heading: 'Home contents insurance made simple',
    intro: 'Compare home contents policies and choose the cover that suits your space and your budget.',
    faqs: [3, 4, 6].map((i) => FAQS[i]),
  },
  {
    slug: 'building-insurance', form: 'building', title: 'Building Insurance', art: ART.building,
    description: 'BCovered gives you access to building insurance options that cover the physical structure of your home against life’s unexpected events.',
    lead: 'Your property is one of your most valuable assets, and it deserves strong, reliable protection.',
    heading: 'Building insurance made simple',
    intro: 'BCovered gives you access to building insurance options that cover the physical structure of your home against life’s unexpected events, from storms and floods to fire or accidental damage.',
    faqs: [3, 4, 6].map((i) => FAQS[i]),
  },
]

export const OTHER_GROUPS = [
  {
    title: 'More cover',
    links: [
      { to: '/business', title: 'Business insurance', body: 'Cover for fleets, premises and commercial risks.', icon: 'business' },
    ],
  },
  {
    title: 'Your tools',
    links: [
      { to: '/ava', title: 'Ava', body: 'Chat with Ava about your insurance.', icon: 'ava' },
      { to: '/app', title: 'My App', body: 'Your BCovered workspace for day-to-day tasks.', icon: 'app' },
    ],
  },
] as const

/** Routes that keep the earlier page styling inside the new website frame. */
export const LEGACY_ROOTS = ['/cartrack', '/pets', '/business', '/sign-in', '/forgot-password', '/reset-password', '/account/systems', '/account/access', '/account/website']
