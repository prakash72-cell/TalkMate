import type {
  AccountStatus,
  AgeVerificationStatus,
  Gender,
  QueueStatus,
} from '../types';

export const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidDocumentId(id: string): boolean {
  return typeof id === 'string' && ID_PATTERN.test(id);
}

export function generateSecureId(prefix: string): string {
  const randomBytes = new Uint8Array(9);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const token = Array.from(randomBytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 12);
  return `${prefix}-${token}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export function generateAnonymousAlias(seed?: number): string {
  const n =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.abs(Math.floor(seed)) % 900
      : Math.floor(Math.random() * 900);
  return `Stranger ${100 + n}`;
}

export function isAdultDob(dobIso: string, referenceDate: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return false;
  const [year, month, day] = dobIso.split('-').map(Number);
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (
    birth.getUTCFullYear() !== year ||
    birth.getUTCMonth() !== month - 1 ||
    birth.getUTCDate() !== day
  ) {
    return false;
  }
  let age = referenceDate.getUTCFullYear() - year;
  const monthDiff = referenceDate.getUTCMonth() - (month - 1);
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < day)) {
    age -= 1;
  }
  return age >= 18 && age <= 120;
}

export interface MatchCandidate {
  uid: string;
  privateGender: Gender;
  preferredGender: Gender;
  preferredLanguages: string[];
  accountStatus: AccountStatus;
  ageStatus: AgeVerificationStatus;
  availability: boolean;
  activeSessionId?: string | null;
  blockedUids: string[];
  previousUnwantedUids?: string[];
}

export interface MatchCheckResult {
  compatible: boolean;
  reasons: string[];
  sharedLanguages: string[];
}

export function canMatchUsers(a: MatchCandidate, b: MatchCandidate): MatchCheckResult {
  const reasons: string[] = [];

  if (a.uid === b.uid) {
    reasons.push('Cannot match a user with themselves.');
  }
  if (a.accountStatus !== 'active' || b.accountStatus !== 'active') {
    reasons.push('Both accounts must be active.');
  }
  if (a.ageStatus !== 'verified' || b.ageStatus !== 'verified') {
    reasons.push('Both accounts require verified adult 18+ eligibility.');
  }
  if (!a.availability || !b.availability) {
    reasons.push('Both users must be available.');
  }
  if (a.activeSessionId || b.activeSessionId) {
    reasons.push('Both users must not already be in an active session.');
  }
  if (a.blockedUids.includes(b.uid) || b.blockedUids.includes(a.uid)) {
    reasons.push('Users have an active block relationship.');
  }
  if (
    a.previousUnwantedUids?.includes(b.uid) ||
    b.previousUnwantedUids?.includes(a.uid)
  ) {
    reasons.push('Previous unwanted interaction exclusion applies.');
  }

  // Mutual gender preference check (man <-> woman)
  if (a.privateGender === b.privateGender) {
    reasons.push('Initial matching connects men and women mutually.');
  }
  if (a.preferredGender !== b.privateGender || b.preferredGender !== a.privateGender) {
    reasons.push('Matching preferences are not mutually compatible.');
  }

  const langsA = new Set(a.preferredLanguages.map((l) => l.trim().toLowerCase()));
  const sharedLanguages = b.preferredLanguages.filter((l) =>
    langsA.has(l.trim().toLowerCase()),
  );
  if (sharedLanguages.length === 0) {
    reasons.push('No shared language preference.');
  }

  return {
    compatible: reasons.length === 0,
    reasons,
    sharedLanguages,
  };
}

export interface SafetyScanResult {
  riskLevel: 'low' | 'medium' | 'high';
  warnings: string[];
  containsContactInfo: boolean;
  containsAbuse: boolean;
  containsSpam: boolean;
  categories: string[];
}

const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{5}[\s.-]?\d{5}|\b[6-9]\d{9}\b/;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const HANDLE_REGEX = /\b(?:whatsapp|telegram|insta|instagram|snapchat|snap|upi|gpay|paytm|phonepe)\b\s*[:@\-]?\s*([a-zA-Z0-9._@+]{3,})/i;
const ABUSE_KEYWORDS = [
  'kill you',
  'rape',
  'nude',
  'nudes',
  'send pics',
  'sex chat',
  'blackmail',
  'extort',
  'bitch',
  'slut',
  'whore',
  'idiot',
];
const SCAM_KEYWORDS = [
  'send money',
  'otp',
  'bank account',
  'crypto return',
  'guaranteed profit',
  'wire transfer',
];

export function scanMessageSafety(text: string): SafetyScanResult {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const warnings: string[] = [];
  const categories: string[] = [];

  const hasPhone = PHONE_REGEX.test(trimmed);
  const hasEmail = EMAIL_REGEX.test(trimmed);
  const hasHandle = HANDLE_REGEX.test(trimmed);
  const containsContactInfo = hasPhone || hasEmail || hasHandle;

  if (hasPhone) {
    categories.push('phone_number');
    warnings.push('This message appears to include a phone number. Sharing personal numbers puts your privacy at risk.');
  }
  if (hasEmail) {
    categories.push('email_address');
    warnings.push('This message appears to contain an email address.');
  }
  if (hasHandle) {
    categories.push('external_contact');
    warnings.push('Avoid sharing external chat handles, social media accounts, or payment IDs.');
  }

  const containsAbuse = ABUSE_KEYWORDS.some((kw) => lower.includes(kw));
  if (containsAbuse) {
    categories.push('abusive_language');
    warnings.push('This message may contain disrespectful or unsafe language.');
  }

  const containsScam = SCAM_KEYWORDS.some((kw) => lower.includes(kw));
  if (containsScam) {
    categories.push('scam_signal');
    warnings.push('Never share OTPs, bank details, or money with strangers.');
  }

  const repeatedChar = /(.)\1{9,}/.test(trimmed);
  const tooManyUrls = (trimmed.match(/https?:\/\//gi) || []).length >= 2;
  const containsSpam = repeatedChar || tooManyUrls;
  if (containsSpam) {
    categories.push('spam');
    warnings.push('Message looks like repetitive spam or multiple links.');
  }

  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (containsAbuse || containsScam) {
    riskLevel = 'high';
  } else if (containsContactInfo || containsSpam) {
    riskLevel = 'medium';
  }

  return {
    riskLevel,
    warnings,
    containsContactInfo,
    containsAbuse: containsAbuse || containsScam,
    containsSpam,
    categories,
  };
}

const VALID_QUEUE_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  IDLE: ['SEARCHING', 'IDLE'],
  SEARCHING: ['MATCH_FOUND', 'CANCELLED', 'EXPIRED', 'FAILED', 'SEARCHING'],
  MATCH_FOUND: ['CONNECTED', 'CANCELLED', 'FAILED'],
  CONNECTED: ['IDLE', 'CANCELLED'],
  CANCELLED: ['IDLE', 'SEARCHING'],
  EXPIRED: ['IDLE', 'SEARCHING'],
  FAILED: ['IDLE', 'SEARCHING'],
};

export function canTransitionQueueStatus(from: QueueStatus, to: QueueStatus): boolean {
  return VALID_QUEUE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function sanitizeMessageText(input: string, maxLength = 1000): string {
  return input.replace(/\r\n/g, '\n').trim().slice(0, maxLength);
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
