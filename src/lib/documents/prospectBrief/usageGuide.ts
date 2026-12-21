import type { UsageGuideStep, UsageGuideWhy } from './types'

/** Why brokers should run Lead Intelligence, Deep enrich, and send the client PDF. */
export const USAGE_GUIDE_WHY: UsageGuideWhy[] = [
  {
    title: 'You arrive knowing the business',
    body: 'Fleet Hunter finds real companies in your target industries and regions. Deep enrich then writes a company overview, what they do, fleet or assets, locations and size signals — so the first conversation starts from their operation, not a blank page.',
  },
  {
    title: 'Cover talk is grounded in their risk',
    body: 'The insurance outlook and recommended covers turn research into a commercial motor, liability and related-cover discussion. Brokers spend less time guessing exposures and more time confirming facts with the client.',
  },
  {
    title: 'You can show your homework',
    body: 'A branded B Covered PDF lets you email the research before or after a call. The client sees a professional briefing of public information and discussion points — not a cold quote dump.',
  },
  {
    title: 'News tells you when to pick up the phone',
    body: 'Area news, citations and opportunities sit next to the prospect pool. A depot move, tender or incident is a reason to contact a business you already researched.',
  },
  {
    title: 'CRM stays a sales list, not a scrape dump',
    body: 'Prospects live in Lead Intelligence until you convert. That keeps Ava leads in CRM for people you have reviewed, enriched and decided to pursue.',
  },
]

export const USAGE_GUIDE_STEPS: UsageGuideStep[] = [
  {
    title: 'Stay in Production',
    body: 'Use workspace Production — BCovered so jobs write live intelligence, not Demo inventions.',
  },
  {
    title: 'Run Fleet Hunter',
    body: 'Master switch ON, Fleet Hunter Start, set industries and regions, then Run Fleet Hunter now. Stages: news → companies → verify pages → store prospects.',
  },
  {
    title: 'Deep enrich the names you will call',
    body: 'On Prospects, select rows or open a drawer and run Deep enrich (AI). That stores company overview, insurance outlook, market, competitors and talking points.',
  },
  {
    title: 'Review the drawer, then brief the client',
    body: 'Open the prospect. Check contact, overview and outlook. Use Client briefing → Download PDF (attach to email) or Email PDF. Print / Save PDF is available if you prefer the browser print dialog.',
  },
  {
    title: 'Email only when a conversation is appropriate',
    body: 'Attach the downloaded PDF in your mail client. Cold outreach still follows contact eligibility. The briefing is not a quotation, policy wording or financial advice.',
  },
  {
    title: 'Convert when you are ready to sell',
    body: 'Convert to CRM lead only after review. Browse converted work under Ava leads in CRM.',
  },
]

export const USAGE_GUIDE_PACK_CONTENTS = [
  'About the business — overview, activity, locations, fleet or assets, size signals',
  'Insurance considerations — outlook and recommended covers to discuss',
  'Market context — local market summary and named competitors',
  'Points for our conversation — discussion starters drawn from the enrich brief',
  'Contact on file, sources reviewed, and the B Covered disclaimer',
] as const

export const USAGE_GUIDE_NOT = [
  'Not a quotation or premium indication',
  'Not policy wording or a cover confirmation',
  'Not a substitute for underwriting with a licensed B Covered broker',
  'Not permission to send unsolicited marketing before eligibility and approval',
] as const
