import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AdminAuditLogRecord,
  AgeVerificationRecord,
  BlockedUserRecord,
  ConnectionRecord,
  ConversationRecord,
  Gender,
  MessageRecord,
  ModerationEventRecord,
  NotificationRecord,
  QueueStatus,
  ReportCategory,
  ReportRecord,
  SupportTicketRecord,
  UserPreferences,
  UserProfile,
  VoiceCallRecord,
} from '../types';
import {
  generateAnonymousAlias,
  generateInviteCode,
  generateSecureId,
  sanitizeMessageText,
  scanMessageSafety,
} from '../utils/talkmateLogic';

export async function loadUserBootstrap(uid: string): Promise<{
  profile: UserProfile | null;
  preferences: UserPreferences | null;
  ageVerification: AgeVerificationRecord | null;
  isAdmin: boolean;
}> {
  const [profileSnap, prefSnap, ageSnap, adminSnap] = await Promise.all([
    getDoc(doc(db, 'users', uid)).catch((e) => handleFirestoreError(e, OperationType.GET, `users/${uid}`)),
    getDoc(doc(db, 'userPreferences', uid)).catch((e) =>
      handleFirestoreError(e, OperationType.GET, `userPreferences/${uid}`),
    ),
    getDoc(doc(db, 'ageVerifications', uid)).catch((e) =>
      handleFirestoreError(e, OperationType.GET, `ageVerifications/${uid}`),
    ),
    getDoc(doc(db, 'admins', uid)).catch(() => null),
  ]);

  return {
    profile: profileSnap.exists() ? (profileSnap.data() as UserProfile) : null,
    preferences: prefSnap.exists() ? (prefSnap.data() as UserPreferences) : null,
    ageVerification: ageSnap.exists() ? (ageSnap.data() as AgeVerificationRecord) : null,
    isAdmin: Boolean(adminSnap && adminSnap.exists()),
  };
}

