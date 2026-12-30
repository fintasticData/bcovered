import type { CoverSteps, QuoteGroup } from './types';

export const QUOTE_VALID_DAYS = 30;
/** What each finished step adds to a progress circle. Adds up to 100. */
export const STEP_PERCENT: Record<keyof CoverSteps, number> = { details: 10, documents: 10, quote: 15, picked: 15, closed: 50 };

export const coverPercent = (steps: CoverSteps) =>
  (Object.keys(STEP_PERCENT) as (keyof CoverSteps)[]).reduce((sum, id) => sum + (steps[id] ? STEP_PERCENT[id] : 0), 0);

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_FILES = '.pdf,.jpg,.jpeg,.png';

export function validUntil(receivedAt: string): Date {
  return new Date(new Date(receivedAt).getTime() + QUOTE_VALID_DAYS * 24 * 60 * 60 * 1000);
}

/** The server must apply this rule too, and refuse "Pick Me" on an expired quote. */
export function isValidQuote(group: QuoteGroup, now = new Date()): boolean {
  return validUntil(group.receivedAt).getTime() > now.getTime();
}

/** Returns why a file can't be uploaded, or null. The server must check this again. */
export function fileProblem(file: File): string | null {
  if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return `${file.name} is not a PDF, JPG or PNG.`;
  if (file.size > MAX_FILE_BYTES) return `${file.name} is over 10 MB.`;
  return null;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Johannesburg',
});
export const formatDate = (value: string | Date) => dateFormat.format(new Date(value));

export const formatRand = (amount: number) =>
  `R${Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}`;

/** Keep cents for insurer premiums such as R531.42. */
export const formatQuoteMoney = (amount: number) => {
  const cents = Math.round(amount * 100) / 100;
  const [whole, frac] = cents.toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return frac === '00' ? `R${grouped}` : `R${grouped}.${frac}`;
};

export const formatSize = (bytes: number) =>
  bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
