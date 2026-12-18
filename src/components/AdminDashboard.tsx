import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  adminTakeModerationAction,
  adminUpdateReportStatus,
  loadAdminOverview,
} from '../services/firestoreService';
import { getAuthHeader } from '../firebase';
import type {
  AdminAuditLogRecord,
  BackendCapabilities,
  ReportRecord,
  SupportTicketRecord,
  UserProfile,
} from '../types';

interface AdminDashboardProps {
  adminUid: string;
  capabilities: BackendCapabilities | null;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

type AdminTab =
  | 'overview'
  | 'users'
  | 'reports'
  | 'moderation'
  | 'analytics'
  | 'health'
  | 'audit';

export function AdminDashboard({
  adminUid,
  capabilities,
  onNotify,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({
    users: 0,
    online: 0,
    conversations: 0,
    pendingReports: 0,
    matches: 0,
  });
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [aiNotes, setAiNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await loadAdminOverview();
      setCounts(data.counts);
      setUsers(data.users);
      setReports(data.reports);
      setTickets(data.tickets);
      setAuditLogs(data.auditLogs);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Admin permission denied or unable to load overview.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleUserAction(
    targetUid: string,
    action: 'warning' | 'temporary_restriction' | 'temporary_suspension' | 'permanent_suspension' | 'restore',
    newAccountStatus: UserProfile['accountStatus'],
  ) {
    try {
      await adminTakeModerationAction({
        adminUid,
        targetUid,
        action,
        category: 'admin_console',
        reason: `Admin action: ${action}`,
        newAccountStatus,
      });
      onNotify('success', `Applied ${action.replace(/_/g, ' ')} to ${targetUid}.`);
      refresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Moderation action failed.');
    }
  }

  async function handleReportDecision(
    report: ReportRecord,
    status: ReportRecord['reportStatus'],
  ) {
    try {
      await adminUpdateReportStatus(adminUid, report.reportId, report.reportedUid, status);
      onNotify('success', `Report marked ${status}.`);
      refresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update report.');
    }
  }

  async function handleAiTriage(report: ReportRecord) {
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/moderation/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          text: report.reportDescription || report.reportCategory,
          useAi: true,
        }),
      });
      const data = (await res.json()) as {
        aiAssisted?: boolean;
        aiResult?: { riskLevel?: string; recommendedAction?: string; summary?: string };
        deterministic?: { riskLevel?: string };
        error?: string;
      };
      if (data.aiAssisted && data.aiResult) {
        setAiNotes((prev) => ({
          ...prev,
          [report.reportId]: `AI Risk: ${data.aiResult?.riskLevel} · Suggestion: ${data.aiResult?.recommendedAction} — ${data.aiResult?.summary}`,
        }));
      } else {
        setAiNotes((prev) => ({
          ...prev,
          [report.reportId]: `Deterministic Risk: ${data.deterministic?.riskLevel || 'low'}${data.error ? ` (${data.error})` : ' (Gemini AI key unconfigured)'}`,
        }));
      }
    } catch {
      onNotify('error', 'AI triage request failed.');
    }
  }

  const filteredUsers = users.filter((u) =>
    u.uid.toLowerCase().includes(userSearch.trim().toLowerCase()) ||
    u.privateDisplayName.toLowerCase().includes(userSearch.trim().toLowerCase()),
  );

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'reports', label: 'Reports' },
    { id: 'moderation', label: 'Appeals & Tickets' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'health', label: 'System Health' },
    { id: 'audit', label: 'Audit Logs' },
  ];

  return (
    <div className="max-w-6xl w-full mx-auto px-5 md:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#7257E8] mb-1">
            <ShieldCheck className="w-4 h-4" />
            Protected by Firestore RBAC Rules
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#19172B]">
            Admin Console
          </h1>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#19172B]/10 text-sm font-medium text-[#19172B] hover:bg-[#F8F7FC]"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#19172B]/[0.08] rounded-xl overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'bg-[#7257E8] text-white'
                : 'text-[#848297] hover:text-[#19172B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-white border border-[#E45C65]/40 rounded-2xl p-5 text-sm text-[#E45C65]">
          {error}
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            ['Registered Users', counts.users],
            ['Online Users', counts.online],
            ['Conversations', counts.conversations],
            ['Pending Reports', counts.pendingReports],
            ['Completed Matches', counts.matches],
          ].map(([label, val]) => (
            <div key={label as string} className="bg-white border border-[#19172B]/[0.08] rounded-2xl p-5">
              <div className="text-xs text-[#848297]">{label}</div>
              <div className="font-mono text-2xl font-bold text-[#19172B] tabular-nums mt-2">
                {loading ? '—' : val}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-[#848297] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search by internal UID or nickname"
              className="w-full rounded-xl border border-[#19172B]/12 bg-white pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#19172B]/[0.08] text-xs text-[#848297]">
                <tr>
                  <th className="py-3 px-4 font-medium">Internal UID</th>
                  <th className="py-3 px-4 font-medium">Private Name</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#19172B]/[0.06]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#848297]">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-[#F8F7FC]/60">
                      <td className="py-3 px-4 font-mono text-xs text-[#19172B]">{u.uid}</td>
                      <td className="py-3 px-4">{u.privateDisplayName}</td>
                      <td className="py-3 px-4 capitalize text-xs">{u.accountStatus}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.uid, 'temporary_restriction', 'restricted')}
                          className="text-xs font-medium text-[#7257E8] hover:underline"
                        >
                          Restrict
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.uid, 'temporary_suspension', 'suspended')}
                          className="text-xs font-medium text-[#E45C65] hover:underline"
                        >
                          Suspend
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.uid, 'permanent_suspension', 'banned')}
                          className="text-xs font-medium text-[#E45C65] hover:underline"
                        >
                          Ban
                        </button>
                        {u.accountStatus !== 'active' && (
                          <button
                            type="button"
                            onClick={() => handleUserAction(u.uid, 'restore', 'active')}
                            className="text-xs font-medium text-[#24A06B] hover:underline"
                          >
                            Restore
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl divide-y divide-[#19172B]/[0.07]">
          {reports.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#848297]">No reports submitted yet.</div>
          ) : (
            reports.map((rep) => (
              <div key={rep.reportId} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-[#19172B] capitalize">
                    {rep.reportCategory.replace(/_/g, ' ')} ·{' '}
                    <span className="font-mono text-xs text-[#848297]">{rep.reportStatus}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAiTriage(rep)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#7257E8]/10 text-[#7257E8] text-xs font-semibold"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Triage
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportDecision(rep, 'investigating')}
                      className="px-3 py-1.5 rounded-lg border border-[#19172B]/12 text-xs font-medium"
                    >
                      Investigate
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportDecision(rep, 'resolved')}
                      className="px-3 py-1.5 rounded-lg bg-[#24A06B] text-white text-xs font-medium"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportDecision(rep, 'dismissed')}
                      className="px-3 py-1.5 rounded-lg text-[#848297] hover:text-[#19172B] text-xs font-medium"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#848297]">{rep.reportDescription || 'No extra details provided.'}</p>
                <div className="text-xs font-mono text-[#848297]">
                  Target: {rep.reportedUid} · Report ID: {rep.reportId}
                </div>
                {aiNotes[rep.reportId] && (
                  <div className="rounded-xl bg-[#F8F7FC] border border-[#7257E8]/20 p-3 text-xs text-[#19172B]">
                    {aiNotes[rep.reportId]}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'moderation' && (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl divide-y divide-[#19172B]/[0.07]">
          {tickets.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#848297]">No support tickets or appeals yet.</div>
          ) : (
            tickets.map((t) => (
              <div key={t.ticketId} className="p-5 space-y-1.5">
                <div className="text-sm font-semibold text-[#19172B]">
                  {t.subject} <span className="text-xs font-normal text-[#848297]">· {t.category} · {t.status}</span>
                </div>
                <p className="text-sm text-[#848297]">{t.message}</p>
                <div className="text-xs font-mono text-[#848297]">UID: {t.uid}</div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'analytics' && (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl p-6 space-y-3 text-sm text-[#848297]">
          <h2 className="font-display text-base font-semibold text-[#19172B]">Matchmaking Analytics</h2>
          <p>
            No fabricated metrics are displayed. Live counts from Firestore: <strong className="font-mono text-[#19172B]">{counts.matches}</strong> matches recorded, <strong className="font-mono text-[#19172B]">{counts.conversations}</strong> total conversations, and <strong className="font-mono text-[#19172B]">{counts.users}</strong> registered accounts.
          </p>
          <p className="text-xs">
            Queue wait-time histograms and imbalance tracking populate once server-side automated matchmaking is enabled on an upgraded GCP project with IAM role <span className="font-mono">roles/datastore.user</span>.
          </p>
        </div>
      )}

      {tab === 'health' && (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl divide-y divide-[#19172B]/[0.07] text-sm">
          {[
            ['Firebase Auth & Firestore', 'Connected (client SDK + hardened rules)'],
            ['LiveKit Voice Calling', capabilities?.livekitConfigured ? 'Configured' : 'Setup required (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)'],
            ['Gemini AI Moderation', capabilities?.geminiConfigured ? 'Configured (server-side)' : 'Optional key not set (deterministic rules active)'],
            ['Adult 18+ Age-Assurance Provider', capabilities?.ageProviderConfigured ? `Connected (${capabilities.ageProviderName})` : 'Setup required (AGE_VERIFICATION_PROVIDER / API key)'],
            ['FCM Web Push', capabilities?.fcmConfigured ? 'Configured' : 'Optional (VITE_FIREBASE_FCM_VAPID_KEY not set)'],
          ].map(([service, state]) => (
            <div key={service} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="font-medium text-[#19172B]">{service}</span>
              <span className="text-xs text-[#848297]">{state}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-[#19172B]/[0.08] rounded-2xl divide-y divide-[#19172B]/[0.07]">
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#848297]">No administrative actions logged yet.</div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.actionId} className="px-5 py-4 text-sm">
                <div className="font-semibold text-[#19172B] font-mono text-xs">{log.action}</div>
                <div className="text-xs text-[#848297] mt-1">
                  Admin: {log.adminUid} {log.targetUid ? `· Target: ${log.targetUid}` : ''} {log.note ? `· ${log.note}` : ''}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
