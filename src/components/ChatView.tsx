import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  limit,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Phone,
  MoreVertical,
  Send,
  ShieldAlert,
  Flag,
  Ban,
  LogOut,
  UserPlus,
  Smile,
  Copy,
  Check,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  REPORT_CATEGORIES,
  type ConversationRecord,
  type MessageRecord,
  type ReportCategory,
} from '../types';
import {
  blockUser,
  endConversation,
  requestMutualConnection,
  sendChatMessage,
  submitReport,
} from '../services/firestoreService';
import { scanMessageSafety } from '../utils/talkmateLogic';

interface ChatViewProps {
  uid: string;
  conversation: ConversationRecord | null;
  onBack: () => void;
  onRequestVoiceCall: (partnerUid: string, partnerAlias: string) => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const QUICK_EMOJIS = ['😊', '👋', '😄', '🙏', '✨', '☕', '🎧', '👍'];

export function ChatView({
  uid,
  conversation,
  onBack,
  onRequestVoiceCall,
  onNotify,
}: ChatViewProps) {
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportCat, setReportCat] = useState<ReportCategory>('harassment');
  const [reportDesc, setReportDesc] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const convId = conversation?.conversationId || '';
  const partnerUid = conversation?.participantIds.find((id) => id !== uid) || null;
  const myAlias = conversation?.aliasMap?.[uid] || 'You';
  const partnerAlias = partnerUid
    ? conversation?.aliasMap?.[partnerUid] || 'Stranger'
    : 'Waiting for someone to join';

  useEffect(() => {
    if (!convId || !uid) {
      setMessages([]);
      return;
    }
    const path = `conversations/${convId}/messages`;
    const q = query(
      collection(db, 'conversations', convId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as MessageRecord));
        window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [convId, uid]);

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <h1 className="font-display text-xl font-bold text-[#19172B]">No active conversation</h1>
        <p className="text-sm text-[#848297] mt-2 max-w-sm">
          Start a random chat or create a private invite room from your dashboard.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 px-5 py-2.5 rounded-xl bg-[#7257E8] text-white text-sm font-semibold hover:bg-[#5E43D6] transition-colors"
        >
          Go to Dashboard
        </button>
      </div>
    );
  }

