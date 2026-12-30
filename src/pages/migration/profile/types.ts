export type SectionId =
  | 'front'
  | 'details'
  | 'inbox'
  | 'chats'
  | 'community'
  | 'insured-items'
  | 'calculators'
  | 'quotes'
  | 'documents'
  | 'settings';

export type CommunityKind = 'news' | 'promotion' | 'update';

export interface CommunityPost {
  id: string;
  title: string;
  body: string;
  kind: CommunityKind;
  sentAt: string;
  newsPath?: string;
  imageUrl?: string | null;
}

export type CoverId = 'vehicle' | 'contents' | 'building';
export type PolicyMode = 'separate' | 'all-in-one';
export type DocumentCover = CoverId | 'all-in-one';
export type ProfileItemType = CoverId | 'pet' | 'equipment';
export type ProfileItemStatus = 'awaiting_cover' | 'covered' | 'replaced';

/** One thing on My items: waiting to insure, or already covered. */
export interface ProfileItem {
  id: string;
  itemType: ProfileItemType;
  status: ProfileItemStatus;
  label: string;
  details: Record<string, unknown>;
}

export interface Customer {
  firstName: string;
  fullName: string;
  loginEmail: string;
  memberMail?: string;
  publicMail?: string;
  role?: string;
  workspace?: string;
}

export interface InboxMessage {
  id: string;
  title: string;
  body: string;
  /** Short preview for the mailbox list. Falls back to the body. */
  snippet?: string;
  /** ISO date-time */
  sentAt: string;
  read: boolean;
  fromName?: string;
  fromAddress?: string;
  toAddresses?: string[];
  ccAddresses?: string[];
  folder?: 'inbox' | 'sent' | 'drafts' | 'archive' | 'filed';
  userFolderId?: string | null;
  filedFrom?: 'inbox' | 'sent' | null;
  replyable?: boolean;
  threadId?: string;
  attachments?: { id: string; fileName: string; sizeBytes: number; mimeType?: string | null }[];
  /** Optional button that opens another profile section. */
  action?: { label: string; section: SectionId };
}

/** Answers to the quote-form questions, keyed by field id (see options.ts). */
export type Answers = Record<string, string>;

export interface QuoteOffer {
  id: string;
  insurer: string;
  /** Rand per month */
  monthlyPremium: number;
  /** Quoted vehicle excess in rand, when the pack supplied it. */
  basicExcess?: number;
  /** True once the customer has used "Pick Me" on this offer. */
  picked: boolean;
}

export interface UnquotedOffer {
  insurer: string;
  reason: string;
}

export interface QuoteGroup {
  id: string;
  cover: DocumentCover;
  /** For example "2021 Toyota Corolla Cross" */
  description: string;
  /** ISO date-time. Quotes stay valid for 30 days from here. */
  receivedAt: string;
  offers: QuoteOffer[];
  status?: string;
  releasedQuoteId?: string | null;
  source?: string | null;
  demo?: boolean;
  demoLabel?: string | null;
  qeRequestId?: number | string | null;
  unquoted?: UnquotedOffer[];
}

export interface PendingQuote {
  id: string;
  cover: DocumentCover;
  description: string;
  status: string;
  receivedAt: string;
}

export interface PolicyDocument {
  id: string;
  fileName: string;
  sizeBytes: number;
  /** ISO date-time */
  addedAt: string;
  /** Empty until the customer says what the document covers. */
  cover: DocumentCover | '';
}

export interface NotificationSettings {
  emailQuotesReady: boolean;
  whatsappQuotesReady: boolean;
  renewalReminder: boolean;
  mailAlerts: boolean;
}

export interface ProfileAvaMessage {
  id: string;
  role: 'user' | 'ava';
  body: string;
  contextNote?: string | null;
  createdAt: string;
}

/** The five steps behind each progress circle. */
export interface CoverSteps {
  /** Profile and every question on the form filled in. */
  details: boolean;
  documents: boolean;
  quote: boolean;
  picked: boolean;
  /** Policy taken out through BCovered and confirmed by the insurer. */
  closed: boolean;
}

export interface ProfileData {
  customer: Customer;
  messages: InboxMessage[];
  answers: Answers;
  /** Same register as My Page: items to insure and items already covered. */
  items: ProfileItem[];
  quotes: QuoteGroup[];
  pending: PendingQuote[];
  documents: PolicyDocument[];
  notifications: NotificationSettings;
  /** Covers whose policy was taken out through BCovered. Only add one once the insurer has confirmed it. */
  closedCovers: CoverId[];
  /** From My Pets and the tracker partner. Car, contents and building are worked out on the page. */
  petSteps: CoverSteps;
  trackerSteps: CoverSteps;
  latestCommunity?: string;
}

/** Vehicle lists. Connect these to the lookups the live quote form already uses. */
export interface VehicleCatalogue {
  makes(year: string): Promise<string[]>;
  models(year: string, make: string): Promise<string[]>;
  variants(year: string, make: string, model: string): Promise<string[]>;
}

/** Every change goes through one of these. Reject the promise to show an error. */
export interface ProfileActions {
  markMessageRead(id: string): Promise<void>;
  saveAnswers(answers: Answers): Promise<void>;
  addItem(itemType: Exclude<ProfileItemType, 'pet'>): Promise<ProfileItem>;
  saveItem(id: string, answers: Answers): Promise<ProfileItem>;
  saveMailAlerts(on: boolean): Promise<void>;
  /**
   * Open the quote form with these answers filled in.
   * Do NOT request quotes here: the form's last step asks for ITC consent.
   */
  startQuote(covers: CoverId[], mode: PolicyMode, answers: Answers): Promise<void>;
  /** Sends the customer's details to the insurer, which then phones them. */
  pickQuote(groupId: string, offerId: string): Promise<void>;
  uploadDocuments(files: File[]): Promise<PolicyDocument[]>;
  setDocumentCover(id: string, cover: DocumentCover | ''): Promise<void>;
  removeDocument(id: string): Promise<void>;
  changePassword(current: string, next: string): Promise<void>;
  saveNotifications(settings: NotificationSettings): Promise<void>;
  signOut(): Promise<void>;
}
