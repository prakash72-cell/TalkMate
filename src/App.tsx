import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  getAuthHeader,
  handleFirestoreError,
  onAuthStateChanged,
  OperationType,
  signOut,
  testFirestoreConnection,
  type User,
} from './firebase';
import {
  type AgeVerificationRecord,
  type AppRoute,
  type BackendCapabilities,
  type BlockedUserRecord,
  type ConnectionRecord,
  type ConversationRecord,
  type NotificationRecord,
  type QueueStatus,
  type UserPreferences,
  type UserProfile,
  type VoiceCallRecord,
} from './types';
import {
  createInviteConversation,
  createVoiceCallRequest,
  joinInviteConversation,
  loadUserBootstrap,
  updatePreferences,
  updatePresence,
  upsertMatchQueue,
} from './services/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { PublicLayout } from './components/PublicLayout';
import { LandingPage } from './components/LandingPage';
import { PublicInfoPages } from './components/PublicInfoPages';
import { AuthPages } from './components/AuthPages';
import { OnboardingFlow } from './components/OnboardingFlow';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { MatchingView } from './components/MatchingView';
import { ChatView } from './components/ChatView';
import { VoiceCallView } from './components/VoiceCallView';
import {
  BlockedUsersView,
  ConnectionsView,
  DeleteAccountView,
  HelpView,
  NotificationsView,
  SettingsView,
} from './components/AccountViews';
import { AdminDashboard } from './components/AdminDashboard';
import { generateSecureId } from './utils/talkmateLogic';

const PUBLIC_ROUTES: AppRoute[] = [
  'landing',
  'how-it-works',
  'safety',
  'privacy',
  'terms',
  'guidelines',
  'support',
];