  const draftScan = draft.trim() ? scanMessageSafety(draft) : null;
  const isWaiting = conversation.status === 'waiting';
  const isClosed = conversation.status === 'ended' || conversation.status === 'blocked';

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim() || sending || !conversation || isClosed || isWaiting) return;
    setSending(true);
    try {
      const { warning } = await sendChatMessage({
        conversationId: conversation.conversationId,
        senderUid: uid,
        senderAlias: myAlias,
        text: draft,
      });
      setDraft('');
      setShowEmojis(false);
      if (warning) {
        onNotify('info', warning);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Message failed to send.');
    } finally {
      setSending(false);
    }
  }

  async function handleEndChat() {
    if (!conversation) return;
    setShowMenu(false);
    try {
      await endConversation(conversation.conversationId, 'ended');
      onNotify('info', 'Conversation ended.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to end conversation.');
    }
  }

  async function handleBlock() {
    if (!conversation || !partnerUid) return;
    setShowMenu(false);
    try {
      await blockUser({
        blockerUid: uid,
        blockedUid: partnerUid,
        blockedAlias: partnerAlias,
        conversationId: conversation.conversationId,
      });
      onNotify('success', `${partnerAlias} has been blocked and future matches are prevented.`);
      onBack();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to block user.');
    }
  }

  async function handleReconnect() {
    if (!conversation || !partnerUid) return;
    setShowMenu(false);
    try {
      await requestMutualConnection({
        requestedByUid: uid,
        partnerUid,
        aliasMap: conversation.aliasMap || {},
      });
      onNotify('success', 'Reconnect request sent. Both users must accept.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to send reconnect request.');
    }
  }

  async function handleReportSubmit(e: FormEvent) {
    e.preventDefault();
    if (!conversation || !partnerUid) return;
    setReportBusy(true);
    try {
      await submitReport({
        reporterUid: uid,
        reportedUid: partnerUid,
        conversationId: conversation.conversationId,
        reportCategory: reportCat,
        reportDescription: reportDesc,
      });
      setShowReport(false);
      setReportDesc('');
      onNotify('success', 'Report submitted for human moderation review.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setReportBusy(false);
    }
  }

  function handleCopyCode() {
    if (!conversation?.inviteCode) return;
    navigator.clipboard?.writeText(conversation.inviteCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex flex-col h-[100dvh] bg-[#F8F7FC] max-w-4xl w-full mx-auto md:border-x md:border-[#19172B]/[0.07]">
      {/* Chat Header */}
      <header className="h-16 bg-white border-b border-[#19172B]/[0.08] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to dashboard"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#848297] hover:bg-[#F8F7FC] hover:text-[#19172B] transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm md:text-base font-bold text-[#19172B] truncate">
              {partnerAlias}
            </h1>
            <p className="text-xs text-[#848297] truncate capitalize">
              {conversation.status === 'active'
                ? 'Connected · Anonymous chat'
                : conversation.status === 'waiting'
                  ? 'Waiting for participant'
                  : `Session ${conversation.status}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 relative shrink-0">
          {partnerUid && !isClosed && (
            <button
              type="button"
              onClick={() => onRequestVoiceCall(partnerUid, partnerAlias)}
              aria-label="Request voice call"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-[#7257E8] hover:bg-[#7257E8]/10 transition-colors"
            >
              <Phone className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowMenu((v) => !v)}
            aria-label="Conversation options"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#848297] hover:bg-[#F8F7FC] hover:text-[#19172B] transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-12 w-56 bg-white border border-[#19172B]/10 rounded-2xl shadow-xl shadow-[#19172B]/10 py-2 z-40">
              {partnerUid && (
                <>
                  <button
                    type="button"
                    onClick={handleReconnect}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#19172B] hover:bg-[#F8F7FC] flex items-center gap-2.5"
                  >
                    <UserPlus className="w-4 h-4 text-[#7257E8]" />
                    Connect Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      setShowReport(true);
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#19172B] hover:bg-[#F8F7FC] flex items-center gap-2.5"
                  >
                    <Flag className="w-4 h-4 text-[#848297]" />
                    Report User
                  </button>
                  <button
                    type="button"
                    onClick={handleBlock}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#E45C65] hover:bg-[#E45C65]/5 flex items-center gap-2.5"
                  >
                    <Ban className="w-4 h-4" />
                    Block User
                  </button>
                </>
              )}
              {!isClosed && (
                <button
                  type="button"
                  onClick={handleEndChat}
                  className="w-full px-4 py-2.5 text-left text-sm text-[#19172B] hover:bg-[#F8F7FC] flex items-center gap-2.5 border-t border-[#19172B]/[0.07] mt-1 pt-2.5"
                >
                  <LogOut className="w-4 h-4 text-[#848297]" />
                  End Conversation
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Invite Banner while waiting */}
      {isWaiting && conversation.inviteCode && (
        <div className="bg-[#7257E8]/[0.07] border-b border-[#7257E8]/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-[#19172B]">
            Share invite code{' '}
            <strong className="font-mono tracking-wider text-[#7257E8]">
              {conversation.inviteCode}
            </strong>{' '}
            with a second account to test live chat.
          </span>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#19172B]/10 text-xs font-semibold text-[#19172B]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#24A06B]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Code'}
          </button>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-5 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-16">
            <p className="text-sm font-medium text-[#19172B]">
              {isWaiting ? 'Waiting for the second participant to join...' : 'Say hello to break the ice.'}
            </p>
            <p className="text-xs text-[#848297] mt-1 max-w-xs">
              Remember: avoid sharing phone numbers, OTPs, or personal social media accounts.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.senderUid === uid;
            return (
              <div
                key={msg.messageId}
                className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[80%] md:max-w-[68%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    mine
                      ? 'bg-[#7257E8] text-white rounded-br-md'
                      : 'bg-white border border-[#19172B]/[0.08] text-[#19172B] rounded-bl-md'
                  }`}
                >
                  {msg.messageText}
                </div>
                <div className="mt-1 px-1 flex items-center gap-2 text-[11px] text-[#848297]">
                  <span>{mine ? 'You' : msg.senderAlias || partnerAlias}</span>
                  {msg.containsSensitiveWarning && (
                    <span className="text-[#E45C65]">· Privacy warning</span>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Live Privacy Warning on Draft */}
      {draftScan && draftScan.warnings.length > 0 && (
        <div className="mx-4 mb-2 rounded-xl bg-[#FF8F9E]/15 border border-[#FF8F9E]/40 px-3.5 py-2 flex items-start gap-2 text-xs text-[#19172B]">
          <ShieldAlert className="w-4 h-4 text-[#E45C65] shrink-0 mt-0.5" />
          <span>{draftScan.warnings[0]}</span>
        </div>
      )}

      {/* Composer */}
      <footer className="bg-white border-t border-[#19172B]/[0.08] p-3 md:p-4 shrink-0">
        {showEmojis && (
          <div className="flex items-center gap-2 pb-3 overflow-x-auto">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setDraft((d) => d + em)}
                className="w-9 h-9 rounded-lg bg-[#F8F7FC] hover:bg-[#EFECF9] text-lg flex items-center justify-center shrink-0"
              >
                {em}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <button
            type="button"
            disabled={isClosed || isWaiting}
            onClick={() => setShowEmojis((v) => !v)}
            aria-label="Toggle emoji picker"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-[#848297] hover:bg-[#F8F7FC] disabled:opacity-40 shrink-0"
          >
            <Smile className="w-5 h-5" />
          </button>
          <input
            type="text"
            maxLength={1000}
            disabled={isClosed || isWaiting}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isClosed
                ? `This conversation has ${conversation.status}.`
                : isWaiting
                  ? 'Waiting for participant to join...'
                  : 'Write a respectful message...'
            }
            aria-label="Message text"
            className="flex-1 rounded-xl border border-[#19172B]/12 bg-[#F8F7FC] px-4 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim() || isClosed || isWaiting}
            aria-label="Send message"
            className="w-11 h-11 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </footer>

      {/* Report Modal */}
      {showReport && (
        <div className="fixed inset-0 z-50 bg-[#19172B]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <h2 className="font-display text-lg font-bold text-[#19172B]">
              Report {partnerAlias}
            </h2>
            <p className="text-xs text-[#848297]">
              Reports are reviewed by human moderators. You may also block this user right away.
            </p>
            <div>
              <label htmlFor="rep-cat" className="block text-xs font-medium text-[#19172B] mb-1">
                Category
              </label>
              <select
                id="rep-cat"
                value={reportCat}
                onChange={(e) => setReportCat(e.target.value as ReportCategory)}
                className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-3 py-2 text-sm text-[#19172B]"
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rep-desc" className="block text-xs font-medium text-[#19172B] mb-1">
                Explanation (optional)
              </label>
              <textarea
                id="rep-desc"
                rows={4}
                maxLength={1200}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                placeholder="Share helpful context for the safety team."
                className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-3 py-2 text-sm text-[#19172B]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReport(false)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-[#848297] hover:text-[#19172B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportBusy}
                className="px-5 py-2 rounded-xl bg-[#E45C65] hover:bg-[#D14851] text-white text-sm font-semibold disabled:opacity-60"
              >
                {reportBusy ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
