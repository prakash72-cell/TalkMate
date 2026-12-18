import { useState, type FormEvent } from 'react';
import {
  Check,
  X,
  Trash2,
  Ban,
  Bell,
  ShieldAlert,
  ArrowRight,
  LogOut,
} from 'lucide-react';
import {
  CONVERSATION_INTENTIONS,
  SUPPORTED_LANGUAGES,
  type AppRoute,
  type BlockedUserRecord,
  type ConnectionRecord,
  type NotificationRecord,
  type UserPreferences,
  type UserProfile,
} from '../types';
import {
  blockUser,
  deleteAccountData,
  markNotificationRead,
  respondToConnection,
  submitSupportTicket,
  unblockUser,
  updatePreferences,
} from '../services/firestoreService';

interface ConnectionsViewProps {
  uid: string;
  connections: ConnectionRecord[];
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function ConnectionsView({ uid, connections, onNotify }: ConnectionsViewProps) {
  async function handleRespond(id: string, status: 'accepted' | 'declined' | 'removed') {
    try {
      await respondToConnection(id, status);
      onNotify('success', `Connection ${status}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Action failed.');
    }
  }

  async function handleBlock(conn: ConnectionRecord) {
    const partnerUid = conn.participantIds.find((p) => p !== uid);
    if (!partnerUid) return;
    try {
      await blockUser({
        blockerUid: uid,
        blockedUid: partnerUid,
        blockedAlias: conn.aliasMap?.[partnerUid] || 'Stranger',
      });
      await respondToConnection(conn.connectionId, 'removed');
      onNotify('success', 'User blocked and connection removed.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not block user.');
    }
  }

  return (
    <div className="max-w-4xl w-full mx-auto px-5 md:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#19172B]">Connections</h1>
        <p className="text-sm text-[#848297] mt-1">
          Mutual reconnect requests inside TalkMate. Both participants must agree.
        </p>
      </div>

      {connections.length === 0 ? (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-10 text-center text-sm text-[#848297]">
          No mutual connections or reconnect requests yet. Inside any chat, tap the menu to request Connect Again.
        </div>
      ) : (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl divide-y divide-[#19172B]/[0.07]">
          {connections.map((conn) => {
            const partnerUid = conn.participantIds.find((p) => p !== uid) || '';
            const alias = conn.aliasMap?.[partnerUid] || 'Stranger';
            const isIncomingPending = conn.status === 'pending' && conn.requestedByUid !== uid;
            return (
              <div
                key={conn.connectionId}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="font-display text-sm font-semibold text-[#19172B]">{alias}</div>
                  <div className="text-xs text-[#848297] mt-0.5 capitalize">
                    Status: {conn.status}
                    {conn.mutualConsent ? ' · Mutual consent confirmed' : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isIncomingPending && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRespond(conn.connectionId, 'accepted')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#24A06B] text-white text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(conn.connectionId, 'declined')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8F7FC] border border-[#19172B]/12 text-[#19172B] text-xs font-semibold"
                      >
                        <X className="w-3.5 h-3.5" /> Decline
                      </button>
                    </>
                  )}
                  {conn.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => handleRespond(conn.connectionId, 'removed')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8F7FC] border border-[#19172B]/12 text-[#848297] hover:text-[#19172B] text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleBlock(conn)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[#E45C65] hover:bg-[#E45C65]/10 text-xs font-semibold"
                  >
                    <Ban className="w-3.5 h-3.5" /> Block
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface NotificationsViewProps {
  notifications: NotificationRecord[];
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function NotificationsView({ notifications, onNotify }: NotificationsViewProps) {
  async function handleRead(id: string) {
    try {
      await markNotificationRead(id);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to mark read.');
    }
  }

  return (
    <div className="max-w-4xl w-full mx-auto px-5 md:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#19172B]">Notifications</h1>
        <p className="text-sm text-[#848297] mt-1">
          Private safety, match, call, and reconnect updates without sensitive details.
        </p>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-10 text-center text-sm text-[#848297]">
          <Bell className="w-6 h-6 mx-auto mb-2 text-[#848297]/60" />
          You&apos;re all caught up.
        </div>
      ) : (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl divide-y divide-[#19172B]/[0.07]">
          {notifications.map((n) => (
            <div key={n.notificationId} className="p-5 flex items-start justify-between gap-4">
              <div>
                <div className="font-display text-sm font-semibold text-[#19172B] flex items-center gap-2">
                  <span>{n.title}</span>
                  {!n.read && <span className="text-[11px] font-medium text-[#7257E8]">· New</span>}
                </div>
                <p className="text-sm text-[#848297] mt-1 leading-relaxed">{n.body}</p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => handleRead(n.notificationId)}
                  className="text-xs font-semibold text-[#7257E8] hover:underline whitespace-nowrap shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface BlockedUsersViewProps {
  blocked: BlockedUserRecord[];
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function BlockedUsersView({ blocked, onNotify }: BlockedUsersViewProps) {
  async function handleUnblock(id: string) {
    try {
      await unblockUser(id);
      onNotify('success', 'User removed from your block list.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to unblock.');
    }
  }

  return (
    <div className="max-w-4xl w-full mx-auto px-5 md:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#19172B]">Blocked Users</h1>
        <p className="text-sm text-[#848297] mt-1">
          Blocked users cannot match with you again.
        </p>
      </div>

      {blocked.length === 0 ? (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-10 text-center text-sm text-[#848297]">
          No blocked accounts.
        </div>
      ) : (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl divide-y divide-[#19172B]/[0.07]">
          {blocked.map((b) => (
            <div key={b.blockId} className="p-5 flex items-center justify-between gap-4">
              <div>
                <div className="font-display text-sm font-semibold text-[#19172B]">
                  {b.blockedAlias || 'Blocked Stranger'}
                </div>
                <div className="text-xs text-[#848297] mt-0.5 font-mono">{b.blockId}</div>
              </div>
              <button
                type="button"
                onClick={() => handleUnblock(b.blockId)}
                className="px-4 py-2 rounded-xl border border-[#19172B]/12 text-xs font-semibold text-[#19172B] hover:bg-[#F8F7FC]"
              >
                Unblock
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface SettingsViewProps {
  profile: UserProfile;
  preferences: UserPreferences;
  email: string;
  onNavigate: (route: AppRoute) => void;
  onSignOut: () => void;
  onPreferencesSaved: (next: UserPreferences) => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function SettingsView({
  profile,
  preferences,
  email,
  onNavigate,
  onSignOut,
  onPreferencesSaved,
  onNotify,
}: SettingsViewProps) {
  const [languages, setLanguages] = useState(preferences.preferredLanguages);
  const [intentions, setIntentions] = useState(preferences.conversationIntentions);
  const [availability, setAvailability] = useState(preferences.availability);
  const [notificationsEnabled, setNotificationsEnabled] = useState(preferences.notificationsEnabled);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const payload = {
        privateGender: preferences.privateGender,
        preferredGender: preferences.preferredGender,
        preferredLanguages: languages,
        conversationIntentions: intentions,
        availability,
        notificationsEnabled,
      };
      await updatePreferences(profile.uid, payload);
      onPreferencesSaved({ ...preferences, ...payload });
      onNotify('success', 'Settings saved to Firestore.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl w-full mx-auto px-5 md:px-8 py-8 space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#19172B]">Settings</h1>

      {/* Account */}
      <section className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#19172B]">Account</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs text-[#848297]">Private email</div>
            <div className="font-medium text-[#19172B] mt-0.5 break-all">{email}</div>
          </div>
          <div>
            <div className="text-xs text-[#848297]">Account status</div>
            <div className="font-medium text-[#24A06B] capitalize mt-0.5">{profile.accountStatus}</div>
          </div>
        </div>
        <div className="pt-3 border-t border-[#19172B]/[0.07] flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#19172B]/12 text-sm font-medium text-[#19172B] hover:bg-[#F8F7FC]"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          <button
            type="button"
            onClick={() => onNavigate('delete-account')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-[#E45C65] hover:bg-[#E45C65]/10"
          >
            Delete Account
          </button>
        </div>
      </section>

      {/* Matching */}
      <section className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-[#19172B]">Matching Preferences</h2>
        <div>
          <div className="text-xs font-medium text-[#848297] mb-2">Languages</div>
          <div className="flex flex-wrap gap-2">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = languages.includes(lang);
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    if (active && languages.length === 1) return;
                    setLanguages(active ? languages.filter((l) => l !== lang) : [...languages, lang]);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#7257E8] text-white border-[#7257E8]'
                      : 'bg-[#F8F7FC] text-[#19172B] border-[#19172B]/12'
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-[#848297] mb-2">Intentions</div>
          <div className="flex flex-wrap gap-2">
            {CONVERSATION_INTENTIONS.map((intent) => {
              const active = intentions.includes(intent);
              return (
                <button
                  key={intent}
                  type="button"
                  onClick={() => {
                    if (active && intentions.length === 1) return;
                    setIntentions(
                      active ? intentions.filter((i) => i !== intent) : [...intentions, intent],
                    );
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#7257E8] text-white border-[#7257E8]'
                      : 'bg-[#F8F7FC] text-[#19172B] border-[#19172B]/12'
                  }`}
                >
                  {intent}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-3 pt-2">
          <label className="flex items-center gap-3 text-sm text-[#19172B] cursor-pointer">
            <input
              type="checkbox"
              checked={availability}
              onChange={(e) => setAvailability(e.target.checked)}
              className="accent-[#7257E8] w-4 h-4"
            />
            Available for matching
          </label>
          <label className="flex items-center gap-3 text-sm text-[#19172B] cursor-pointer">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="accent-[#7257E8] w-4 h-4"
            />
            Enable in-app & browser notifications
          </label>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-6 py-2.5 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </section>

      {/* Privacy & Help links */}
      <section className="bg-white border border-[#19172B]/[0.08] rounded-3xl divide-y divide-[#19172B]/[0.07]">
        {[
          { label: 'Blocked Users', route: 'blocked' as AppRoute },
          { label: 'Safety Center', route: 'safety' as AppRoute },
          { label: 'Community Guidelines', route: 'guidelines' as AppRoute },
          { label: 'Privacy Policy', route: 'privacy' as AppRoute },
          { label: 'Help & Support', route: 'help' as AppRoute },
        ].map((item) => (
          <button
            key={item.route}
            type="button"
            onClick={() => onNavigate(item.route)}
            className="w-full px-6 py-4 flex items-center justify-between text-sm font-medium text-[#19172B] hover:bg-[#F8F7FC] transition-colors"
          >
            {item.label}
            <ArrowRight className="w-4 h-4 text-[#848297]" />
          </button>
        ))}
      </section>
    </div>
  );
}

export function HelpView({
  uid,
  onNotify,
}: {
  uid: string;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<'safety' | 'technical' | 'account' | 'appeal' | 'general'>('safety');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const id = await submitSupportTicket({ uid, subject, message, category });
      setSubject('');
      setMessage('');
      onNotify('success', `Ticket submitted (Ref: ${id}).`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to send ticket.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl w-full mx-auto px-5 md:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#19172B]">Help & Support</h1>
        <p className="text-sm text-[#848297] mt-1">Report a problem, submit an appeal, or contact safety@talkmate.example.</p>
      </div>
      <form onSubmit={handleSubmit} className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-6 space-y-4">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as typeof category)}
          aria-label="Ticket category"
          className="w-full rounded-xl border border-[#19172B]/12 bg-[#F8F7FC] px-4 py-2.5 text-sm"
        >
          <option value="safety">Safety Concern</option>
          <option value="appeal">Account / Moderation Appeal</option>
          <option value="account">Account & Privacy</option>
          <option value="technical">Technical Bug</option>
          <option value="general">General</option>
        </select>
        <input
          type="text"
          required
          minLength={3}
          maxLength={120}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject"
          className="w-full rounded-xl border border-[#19172B]/12 bg-[#F8F7FC] px-4 py-2.5 text-sm"
        />
        <textarea
          required
          minLength={10}
          maxLength={1500}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your request clearly."
          className="w-full rounded-xl border border-[#19172B]/12 bg-[#F8F7FC] px-4 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          className="px-6 py-2.5 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] disabled:opacity-60 text-white text-sm font-semibold"
        >
          {busy ? 'Sending...' : 'Send Ticket'}
        </button>
      </form>
    </div>
  );
}

export function DeleteAccountView({
  uid,
  onDeleted,
  onCancel,
  onNotify,
}: {
  uid: string;
  onDeleted: () => void;
  onCancel: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (confirmText !== 'DELETE') return;
    setBusy(true);
    try {
      await deleteAccountData(uid);
      onNotify('success', 'Your TalkMate profile and private records have been deleted.');
      onDeleted();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to delete account data.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl w-full mx-auto px-5 md:px-8 py-12">
      <div className="bg-white border border-[#E45C65]/30 rounded-3xl p-7 space-y-5">
        <div className="flex items-center gap-3 text-[#E45C65]">
          <ShieldAlert className="w-6 h-6" />
          <h1 className="font-display text-xl font-bold">Delete Account Data</h1>
        </div>
        <p className="text-sm text-[#848297] leading-relaxed">
          This permanently removes your TalkMate profile, private personal data, matching preferences, age-verification record, presence, and queue entry from Firestore. Type <strong className="font-mono text-[#19172B]">DELETE</strong> to confirm.
        </p>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="Type DELETE"
          aria-label="Type DELETE to confirm"
          className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-4 py-2.5 text-sm font-mono"
        />
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#848297] hover:text-[#19172B]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={confirmText !== 'DELETE' || busy}
            onClick={handleDelete}
            className="px-5 py-2.5 rounded-xl bg-[#E45C65] hover:bg-[#D14851] disabled:opacity-40 text-white text-sm font-semibold"
          >
            {busy ? 'Deleting...' : 'Permanently Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