function parseHashRoute(): AppRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const valid: AppRoute[] = [
    'landing', 'how-it-works', 'safety', 'privacy', 'terms', 'guidelines', 'support',
    'welcome', 'login', 'register', 'onboarding', 'dashboard', 'matching', 'chat',
    'voice', 'connections', 'notifications', 'settings', 'blocked', 'help',
    'delete-account', 'admin-login', 'admin',
  ];
  return valid.includes(raw as AppRoute) ? (raw as AppRoute) : 'landing';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [ageVerification, setAgeVerification] = useState<AgeVerificationRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [capabilities, setCapabilities] = useState<BackendCapabilities | null>(null);

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeConversation, setActiveConversation] = useState<ConversationRecord | null>(null);
  const [activeCall, setActiveCall] = useState<VoiceCallRecord | null>(null);
  const [connections, setConnections] = useState<ConnectionRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [blocked, setBlocked] = useState<BlockedUserRecord[]>([]);

  const [queueStatus, setQueueStatus] = useState<QueueStatus>('IDLE');
  const [matchNotice, setMatchNotice] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((tone: ToastMessage['tone'], text: string) => {
    setToasts((prev) => [...prev.slice(-3), { id: generateSecureId('t'), tone, text }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const hash = next === 'landing' ? '#/' : `#/${next}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Sync browser back/forward
  useEffect(() => {
    const onHash = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Startup Firestore connectivity test + backend capabilities
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: BackendCapabilities) => setCapabilities(d))
      .catch(() => {});
  }, []);

  const hydrateUser = useCallback(async (u: User) => {
    const data = await loadUserBootstrap(u.uid);
    setProfile(data.profile);
    setPreferences(data.preferences);
    setAgeVerification(data.ageVerification);
    const ownerAdmin =
      u.emailVerified && u.email === 'prakash.usa72@gmail.com';
    setIsAdmin(data.isAdmin || ownerAdmin);
    return data;
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setPreferences(null);
        setAgeVerification(null);
        setIsAdmin(false);
        setConversations([]);
        setNotifications([]);
        setConnections([]);
        setBlocked([]);
        setActiveConversation(null);
        setActiveConversationId(null);
        setActiveCall(null);
        setAuthReady(true);
        return;
      }
      try {
        await hydrateUser(nextUser);
      } catch (err) {
        console.error('Bootstrap error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [hydrateUser]);

  // Live Firestore subscriptions scoped to authenticated user
  const uid = user?.uid || '';
  useEffect(() => {
    if (!authReady || !uid || !profile?.onboardingCompleted) return;

    const unsubConvs = onSnapshot(
      query(
        collection(db, 'conversations'),
        where('participantIds', 'array-contains', uid),
        orderBy('createdAt', 'desc'),
        limit(25),
      ),
      (snap) => {
        setConversations(snap.docs.map((d) => d.data() as ConversationRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
    );

    const unsubNotifs = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('recipientUid', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as NotificationRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    const unsubConns = onSnapshot(
      query(
        collection(db, 'connections'),
        where('participantIds', 'array-contains', uid),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
      (snap) => {
        setConnections(snap.docs.map((d) => d.data() as ConnectionRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'connections'),
    );

    const unsubBlocked = onSnapshot(
      query(
        collection(db, 'blockedUsers'),
        where('blockerUid', '==', uid),
        limit(50),
      ),
      (snap) => {
        setBlocked(snap.docs.map((d) => d.data() as BlockedUserRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'blockedUsers'),
    );

    const unsubCalls = onSnapshot(
      query(
        collection(db, 'voiceCalls'),
        where('participantIds', 'array-contains', uid),
        orderBy('startedAt', 'desc'),
        limit(5),
      ),
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as VoiceCallRecord);
        const live = docs.find((c) => c.callStatus === 'ringing' || c.callStatus === 'accepted');
        if (live) {
          setActiveCall(live);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'voiceCalls'),
    );

    return () => {
      unsubConvs();
      unsubNotifs();
      unsubConns();
      unsubBlocked();
      unsubCalls();
    };
  }, [authReady, uid, profile?.onboardingCompleted]);

  // Listen to selected conversation live updates
  useEffect(() => {
    if (!authReady || !uid || !activeConversationId) return;
    const unsub = onSnapshot(
      doc(db, 'conversations', activeConversationId),
      (snap) => {
        if (snap.exists()) {
          setActiveConversation(snap.data() as ConversationRecord);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `conversations/${activeConversationId}`),
    );
    return unsub;
  }, [authReady, uid, activeConversationId]);

  async function handleAuthSuccess(isAdminLogin: boolean) {
    const current = auth.currentUser;
    if (!current) return;
    const data = await hydrateUser(current);
    if (isAdminLogin) {
      const ownerAdmin =
        current.emailVerified && current.email === 'prakash.usa72@gmail.com';
      if (data.isAdmin || ownerAdmin) {
        navigate('admin');
      } else {
        notify('error', 'This account does not have administrator privileges.');
        navigate('dashboard');
      }
      return;
    }
    navigate(data.profile?.onboardingCompleted ? 'dashboard' : 'onboarding');
  }

  async function handleSignOut() {
    if (uid && profile?.onboardingCompleted) {
      await updatePresence(uid, 'offline').catch(() => {});
    }
    await signOut(auth);
    navigate('landing');
    notify('info', 'Signed out safely.');
  }

  async function handleToggleAvailability(next: boolean) {
    if (!preferences || !uid) return;
    const updated = { ...preferences, availability: next };
    setPreferences(updated);
    try {
      await updatePreferences(uid, {
        privateGender: updated.privateGender,
        preferredGender: updated.preferredGender,
        preferredLanguages: updated.preferredLanguages,
        conversationIntentions: updated.conversationIntentions,
        availability: next,
        notificationsEnabled: updated.notificationsEnabled,
      });
      await updatePresence(uid, next ? 'online' : 'offline');
      notify('success', next ? 'You are now available.' : 'Matching paused.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update availability.');
    }
  }

  async function handleQuickPrefs(languages: string[], intentions: string[]) {
    if (!preferences || !uid) return;
    const updated = { ...preferences, preferredLanguages: languages, conversationIntentions: intentions };
    setPreferences(updated);
    try {
      await updatePreferences(uid, {
        privateGender: updated.privateGender,
        preferredGender: updated.preferredGender,
        preferredLanguages: languages,
        conversationIntentions: intentions,
        availability: updated.availability,
        notificationsEnabled: updated.notificationsEnabled,
      });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save preferences.');
    }
  }

  async function handleStartRandomChat() {
    if (!uid || !preferences || !profile) return;
    setQueueStatus('SEARCHING');
    setMatchNotice('');
    navigate('matching');
    try {
      await upsertMatchQueue({
        uid,
        privateGender: preferences.privateGender,
        preferredGender: preferences.preferredGender,
        languagePreferences: preferences.preferredLanguages,
        conversationIntentions: preferences.conversationIntentions,
        queueStatus: 'SEARCHING',
      });
      const headers = await getAuthHeader();
      const res = await fetch('/api/matchmaking/enqueue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          privateGender: preferences.privateGender,
          preferredGender: preferences.preferredGender,
          preferredLanguages: preferences.preferredLanguages,
          ageStatus: ageVerification?.status || 'self_declared_unverified',
          accountStatus: profile.accountStatus,
        }),
      });
      const data = (await res.json()) as { reason?: string; error?: string };
      if (!res.ok) {
        setQueueStatus('FAILED');
        setMatchNotice(data.error || 'Unable to start matchmaking.');
      } else {
        setMatchNotice(data.reason || 'Searching queue...');
      }
    } catch (err) {
      setQueueStatus('FAILED');
      setMatchNotice(err instanceof Error ? err.message : 'Network error while joining queue.');
    }
  }

  async function handleCancelSearch() {
    if (uid && preferences) {
      await upsertMatchQueue({
        uid,
        privateGender: preferences.privateGender,
        preferredGender: preferences.preferredGender,
        languagePreferences: preferences.preferredLanguages,
        conversationIntentions: preferences.conversationIntentions,
        queueStatus: 'CANCELLED',
      }).catch(() => {});
    }
    setQueueStatus('CANCELLED');
    navigate('dashboard');
  }

  async function handleCreateInviteRoom(language: string, intention: string) {
    if (!uid) return;
    const conv = await createInviteConversation({ creatorUid: uid, language, intention });
    setActiveConversationId(conv.conversationId);
    setActiveConversation(conv);
    navigate('chat');
    notify('success', `Private room created. Share code ${conv.inviteCode} to connect.`);
  }

  async function handleJoinInviteRoom(code: string) {
    if (!uid) return;
    const conv = await joinInviteConversation(code, uid);
    setActiveConversationId(conv.conversationId);
    setActiveConversation(conv);
    navigate('chat');
    notify('success', 'Connected to private conversation.');
  }

  async function handleRequestVoiceCall(partnerUid: string, _partnerAlias: string) {
    if (!uid || !activeConversation) return;
    const setupRequired = !capabilities?.livekitConfigured;
    const callId = await createVoiceCallRequest({
      conversationId: activeConversation.conversationId,
      callerUid: uid,
      receiverUid: partnerUid,
      setupRequired,
    });
    setActiveCall({
      callId,
      conversationId: activeConversation.conversationId,
      callerUid: uid,
      receiverUid: partnerUid,
      participantIds: [uid, partnerUid],
      callStatus: setupRequired ? 'setup_required' : 'ringing',
    });
    navigate('voice');
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  function renderView() {
    if (route === 'welcome' || route === 'login' || route === 'register' || route === 'admin-login') {
      return (
        <AuthPages
          mode={route}
          onNavigate={navigate}
          onSuccess={handleAuthSuccess}
        />
      );
    }

    if (PUBLIC_ROUTES.includes(route)) {
      return (
        <PublicLayout
          currentRoute={route}
          onNavigate={navigate}
          isAuthenticated={Boolean(user)}
        >
          {route === 'landing' ? (
            <LandingPage onNavigate={navigate} isAuthenticated={Boolean(user)} />
          ) : (
            <PublicInfoPages
              route={route as 'how-it-works' | 'safety' | 'privacy' | 'terms' | 'guidelines' | 'support'}
              onNavigate={navigate}
              userUid={user?.uid || null}
            />
          )}
        </PublicLayout>
      );
    }

    if (!authReady) {
      return (
        <div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center">
          <div className="text-center space-y-3">
            <div className="font-display text-2xl font-extrabold text-[#19172B]">
              Talk<span className="text-[#7257E8]">Mate</span>
            </div>
            <p className="text-xs text-[#848297]">Loading...</p>
          </div>
        </div>
      );
    }

    // Auth guard for app & admin routes
    if (!user) {
      return (
        <AuthPages
          mode={route === 'admin' ? 'admin-login' : 'login'}
          onNavigate={navigate}
          onSuccess={handleAuthSuccess}
        />
      );
    }

    if (route === 'admin') {
      if (!isAdmin) {
        return (
          <div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white border border-[#E45C65]/30 rounded-3xl p-8 text-center space-y-4">
              <h1 className="font-display text-xl font-bold text-[#19172B]">Admin Access Required</h1>
              <p className="text-sm text-[#848297]">
                This account is not listed as a verified administrator in Firestore security rules.
              </p>
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="px-5 py-2.5 rounded-xl bg-[#7257E8] text-white text-sm font-semibold"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        );
      }
      return (
        <AppShell
          currentRoute="admin"
          onNavigate={navigate}
          profile={profile}
          unreadNotifications={unreadCount}
          isAdmin={isAdmin}
          onSignOut={handleSignOut}
        >
          <AdminDashboard
            adminUid={user.uid}
            capabilities={capabilities}
            onNotify={notify}
          />
        </AppShell>
      );
    }

    if (route === 'onboarding' || !profile?.onboardingCompleted || !preferences) {
      return (
        <OnboardingFlow
          uid={user.uid}
          email={user.email || ''}
          capabilities={capabilities}
          onComplete={async () => {
            await hydrateUser(user);
            notify('success', 'Welcome to TalkMate! Your preferences are saved.');
            navigate('dashboard');
          }}
        />
      );
    }

    if (route === 'voice') {
      const partnerUid = activeCall?.participantIds.find((p) => p !== user.uid);
      const partnerAlias =
        (partnerUid && activeConversation?.aliasMap?.[partnerUid]) || 'Stranger';
      return (
        <VoiceCallView
          uid={user.uid}
          callRecord={activeCall}
          partnerAlias={partnerAlias}
          onExit={() => {
            setActiveCall(null);
            navigate(activeConversation ? 'chat' : 'dashboard');
          }}
          onNotify={notify}
        />
      );
    }

    return (
      <AppShell
        currentRoute={route}
        onNavigate={navigate}
        profile={profile}
        unreadNotifications={unreadCount}
        isAdmin={isAdmin}
        onSignOut={handleSignOut}
      >
        {route === 'dashboard' && (
          <DashboardView
            profile={profile}
            preferences={preferences}
            ageVerification={ageVerification}
            conversations={conversations}
            unreadNotifications={unreadCount}
            onNavigate={navigate}
            onToggleAvailability={handleToggleAvailability}
            onUpdateQuickPreferences={handleQuickPrefs}
            onStartRandomChat={handleStartRandomChat}
            onCreateInviteRoom={handleCreateInviteRoom}
            onJoinInviteRoom={handleJoinInviteRoom}
            onOpenConversation={(conv) => {
              setActiveConversationId(conv.conversationId);
              setActiveConversation(conv);
              navigate('chat');
            }}
          />
        )}

        {route === 'matching' && (
          <MatchingView
            preferences={preferences}
            queueStatus={queueStatus}
            serverNotice={matchNotice}
            capabilities={capabilities}
            onCancel={handleCancelSearch}
            onCreateInviteRoom={handleCreateInviteRoom}
            onNavigate={navigate}
          />
        )}

        {route === 'chat' && (
          <ChatView
            uid={user.uid}
            conversation={activeConversation}
            onBack={() => navigate('dashboard')}
            onRequestVoiceCall={handleRequestVoiceCall}
            onNotify={notify}
          />
        )}

        {route === 'connections' && (
          <ConnectionsView
            uid={user.uid}
            connections={connections}
            onNotify={notify}
          />
        )}

        {route === 'notifications' && (
          <NotificationsView
            notifications={notifications}
            onNotify={notify}
          />
        )}

        {route === 'blocked' && (
          <BlockedUsersView blocked={blocked} onNotify={notify} />
        )}

        {route === 'settings' && (
          <SettingsView
            profile={profile}
            preferences={preferences}
            email={user.email || ''}
            onNavigate={navigate}
            onSignOut={handleSignOut}
            onPreferencesSaved={setPreferences}
            onNotify={notify}
          />
        )}

        {route === 'help' && (
          <HelpView uid={user.uid} onNotify={notify} />
        )}

        {route === 'delete-account' && (
          <DeleteAccountView
            uid={user.uid}
            onCancel={() => navigate('settings')}
            onDeleted={handleSignOut}
            onNotify={notify}
          />
        )}
      </AppShell>
    );
  }

  return (
    <ErrorBoundary>
      {renderView()}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ErrorBoundary>
  );
}
