import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  KeyRound,
  Lock,
  MessageSquare,
  Phone,
  Plus,
  Settings,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import {
  CONVERSATION_INTENTIONS,
  SUPPORTED_LANGUAGES,
  type AgeVerificationRecord,
  type AppRoute,
  type ConversationRecord,
  type UserPreferences,
  type UserProfile,
} from '../types';

interface DashboardViewProps {
  profile: UserProfile;
  preferences: UserPreferences;
  ageVerification: AgeVerificationRecord | null;
  conversations: ConversationRecord[];
  unreadNotifications: number;
  onNavigate: (route: AppRoute) => void;
  onToggleAvailability: (next: boolean) => void;
  onUpdateQuickPreferences: (languages: string[], intentions: string[]) => void;
  onStartRandomChat: () => void;
  onCreateInviteRoom: (language: string, intention: string) => Promise<void>;
  onJoinInviteRoom: (code: string) => Promise<void>;
  onOpenConversation: (conv: ConversationRecord) => void;
}

export function DashboardView({
  profile,
  preferences,
  ageVerification,
  conversations,
  unreadNotifications,
  onNavigate,
  onToggleAvailability,
  onUpdateQuickPreferences,
  onStartRandomChat,
  onCreateInviteRoom,
  onJoinInviteRoom,
  onOpenConversation,
}: DashboardViewProps) {
  const [selectedLang, setSelectedLang] = useState(
    preferences.preferredLanguages[0] || 'English',
  );
  const [selectedIntention, setSelectedIntention] = useState(
    preferences.conversationIntentions[0] || 'Casual conversation',
  );
  const [inviteCode, setInviteCode] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [roomError, setRoomError] = useState('');

  async function handleCreate() {
    setRoomError('');
    setCreatingRoom(true);
    try {
      await onCreateInviteRoom(selectedLang, selectedIntention);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setCreatingRoom(false);
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    setRoomError('');
    if (!inviteCode.trim()) {
      setRoomError('Enter an 8-character invite code.');
      return;
    }
    setJoiningRoom(true);
    try {
      await onJoinInviteRoom(inviteCode);
      setInviteCode('');
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setJoiningRoom(false);
    }
  }

  const ageVerified = ageVerification?.status === 'verified';

  return (
    <div className="max-w-5xl w-full mx-auto px-5 md:px-8 py-8 md:py-10 space-y-8">
      {/* Desktop Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-[#848297]">
            Welcome back · <span className="text-[#19172B] font-medium">{profile.privateDisplayName}</span>
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#19172B] mt-1">
            Who would you like to talk to today?
          </h1>
          <p className="text-sm text-[#848297] mt-1">
            A new conversation is just one tap away.
          </p>
        </div>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            aria-label="Open notifications"
            className="relative w-10 h-10 rounded-xl bg-white border border-[#19172B]/10 flex items-center justify-center text-[#848297] hover:text-[#19172B] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF8F9E] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                {unreadNotifications}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Open settings"
            className="w-10 h-10 rounded-xl bg-white border border-[#19172B]/10 flex items-center justify-center text-[#848297] hover:text-[#19172B] transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Hero Action Card */}
      <section className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-6 md:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#848297]">
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#7257E8]" />
                Text Chat Available
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#7257E8]" />
                Optional Voice Calls
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#7257E8]" />
                Anonymous Conversations
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="dash-lang" className="block text-xs font-medium text-[#848297] mb-1.5">
                  Language preference
                </label>
                <select
                  id="dash-lang"
                  value={selectedLang}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedLang(next);
                    const merged = Array.from(new Set([next, ...preferences.preferredLanguages])).slice(0, 10);
                    onUpdateQuickPreferences(merged, preferences.conversationIntentions);
                  }}
                  className="w-full rounded-xl border border-[#19172B]/12 bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dash-intent" className="block text-xs font-medium text-[#848297] mb-1.5">
                  Conversation intention
                </label>
                <select
                  id="dash-intent"
                  value={selectedIntention}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedIntention(next);
                    const merged = Array.from(new Set([next, ...preferences.conversationIntentions])).slice(0, 10);
                    onUpdateQuickPreferences(preferences.preferredLanguages, merged);
                  }}
                  className="w-full rounded-xl border border-[#19172B]/12 bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                >
                  {CONVERSATION_INTENTIONS.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={onStartRandomChat}
                className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-[#7257E8] hover:bg-[#5E43D6] text-white font-semibold text-sm transition-colors shadow-lg shadow-[#7257E8]/20 whitespace-nowrap"
              >
                START A RANDOM CHAT
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <label className="inline-flex items-center gap-2.5 text-sm text-[#19172B] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={preferences.availability}
                  onChange={(e) => onToggleAvailability(e.target.checked)}
                  className="accent-[#7257E8] w-4 h-4"
                />
                <span>Available for matching</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-[#19172B]/[0.08] lg:pl-8 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#19172B]">
                Direct Private Invite Room
              </h2>
              <p className="text-xs text-[#848297] mt-1 leading-relaxed">
                Start a live Firestore conversation between two real signed-in accounts right now using a private invite code.
              </p>
            </div>

            <button
              type="button"
              disabled={creatingRoom}
              onClick={handleCreate}
              className="w-full py-2.5 px-4 rounded-xl border border-[#7257E8]/30 bg-[#7257E8]/[0.06] hover:bg-[#7257E8]/10 text-[#7257E8] text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {creatingRoom ? 'Creating room...' : 'Create Private Room'}
            </button>

            <form onSubmit={handleJoin} className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-3.5 h-3.5 text-[#848297] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={12}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Enter invite code"
                  aria-label="Invite code"
                  className="w-full rounded-xl border border-[#19172B]/12 bg-[#F8F7FC] pl-8 pr-3 py-2.5 text-sm font-mono uppercase tracking-wider text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                />
              </div>
              <button
                type="submit"
                disabled={joiningRoom}
                className="px-4 py-2.5 rounded-xl bg-[#19172B] hover:bg-[#2A2742] text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {joiningRoom ? 'Joining...' : 'Join'}
              </button>
            </form>

            {roomError && <p className="text-xs text-[#E45C65]">{roomError}</p>}
          </div>
        </div>
      </section>

      {/* Age verification honest banner if unverified */}
      {!ageVerified && (
        <div className="bg-white border border-[#FF8F9E]/40 rounded-2xl p-5 flex items-start gap-3.5">
          <ShieldCheck className="w-5 h-5 text-[#E45C65] shrink-0 mt-0.5" />
          <div className="text-sm leading-relaxed">
            <div className="font-semibold text-[#19172B]">
              Adult 18+ Verification Pending Provider Setup
            </div>
            <p className="text-[#848297] mt-0.5">
              Status: <span className="font-mono text-xs text-[#19172B]">{ageVerification?.status || 'self_declared_unverified'}</span>. Open random matching requires configuring a verified age-assurance provider (`AGE_VERIFICATION_PROVIDER` and `AGE_VERIFICATION_API_KEY`).
            </p>
          </div>
        </div>
      )}

      {/* Privacy & Safety Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl p-5">
          <h3 className="font-display text-sm font-semibold text-[#19172B]">
            Your Privacy
          </h3>
          <p className="mt-1.5 text-sm text-[#848297] leading-relaxed">
            Your identity stays private during conversations. Temporary aliases replace your account details inside every chat.
          </p>
        </div>
        <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl p-5">
          <h3 className="font-display text-sm font-semibold text-[#19172B]">
            Safety Reminder
          </h3>
          <p className="mt-1.5 text-sm text-[#848297] leading-relaxed">
            You are always in control. Leave or report a conversation whenever you feel uncomfortable.
          </p>
        </div>
      </div>

      {/* Recent Conversations */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#19172B]">
          Your Conversations
        </h2>
        {conversations.length === 0 ? (
          <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl p-8 text-center">
            <p className="text-sm text-[#848297]">
              No conversations yet. Start a random match search or create a private invite room to begin chatting.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl divide-y divide-[#19172B]/[0.07] overflow-hidden">
            {conversations.map((conv) => {
              const partnerUid = conv.participantIds.find((id) => id !== profile.uid);
              const partnerAlias = partnerUid
                ? conv.aliasMap?.[partnerUid] || 'Stranger'
                : 'Waiting for participant';
              return (
                <button
                  key={conv.conversationId}
                  type="button"
                  onClick={() => onOpenConversation(conv)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F8F7FC] transition-colors text-left"
                >
                  <div>
                    <div className="font-display text-sm font-semibold text-[#19172B]">
                      {partnerAlias}
                    </div>
                    <div className="text-xs text-[#848297] mt-0.5 flex items-center gap-2">
                      <span className="capitalize">{conv.status}</span>
                      {conv.inviteCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{conv.inviteCode}</span>
                        </>
                      )}
                      {conv.language && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{conv.language}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#848297]" />
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
