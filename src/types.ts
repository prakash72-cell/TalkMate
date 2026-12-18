export type Gender = 'man' | 'woman';

export type QueueStatus =
  | 'IDLE'
  | 'SEARCHING'
  | 'MATCH_FOUND'
  | 'CONNECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'FAILED';

export type AccountStatus =
  | 'active'
  | 'restricted'
  | 'suspended'
  | 'banned'
  | 'pending_deletion';

export type AgeVerificationStatus =
  | 'self_declared_unverified'
  | 'pending_provider'
  | 'verified'
  | 'rejected';

export type ReportCategory =
  | 'harassment'
  | 'sexual_harassment'
  | 'threats'
  | 'spam'
  | 'scam'
  | 'impersonation'
  | 'inappropriate_behaviour'
  | 'suspected_underage'
  | 'other';

export interface UserProfile {
  uid: string;
  privateDisplayName: string;
  accountStatus: AccountStatus;
  onboardingCompleted: boolean;
  createdAt?: unknown;
  lastActiveAt?: unknown;
}

export interface UserPreferences {
  uid: string;
  privateGender: Gender;
  preferredGender: Gender;
  preferredLanguages: string[];
  conversationIntentions: string[];
  availability: boolean;
  notificationsEnabled: boolean;
  updatedAt?: unknown;
}

export interface AgeVerificationRecord {
  uid: string;
  status: AgeVerificationStatus;
  verificationProvider: string;
  verificationReference: string;
  declaredAt?: unknown;
}

export interface ConversationRecord {
  conversationId: string;
  creatorUid: string;
  participantIds: string[];
  aliasMap?: Record<string, string>;
  status: 'waiting' | 'active' | 'ended' | 'blocked';
  inviteCode?: string;
  language?: string;
  intention?: string;
  createdAt?: unknown;
  expiresAt?: unknown;
}

export interface MessageRecord {
  messageId: string;
  conversationId: string;
  senderUid: string;
  senderAlias?: string;
  messageText: string;
  deliveryStatus: 'sent' | 'delivered' | 'flagged';
  containsSensitiveWarning?: boolean;
  createdAt?: unknown;
}

export interface VoiceCallRecord {
  callId: string;
  conversationId: string;
  callerUid: string;
  receiverUid: string;
  participantIds: string[];
  callStatus: 'ringing' | 'accepted' | 'declined' | 'ended' | 'setup_required';
  startedAt?: unknown;
  endedAt?: unknown;
}

export interface ConnectionRecord {
  connectionId: string;
  participantIds: string[];
  requestedByUid: string;
  aliasMap?: Record<string, string>;
  mutualConsent: boolean;
  status: 'pending' | 'accepted' | 'declined' | 'removed';
  createdAt?: unknown;
}

export interface BlockedUserRecord {
  blockId: string;
  blockerUid: string;
  blockedUid: string;
  blockedAlias?: string;
  createdAt?: unknown;
}

export interface ReportRecord {
  reportId: string;
  reporterUid: string;
  reportedUid: string;
  conversationId?: string;
  reportCategory: ReportCategory;
  reportDescription: string;
  evidenceReference?: string;
  reportStatus: 'pending' | 'investigating' | 'resolved' | 'dismissed';
  createdAt?: unknown;
}

export interface NotificationRecord {
  notificationId: string;
  recipientUid: string;
  type: 'match' | 'voice_call' | 'reconnect' | 'support' | 'safety';
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export interface SupportTicketRecord {
  ticketId: string;
  uid: string;
  subject: string;
  message: string;
  category: 'safety' | 'technical' | 'account' | 'appeal' | 'general';
  status: 'open' | 'in_review' | 'resolved';
  createdAt?: unknown;
}

export interface AdminAuditLogRecord {
  actionId: string;
  adminUid: string;
  action: string;
  targetUid?: string;
  note?: string;
  createdAt?: unknown;
}

export interface ModerationEventRecord {
  eventId: string;
  targetUid: string;
  moderationCategory: string;
  action: 'warning' | 'temporary_restriction' | 'temporary_suspension' | 'permanent_suspension' | 'appeal_review' | 'restore';
  reason?: string;
  adminUid: string;
  createdAt?: unknown;
}

export type AppRoute =
  | 'landing'
  | 'how-it-works'
  | 'safety'
  | 'privacy'
  | 'terms'
  | 'guidelines'
  | 'support'
  | 'welcome'
  | 'login'
  | 'register'
  | 'onboarding'
  | 'dashboard'
  | 'matching'
  | 'chat'
  | 'voice'
  | 'connections'
  | 'notifications'
  | 'settings'
  | 'blocked'
  | 'help'
  | 'delete-account'
  | 'admin-login'
  | 'admin';

export interface BackendCapabilities {
  geminiConfigured: boolean;
  livekitConfigured: boolean;
  ageProviderConfigured: boolean;
  ageProviderName: string;
  fcmConfigured: boolean;
  firebaseAdminIamNote: string;
  timestamp: string;
}

export const SUPPORTED_LANGUAGES = [
  'English',
  'Hindi',
  'Hinglish',
  'Tamil',
  'Telugu',
  'Marathi',
  'Bengali',
  'Kannada',
  'Malayalam',
  'Gujarati',
] as const;

export const CONVERSATION_INTENTIONS = [
  'Casual conversation',
  'Making friends',
  'Someone to listen',
  'Sharing my day',
  'Fun conversation',
] as const;

export const REPORT_CATEGORIES: { value: ReportCategory; label: string }[] = [
  { value: 'harassment', label: 'Harassment' },
  { value: 'sexual_harassment', label: 'Sexual harassment' },
  { value: 'threats', label: 'Threats' },
  { value: 'spam', label: 'Spam' },
  { value: 'scam', label: 'Scam' },
  { value: 'impersonation', label: 'Impersonation' },
  { value: 'inappropriate_behaviour', label: 'Inappropriate behaviour' },
  { value: 'suspected_underage', label: 'Suspected underage account' },
  { value: 'other', label: 'Other' },
];