export async function completeOnboarding(params: {
  uid: string;
  email: string;
  privateDisplayName: string;
  dobProvided: string;
  privateGender: Gender;
  preferredGender: Gender;
  preferredLanguages: string[];
  conversationIntentions: string[];
  ageProviderConfigured: boolean;
  ageProviderName: string;
}): Promise<void> {
  const batch = writeBatch(db);
  const { uid } = params;
  const safeName = params.privateDisplayName.trim().slice(0, 40) || generateAnonymousAlias();

  batch.set(doc(db, 'users', uid), {
    uid,
    privateDisplayName: safeName,
    accountStatus: 'active',
    onboardingCompleted: true,
    createdAt: serverTimestamp(),
    lastActiveAt: serverTimestamp(),
  });

  batch.set(doc(db, 'privateUserData', uid), {
    uid,
    email: params.email.trim().slice(0, 254),
    dobProvided: params.dobProvided.trim().slice(0, 10),
    retentionStatus: 'active',
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'userPreferences', uid), {
    uid,
    privateGender: params.privateGender,
    preferredGender: params.preferredGender,
    preferredLanguages: params.preferredLanguages.slice(0, 10),
    conversationIntentions: params.conversationIntentions.slice(0, 10),
    availability: true,
    notificationsEnabled: true,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'ageVerifications', uid), {
    uid,
    status: params.ageProviderConfigured ? 'pending_provider' : 'self_declared_unverified',
    verificationProvider: params.ageProviderConfigured ? params.ageProviderName : 'unconfigured',
    verificationReference: generateSecureId('age'),
    declaredAt: serverTimestamp(),
  });

  batch.set(doc(db, 'onlinePresence', uid), {
    uid,
    status: 'online',
    lastHeartbeat: serverTimestamp(),
  });

  const welcomeId = generateSecureId('notif');
  batch.set(doc(db, 'notifications', welcomeId), {
    notificationId: welcomeId,
    recipientUid: uid,
    type: 'safety',
    title: 'Welcome to TalkMate',
    body: 'Your identity stays private in conversations. You can leave, block, or report at any time.',
    read: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updatePreferences(
  uid: string,
  updates: Pick<
    UserPreferences,
    'privateGender' | 'preferredGender' | 'preferredLanguages' | 'conversationIntentions' | 'availability' | 'notificationsEnabled'
  >,
): Promise<void> {
  const path = `userPreferences/${uid}`;
  try {
    await updateDoc(doc(db, 'userPreferences', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePresence(
  uid: string,
  status: 'online' | 'busy' | 'offline',
  activeSessionId?: string,
): Promise<void> {
  const path = `onlinePresence/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid,
      status,
      lastHeartbeat: serverTimestamp(),
    };
    if (activeSessionId) {
      payload.activeSessionId = activeSessionId.slice(0, 128);
    }
    await setDoc(doc(db, 'onlinePresence', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertMatchQueue(params: {
  uid: string;
  privateGender: Gender;
  preferredGender: Gender;
  languagePreferences: string[];
  conversationIntentions: string[];
  queueStatus: QueueStatus;
}): Promise<void> {
  const path = `matchQueue/${params.uid}`;
  try {
    await setDoc(doc(db, 'matchQueue', params.uid), {
      uid: params.uid,
      privateGender: params.privateGender,
      preferredGender: params.preferredGender,
      languagePreferences: params.languagePreferences.slice(0, 10),
      conversationIntentions: params.conversationIntentions.slice(0, 10),
      queueStatus: params.queueStatus,
      queuedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createInviteConversation(params: {
  creatorUid: string;
  language: string;
  intention: string;
}): Promise<ConversationRecord> {
  const inviteCode = generateInviteCode();
  const conversationId = `rm-${inviteCode.toLowerCase()}`;
  const alias = generateAnonymousAlias();
  const record = {
    conversationId,
    creatorUid: params.creatorUid,
    participantIds: [params.creatorUid],
    aliasMap: { [params.creatorUid]: alias },
    status: 'waiting' as const,
    inviteCode,
    language: params.language.slice(0, 32),
    intention: params.intention.slice(0, 48),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'conversations', conversationId), record);
    return { ...record, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${conversationId}`);
  }
}

export async function joinInviteConversation(
  inviteCodeRaw: string,
  joinerUid: string,
): Promise<ConversationRecord> {
  const code = inviteCodeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4 || code.length > 16) {
    throw new Error('Enter a valid 8-character room invite code.');
  }
  const conversationId = `rm-${code.toLowerCase()}`;
  const ref = doc(db, 'conversations', conversationId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('No waiting conversation found for that invite code.');
      }
      const data = snap.data() as ConversationRecord;
      if (data.participantIds.includes(joinerUid)) {
        return data;
      }
      if (data.status !== 'waiting' || data.participantIds.length >= 2) {
        throw new Error('This conversation is already full or has ended.');
      }
      const joinerAlias = generateAnonymousAlias();
      const updatedAliasMap = { ...(data.aliasMap || {}), [joinerUid]: joinerAlias };
      const updatedParticipants = [...data.participantIds, joinerUid];
      tx.update(ref, {
        participantIds: updatedParticipants,
        aliasMap: updatedAliasMap,
        status: 'active',
      });
      return {
        ...data,
        participantIds: updatedParticipants,
        aliasMap: updatedAliasMap,
        status: 'active',
      };
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('invite code') || error.message.includes('already full'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function endConversation(
  conversationId: string,
  status: 'ended' | 'blocked' = 'ended',
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendChatMessage(params: {
  conversationId: string;
  senderUid: string;
  senderAlias: string;
  text: string;
}): Promise<{ warning: string | null }> {
  const cleaned = sanitizeMessageText(params.text, 1000);
  if (!cleaned) {
    throw new Error('Message cannot be empty.');
  }
  const scan = scanMessageSafety(cleaned);
  const messageId = generateSecureId('msg');
  const path = `conversations/${params.conversationId}/messages/${messageId}`;
  try {
    await setDoc(doc(db, 'conversations', params.conversationId, 'messages', messageId), {
      messageId,
      conversationId: params.conversationId,
      senderUid: params.senderUid,
      senderAlias: params.senderAlias.slice(0, 32),
      messageText: cleaned,
      deliveryStatus: scan.riskLevel === 'high' ? 'flagged' : 'sent',
      containsSensitiveWarning: scan.containsContactInfo || scan.containsAbuse,
      createdAt: serverTimestamp(),
    });
    return { warning: scan.warnings[0] || null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createVoiceCallRequest(params: {
  conversationId: string;
  callerUid: string;
  receiverUid: string;
  setupRequired: boolean;
}): Promise<string> {
  const callId = generateSecureId('call');
  const path = `voiceCalls/${callId}`;
  try {
    await setDoc(doc(db, 'voiceCalls', callId), {
      callId,
      conversationId: params.conversationId,
      callerUid: params.callerUid,
      receiverUid: params.receiverUid,
      participantIds: [params.callerUid, params.receiverUid],
      callStatus: params.setupRequired ? 'setup_required' : 'ringing',
      startedAt: serverTimestamp(),
    });
    return callId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVoiceCallStatus(
  callId: string,
  callStatus: 'accepted' | 'declined' | 'ended',
): Promise<void> {
  const path = `voiceCalls/${callId}`;
  try {
    const payload: Record<string, unknown> = { callStatus };
    if (callStatus === 'declined' || callStatus === 'ended') {
      payload.endedAt = serverTimestamp();
    }
    await updateDoc(doc(db, 'voiceCalls', callId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function requestMutualConnection(params: {
  requestedByUid: string;
  partnerUid: string;
  aliasMap: Record<string, string>;
}): Promise<string> {
  const sorted = [params.requestedByUid, params.partnerUid].sort();
  const connectionId = `conn-${sorted[0].slice(0, 12)}-${sorted[1].slice(0, 12)}`;
  const path = `connections/${connectionId}`;
  try {
    await setDoc(doc(db, 'connections', connectionId), {
      connectionId,
      participantIds: sorted,
      requestedByUid: params.requestedByUid,
      aliasMap: params.aliasMap,
      mutualConsent: false,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return connectionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondToConnection(
  connectionId: string,
  status: 'accepted' | 'declined' | 'removed',
): Promise<void> {
  const path = `connections/${connectionId}`;
  try {
    await updateDoc(doc(db, 'connections', connectionId), {
      status,
      mutualConsent: status === 'accepted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function blockUser(params: {
  blockerUid: string;
  blockedUid: string;
  blockedAlias: string;
  conversationId?: string;
}): Promise<void> {
  const blockId = `blk-${params.blockerUid.slice(0, 12)}-${params.blockedUid.slice(0, 12)}`;
  try {
    await setDoc(doc(db, 'blockedUsers', blockId), {
      blockId,
      blockerUid: params.blockerUid,
      blockedUid: params.blockedUid,
      blockedAlias: params.blockedAlias.slice(0, 40),
      createdAt: serverTimestamp(),
    });
    if (params.conversationId) {
      await endConversation(params.conversationId, 'blocked');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `blockedUsers/${blockId}`);
  }
}

export async function unblockUser(blockId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'blockedUsers', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blockedUsers/${blockId}`);
  }
}

export async function submitReport(params: {
  reporterUid: string;
  reportedUid: string;
  conversationId?: string;
  reportCategory: ReportCategory;
  reportDescription: string;
  evidenceReference?: string;
}): Promise<string> {
  const reportId = generateSecureId('rep');
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reportId,
      reporterUid: params.reporterUid,
      reportedUid: params.reportedUid,
      conversationId: (params.conversationId || '').slice(0, 128),
      reportCategory: params.reportCategory,
      reportDescription: params.reportDescription.trim().slice(0, 1200),
      evidenceReference: (params.evidenceReference || '').trim().slice(0, 500),
      reportStatus: 'pending',
      createdAt: serverTimestamp(),
    });
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function submitSupportTicket(params: {
  uid: string;
  subject: string;
  message: string;
  category: 'safety' | 'technical' | 'account' | 'appeal' | 'general';
}): Promise<string> {
  const ticketId = generateSecureId('tkt');
  try {
    await setDoc(doc(db, 'supportTickets', ticketId), {
      ticketId,
      uid: params.uid,
      subject: params.subject.trim().slice(0, 120),
      message: params.message.trim().slice(0, 1500),
      category: params.category,
      status: 'open',
      createdAt: serverTimestamp(),
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${ticketId}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function deleteAccountData(uid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'privateUserData', uid));
  batch.delete(doc(db, 'userPreferences', uid));
  batch.delete(doc(db, 'ageVerifications', uid));
  batch.delete(doc(db, 'onlinePresence', uid));
  batch.delete(doc(db, 'matchQueue', uid));
  batch.delete(doc(db, 'pushTokens', uid));
  batch.delete(doc(db, 'users', uid));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export async function loadAdminOverview(): Promise<{
  counts: {
    users: number;
    online: number;
    conversations: number;
    pendingReports: number;
    matches: number;
  };
  users: UserProfile[];
  reports: ReportRecord[];
  tickets: SupportTicketRecord[];
  auditLogs: AdminAuditLogRecord[];
}> {
  try {
    const [
      usersCount,
      onlineCount,
      convCount,
      pendingReportsCount,
      matchesCount,
      usersSnap,
      reportsSnap,
      ticketsSnap,
      auditSnap,
    ] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(query(collection(db, 'onlinePresence'), where('status', '==', 'online'))),
      getCountFromServer(collection(db, 'conversations')),
      getCountFromServer(query(collection(db, 'reports'), where('reportStatus', '==', 'pending'))),
      getCountFromServer(collection(db, 'matches')),
      getDocs(query(collection(db, 'users'), limit(50))),
      getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(30))),
      getDocs(query(collection(db, 'adminAuditLogs'), orderBy('createdAt', 'desc'), limit(30))),
    ]);

    return {
      counts: {
        users: usersCount.data().count,
        online: onlineCount.data().count,
        conversations: convCount.data().count,
        pendingReports: pendingReportsCount.data().count,
        matches: matchesCount.data().count,
      },
      users: usersSnap.docs.map((d) => d.data() as UserProfile),
      reports: reportsSnap.docs.map((d) => d.data() as ReportRecord),
      tickets: ticketsSnap.docs.map((d) => d.data() as SupportTicketRecord),
      auditLogs: auditSnap.docs.map((d) => d.data() as AdminAuditLogRecord),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminOverview');
  }
}

export async function adminTakeModerationAction(params: {
  adminUid: string;
  targetUid: string;
  action: ModerationEventRecord['action'];
  category: string;
  reason: string;
  newAccountStatus?: UserProfile['accountStatus'];
}): Promise<void> {
  const batch = writeBatch(db);
  const eventId = generateSecureId('mod');
  const logId = generateSecureId('aud');

  batch.set(doc(db, 'moderationEvents', eventId), {
    eventId,
    targetUid: params.targetUid,
    moderationCategory: params.category.slice(0, 64),
    action: params.action,
    reason: params.reason.slice(0, 600),
    adminUid: params.adminUid,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'adminAuditLogs', logId), {
    actionId: logId,
    adminUid: params.adminUid,
    action: `moderation:${params.action}`,
    targetUid: params.targetUid,
    note: params.reason.slice(0, 500),
    createdAt: serverTimestamp(),
  });

  if (params.newAccountStatus) {
    batch.update(doc(db, 'users', params.targetUid), {
      accountStatus: params.newAccountStatus,
      lastActiveAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `moderationEvents/${eventId}`);
  }
}

export async function adminUpdateReportStatus(
  adminUid: string,
  reportId: string,
  targetUid: string,
  reportStatus: ReportRecord['reportStatus'],
): Promise<void> {
  const batch = writeBatch(db);
  const logId = generateSecureId('aud');
  batch.update(doc(db, 'reports', reportId), { reportStatus });
  batch.set(doc(db, 'adminAuditLogs', logId), {
    actionId: logId,
    adminUid,
    action: `report:${reportStatus}`,
    targetUid,
    note: `Report ${reportId} marked ${reportStatus}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function listUserConversations(uid: string): Promise<ConversationRecord[]> {
  try {
    const q = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ConversationRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'conversations');
  }
}

export type {
  BlockedUserRecord,
  ConnectionRecord,
  MessageRecord,
  NotificationRecord,
  VoiceCallRecord,
};
