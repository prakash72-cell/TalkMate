import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, X, ArrowRight, KeyRound } from 'lucide-react';
import type { AppRoute, BackendCapabilities, QueueStatus, UserPreferences } from '../types';

interface MatchingViewProps {
  preferences: UserPreferences;
  queueStatus: QueueStatus;
  serverNotice: string;
  capabilities: BackendCapabilities | null;
  onCancel: () => void;
  onCreateInviteRoom: (language: string, intention: string) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function MatchingView({
  preferences,
  queueStatus,
  serverNotice,
  capabilities,
  onCancel,
  onCreateInviteRoom,
  onNavigate,
}: MatchingViewProps) {
  const [elapsed, setElapsed] = useState(0);
  const [creatingRoom, setCreatingRoom] = useState(false);

  useEffect(() => {
    if (queueStatus !== 'SEARCHING') return;
    const interval = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(interval);
  }, [queueStatus]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-5 py-12 bg-[#F8F7FC]">
      <div className="max-w-lg w-full text-center space-y-8">
        {/* Animated Radar Visual */}
        <div className="relative w-52 h-52 mx-auto flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-[#7257E8]/20 animate-radar-pulse" />
          <div className="absolute inset-4 rounded-full border border-[#A99AFB]/30 animate-radar-pulse-delayed" />
          <div className="absolute inset-8 rounded-full border border-[#7257E8]/15" />
          {queueStatus === 'SEARCHING' && (
            <div className="absolute inset-0 rounded-full animate-radar-sweep bg-[conic-gradient(from_0deg,transparent_0deg,rgba(114,87,232,0.18)_60deg,transparent_65deg)]" />
          )}
          <motion.div
            animate={{ scale: queueStatus === 'SEARCHING' ? [1, 1.05, 1] : 1 }}
            transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
            className="relative w-20 h-20 rounded-full bg-gradient-to-br from-[#7257E8] to-[#A99AFB] shadow-xl shadow-[#7257E8]/25 flex items-center justify-center text-white font-display font-bold text-lg"
          >
            TM
          </motion.div>
        </div>

        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#19172B]">
            {queueStatus === 'SEARCHING'
              ? 'Finding someone for you...'
              : queueStatus === 'CANCELLED'
                ? 'Search cancelled'
                : 'Queue status updated'}
          </h1>
          <p className="mt-2 text-sm text-[#848297]">
            Queue state: <span className="font-mono text-[#7257E8] font-medium">{queueStatus}</span>
            {' · '}
            Languages: {preferences.preferredLanguages.slice(0, 2).join(', ')}
            {queueStatus === 'SEARCHING' && (
              <>
                {' · '}
                <span className="font-mono tabular-nums">{elapsed}s</span>
              </>
            )}
          </p>
        </div>

        {/* Honest backend requirement card — never simulate fake matches */}
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-6 text-left space-y-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#7257E8] shrink-0 mt-0.5" />
            <div className="text-sm leading-relaxed text-[#848297]">
              <div className="font-semibold text-[#19172B] mb-1">
                No compatible live match available yet
              </div>
              <p>
                {serverNotice ||
                  'Your queue entry is saved in Firestore. TalkMate never creates fake users or simulated matches.'}
              </p>
              {!capabilities?.ageProviderConfigured && (
                <p className="mt-2 text-xs text-[#19172B]">
                  Setup needed for open random matching: <span className="font-mono">AGE_VERIFICATION_PROVIDER</span>, <span className="font-mono">AGE_VERIFICATION_API_KEY</span>, and an upgraded GCP project granting <span className="font-mono">roles/datastore.user</span> for server-side queue transactions.
                </p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#19172B]/[0.07] flex flex-wrap gap-3">
            <button
              type="button"
              disabled={creatingRoom}
              onClick={async () => {
                setCreatingRoom(true);
                try {
                  await onCreateInviteRoom(
                    preferences.preferredLanguages[0] || 'English',
                    preferences.conversationIntentions[0] || 'Casual conversation',
                  );
                } finally {
                  setCreatingRoom(false);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] text-white text-xs font-semibold transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {creatingRoom ? 'Creating...' : 'Create Private Invite Room'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F8F7FC] hover:bg-[#EFECF9] text-[#19172B] text-xs font-semibold transition-colors"
            >
              Back to Dashboard
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[#19172B]/15 bg-white hover:bg-[#E45C65]/5 hover:border-[#E45C65]/40 hover:text-[#E45C65] text-sm font-semibold text-[#19172B] transition-colors"
        >
          <X className="w-4 h-4" />
          Cancel Search
        </button>
      </div>
    </div>
  );
}
