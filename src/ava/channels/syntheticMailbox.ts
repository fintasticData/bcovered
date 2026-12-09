import type { RawEmail } from './emailAdapter'

/** Synthetic B-Covered mailbox PoC — renewal → policy doc → valuation → amendment. */
export const SYNTHETIC_MAILBOX: RawEmail[] = [
  {
    messageId: 'syn-mail-1',
    from: 'priya.naidoo@example.com',
    fromName: 'Priya Naidoo',
    subject: 'When is my renewal date?',
    body: 'Hi B-Covered, can you confirm when my personal lines renewal date is?',
    threadId: 'thread-priya-1',
  },
  {
    messageId: 'syn-mail-2',
    from: 'priya.naidoo@example.com',
    fromName: 'Priya Naidoo',
    subject: 'Please send my policy document',
    body: 'Please send me my policy schedule / policy document for the current year.',
    threadId: 'thread-priya-1',
    attachments: [],
  },
  {
    messageId: 'syn-mail-3',
    from: 'priya.naidoo@example.com',
    fromName: 'Priya Naidoo',
    subject: 'Jewellery valuation review',
    body: 'I have an updated jewellery valuation — please start a valuation review / revalue pursuit on my items.',
    threadId: 'thread-priya-2',
  },
  {
    messageId: 'syn-mail-4',
    from: 'priya.naidoo@example.com',
    fromName: 'Priya Naidoo',
    subject: 'Amend sum insured',
    body: 'Please amend / endorse my policy to increase the sum insured based on the new valuation.',
    threadId: 'thread-priya-2',
  },
]
