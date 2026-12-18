import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { AppRoute } from '../types';
import { submitSupportTicket } from '../services/firestoreService';

interface InfoPageProps {
  route: 'how-it-works' | 'safety' | 'privacy' | 'terms' | 'guidelines' | 'support';
  onNavigate: (route: AppRoute) => void;
  userUid: string | null;
}

export function PublicInfoPages({ route, onNavigate, userUid }: InfoPageProps) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<'safety' | 'technical' | 'account' | 'appeal' | 'general'>('general');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function handleSupportSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!userUid) {
      setError('Please sign in first so our safety team can securely track your ticket.');
      return;
    }
    if (subject.trim().length < 3 || message.trim().length < 10) {
      setError('Please enter a subject (at least 3 characters) and a message (at least 10 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const id = await submitSupportTicket({ uid: userUid, subject, message, category });
      setSubmittedId(id);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-5 md:px-8 py-12 md:py-16">
      <button
        type="button"
        onClick={() => onNavigate('landing')}
        className="inline-flex items-center gap-1.5 text-sm text-[#848297] hover:text-[#19172B] mb-8 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </button>

      {route === 'how-it-works' && (
        <article className="space-y-8">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#19172B]">
            How TalkMate Works
          </h1>
          <p className="text-base text-[#848297] leading-relaxed">
            TalkMate removes profile-photo browsing and public social graphs so adults can have respectful, pressure-free conversations.
          </p>
          <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl divide-y divide-[#19172B]/[0.08]">
            {[
              ['1. Private Sign-In', 'Use Google or email authentication. Your email and account ID are stored strictly in private collections readable only by you and authorized administrators.'],
              ['2. Adult 18+ Eligibility', 'We keep TalkMate adults-only. Open random matching requires third-party age-assurance verification once configured by the operator.'],
              ['3. Mutual Matching Rules', 'Initial matching pairs men seeking women with women seeking men, filtering by shared languages, availability, and block lists.'],
              ['4. Anonymous Real-Time Chat', 'Each conversation assigns temporary aliases such as Stranger 247. Messages are scoped strictly to the two participants.'],
              ['5. Optional Audio Calls & Reconnect', 'Voice calls use short-lived LiveKit tokens only after both participants accept. If you both want to stay in touch inside TalkMate, use mutual Connect Again.'],
            ].map(([title, body]) => (
              <div key={title} className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#19172B]">{title}</h2>
                <p className="mt-2 text-sm text-[#848297] leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </article>
      )}

      {route === 'safety' && (
        <article className="space-y-8">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#19172B]">
            Safety Center
          </h1>
          <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-6 md:p-8 flex items-start gap-4">
            <ShieldAlert className="w-6 h-6 text-[#FF8F9E] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#19172B]">
                Important Reality Check
              </h2>
              <p className="mt-1.5 text-sm text-[#848297] leading-relaxed">
                Anonymous chatting reduces identity exposure, but no platform can completely eliminate harassment or stop someone from using an external device to capture a screen or audio. Protect yourself by never sharing phone numbers, OTPs, home addresses, bank details, or private images.
              </p>
            </div>
          </div>

          <div className="space-y-6 text-sm text-[#848297] leading-relaxed">
            <section>
              <h2 className="font-display text-lg font-semibold text-[#19172B] mb-2">Adults-Only & Child Safety</h2>
              <p>Suspected underage accounts should be reported immediately using the “Suspected underage account” category. Verified safety reports are escalated for immediate human review and permanent suspension where confirmed.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-semibold text-[#19172B] mb-2">Safety Tools Inside Every Chat</h2>
              <p>Every chat screen offers instant Leave, Block, and Report controls. Blocking terminates the active conversation immediately and prevents future matching. AI-assisted text moderation flags risks for human review without acting as the sole judge.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-semibold text-[#19172B] mb-2">Designated Safety Contact & Appeals</h2>
              <p>Reach the TalkMate safety team at safety@talkmate.example or submit an appeal ticket through Help & Support if you believe your account was restricted in error.</p>
            </section>
          </div>
        </article>
      )}

      {route === 'privacy' && (
        <article className="space-y-6 text-sm text-[#848297] leading-relaxed">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#19172B]">
            Privacy Policy
          </h1>
          <p>Effective date: December 2026. TalkMate follows strict data minimization principles for adults aged 18+ in India.</p>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#19172B]">Data We Keep Private</h2>
            <p>Your email, date of birth, matching gender preference, and internal UID are isolated in restricted Firestore collections (`privateUserData`, `userPreferences`, `ageVerifications`) guarded by database security rules. None of these fields are shown to other users.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#19172B]">Data We Do Not Collect</h2>
            <p>TalkMate does not request your phone contacts, precise GPS location, or mandatory profile photos. Voice calls are not recorded by default.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#19172B]">Transport & Storage Security</h2>
            <p>All traffic uses HTTPS encryption in transit and Google Cloud Firestore encryption at rest. TalkMate does not claim end-to-end encryption (E2EE) because server-assisted safety moderation and security rule enforcement are enabled.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#19172B]">Account Deletion</h2>
            <p>You can permanently delete your profile, preferences, queue entries, and private user records directly from Settings → Delete Account.</p>
          </section>
        </article>
      )}

      {route === 'terms' && (
        <article className="space-y-6 text-sm text-[#848297] leading-relaxed">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#19172B]">
            Terms of Service
          </h1>
          <p>By using TalkMate, you confirm that you are at least 18 years old and agree to follow our Community Guidelines and applicable laws of India.</p>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#19172B]">Permitted Use</h2>
            <p>TalkMate is designed for friendly, respectful one-to-one social conversations. Harassment, sexual coercion, threats, impersonation, scams, OTP phishing, spam, and underage access are strictly prohibited.</p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#19172B]">Enforcement & Appeals</h2>
            <p>Violations may result in warnings, temporary restrictions, temporary suspensions, or permanent bans. Users may submit an appeal via the Help & Support ticket form for human moderator review.</p>
          </section>
        </article>
      )}

      {route === 'guidelines' && (
        <article className="space-y-6">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#19172B]">
            Community Guidelines
          </h1>
          <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl divide-y divide-[#19172B]/[0.08]">
            {[
              ['Treat strangers like real people', 'Kindness, curiosity, and patience make every conversation better.'],
              ['Respect boundaries immediately', 'If someone declines a voice call or wants to end the chat, respect their choice without pressure.'],
              ['Keep conversations safe', 'Never send sexual harassment, threats, hate speech, unsolicited explicit requests, or financial scams.'],
              ['Protect personal privacy', 'Do not share or demand phone numbers, WhatsApp handles, home addresses, or social media profiles.'],
              ['Adults 18+ only', 'Report any suspected underage account immediately so our moderators can act swiftly.'],
            ].map(([title, desc]) => (
              <div key={title} className="p-6">
                <h2 className="font-display text-base font-semibold text-[#19172B]">{title}</h2>
                <p className="mt-1 text-sm text-[#848297]">{desc}</p>
              </div>
            ))}
          </div>
        </article>
      )}

      {route === 'support' && (
        <article className="space-y-8">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#19172B]">
              Contact & Support
            </h1>
            <p className="mt-2 text-sm text-[#848297]">
              Submit a safety concern, technical issue, or account appeal. Safety contact: safety@talkmate.example
            </p>
          </div>

          {submittedId ? (
            <div className="bg-white border border-[#24A06B]/30 rounded-3xl p-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#24A06B] mx-auto mb-3" />
              <h2 className="font-display text-lg font-semibold text-[#19172B]">Ticket received</h2>
              <p className="text-sm text-[#848297] mt-1 font-mono tabular-nums">Reference: {submittedId}</p>
              <button
                type="button"
                onClick={() => setSubmittedId(null)}
                className="mt-5 px-5 py-2.5 rounded-xl bg-[#7257E8] text-white text-sm font-semibold hover:bg-[#5E43D6] transition-colors"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSupportSubmit}
              className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-6 md:p-8 space-y-5"
            >
              <div>
                <label htmlFor="support-cat" className="block text-sm font-medium text-[#19172B] mb-1.5">
                  Category
                </label>
                <select
                  id="support-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-4 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                >
                  <option value="general">General Question</option>
                  <option value="safety">Safety Incident / Urgent Report</option>
                  <option value="account">Account & Privacy</option>
                  <option value="appeal">Moderation Appeal</option>
                  <option value="technical">Technical Issue</option>
                </select>
              </div>
              <div>
                <label htmlFor="support-subject" className="block text-sm font-medium text-[#19172B] mb-1.5">
                  Subject
                </label>
                <input
                  id="support-subject"
                  type="text"
                  required
                  maxLength={120}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of how we can help"
                  className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-4 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                />
              </div>
              <div>
                <label htmlFor="support-msg" className="block text-sm font-medium text-[#19172B] mb-1.5">
                  Details
                </label>
                <textarea
                  id="support-msg"
                  required
                  rows={5}
                  maxLength={1500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the issue clearly without sharing passwords or OTPs."
                  className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-4 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                />
              </div>
              {error && <p className="text-sm text-[#E45C65]">{error}</p>}
              {!userUid && (
                <p className="text-xs text-[#848297]">
                  Note: You must{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="text-[#7257E8] font-semibold underline"
                  >
                    sign in
                  </button>{' '}
                  to submit a ticket directly to Firestore.
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {submitting ? 'Submitting...' : 'Submit Support Request'}
              </button>
            </form>
          )}
        </article>
      )}
    </div>
  );
}
